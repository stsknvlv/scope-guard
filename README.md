# Scope Guard

**Is the client asking for more than they paid for?**

Scope Guard checks every task and client request in a Notion project against
the signed statement of work (SOW). Each request gets a verdict (in scope,
unclear or out of scope) with the SOW clause it relies on. For out-of-scope
items it drafts a change request with a rough estimate and the impact on budget
and timeline. A dashboard shows how much unpaid work has piled up, who asks
for it, and how much the team is already building without approval.

**Live demo:** https://scope-guard-demo.vercel.app

The public demo runs on a synthetic project. It needs no accounts or keys, and
visitors trigger no Notion or AI calls.

## What you see

- **Headline:** hours and dollars of requested work that the fixed price does not cover, as a share of the budget and in working days.
- **Built without a CR:** out-of-scope or unconfirmed requests that are already in progress or done. This is the money that leaks quietly.
- **How the creep built up:** cumulative out-of-scope and unclear hours week by week.
- **Who asks:** out-of-scope hours per person on the client side.
- **Request log:** every request with its verdict. Click one to see the reasoning, the SOW clauses cited, and the draft change request (copy it as Markdown for Notion or email).
- **Scope register:** the SOW as numbered clauses (deliverables, limits, exclusions), each showing how many requests lean on it.
- **Check a request:** type a new request and get an instant verdict from an offline keyword check that runs in the browser.

## How it works

```
Notion                          scripts (run locally)                  web app (Vercel)
───────                         ─────────────────────                  ────────────────
Scope register DB  ──import──►  data/project.json  ──classify──►  data/analysis.json ──► static dashboard
Requests DB        ◄──sync────  verdicts, clauses, estimates, rationale
```

1. **Scope register.** The SOW is kept as a Notion database, one row per clause: section number, kind (deliverable, limit, exclusion), the agreed wording, plus keywords that point a request at the clause.
2. **Classify.** `npm run classify` sends the SOW and the request log to Gemini (free tier) in one call. Gemini returns a verdict, the clause ids, a short rationale and an hour estimate for each request. The output is validated before it is saved: verdicts must be known values, cited clauses must exist, and estimates must be between 1 and 400 hours. The script retries up to 4 times, then falls back to the keyword heuristic.
3. **Money is computed, not generated.** Cost = hours × rate. Timeline impact = hours ÷ team hours per working day, rounded up to half a day. The model never writes a dollar figure.
4. **Sync back.** `npm run notion:sync` writes Verdict, SOW clauses, Estimate and Rationale into the Requests database, so the labels sit where the team works.
5. **Publish.** The dashboard reads the committed JSON at build time and is fully static.

### The offline heuristic

`lib/classify.ts` is the fallback and powers "Check a request". It matches whole-word keyword phrases against the scope register and applies these rules in order:

| Rule | Verdict |
|---|---|
| The request names something an exclusion clause lists (SMS, native apps, other languages…) | Out of scope |
| It matches a clause but breaks an explicit limit in it (a fourth location when the SOW says three, two-way sync when it says one-way, a third design round) | Out of scope |
| It matches a deliverable but adds something the clause does not mention (photo attachments, Apple Pay, family accounts) | Unclear |
| It matches a deliverable | In scope |
| No clause matches | Unclear: under a closed-list SOW it is out of scope, but a keyword match is too weak to say so |

### How good the verdicts are

Each of the 27 demo requests has a hand label. Both classifiers agree with it on **24 of 27** requests, but they miss different ones:

- **Gemini** is stricter than the labels. It calls family accounts and bulk messaging "out" (new capabilities), and PDF receipts "unclear" (the SOW promises an emailed receipt, not a PDF). All three are defensible readings.
- **The keyword heuristic** cannot tell a new feature from an extension. It marks the waitlist and the no-show report "unclear" instead of "out". It marks loyalty points "in scope" because the request contains the word "book".

That is why the demo shows Gemini's verdicts and keeps the heuristic as a fallback. In both cases the verdict is a first pass for the project manager, not a contract ruling.

## Demo data

`lib/demo.ts` holds a fictional 12-week fixed-price project: Lantern Digital builds a patient portal for Harborview Dental Group (1,080 hours at $110/h). It has a 19-clause SOW and 27 requests from four people on the client side. The log mixes the usual kinds of scope creep:

- Excluded channels: SMS reminders, push notifications, a native iPhone app.
- "Small" extensions of agreed features: photo attachments, Apple Pay, family accounts.
- Broken limits: a fourth clinic, two-way PMS sync, a third design round.
- New capabilities nobody priced: insurance checks, video consultations, a loyalty programme.
- Work started without a change request: the SMS reminders, the account migration, the extra design round.

All names and organisations are invented.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000, demo data
npm test             # classifier and metrics tests
```

### Optional: regenerate the verdicts with Gemini

```bash
cp .env.example .env.local      # add GEMINI_API_KEY (free: https://aistudio.google.com/apikey)
npm run generate:demo           # rebuild data/project.json from lib/demo.ts
npm run classify                # writes data/analysis.json and prints agreement with the hand labels
```

### Optional: connect a real Notion workspace

1. Create an internal integration at https://www.notion.so/my-integrations and copy its secret to `NOTION_TOKEN`.
2. Share an empty page with the integration (page menu → Connections). Put its id in `NOTION_PARENT_PAGE_ID`.
3. Run:

```bash
npm run notion:seed                                   # creates the project page, Scope register and Requests databases
npm run notion:import                                 # Notion → data/project.notion.json
npm run classify -- --input data/project.notion.json  # → data/analysis.notion.json
npm run notion:sync                                   # verdicts → Requests database
SCOPE_DATA=notion npm run dev                         # dashboard on your Notion data
```

To use your own databases, give them the same columns and set `NOTION_SCOPE_DB_ID` and `NOTION_REQUESTS_DB_ID` instead of seeding. Snapshots of a real workspace (`*.notion.json`) are git-ignored. The scripts use Notion API version 2022-06-28 and pace calls to stay under 3 requests per second.

## Tech

Next.js (App Router, statically prerendered), TypeScript, hand-drawn SVG charts, Gemini via REST (no SDK), Notion REST API (no SDK), Node's built-in test runner. Hosted on Vercel's free tier.

## Project layout

```
app/            dashboard page, link preview image, favicon
lib/types.ts    data model: clauses, requests, assessments, change requests
lib/demo.ts     the synthetic project (SOW + request log + hand labels)
lib/classify.ts keyword heuristic, change request and Markdown builders
lib/metrics.ts  totals, weekly accumulation, per-requester and per-clause views
lib/notion.ts   Notion API helper
scripts/        generate-demo-data, classify (Gemini), notion-seed / import / sync
tests/          node:test suite
```
