# Scope Guard

**Is the client asking for more than they paid for?**

Scope Guard checks every task and client request in a Notion project against
the signed statement of work (SOW). Each request gets a verdict (in scope,
unclear or out of scope) with the SOW clause it relies on. For out-of-scope
items it drafts a change request with a rough estimate and the impact on budget
and timeline. A dashboard shows how much unpaid work has piled up, who asks
for it, and how much the team is already building without approval.

**Live demo:** https://scope-guard-demo.vercel.app

The public demo runs on a synthetic project. It needs no accounts or keys to browse.
Visitors trigger no Notion, Jira or ClickUp calls; the optional "Ask Claude" box calls the Claude API (see below).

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

Each of the 49 demo requests has a hand label, written before the classifiers were run and never changed afterwards. The keyword heuristic agrees with it on **46 of 49** requests and Gemini on **44 of 49**:

- **Gemini** is stricter than the labels on the grey areas. It reads the waitlist and the no-show report as new capabilities ("out" instead of "unclear"), and the PMS sync request as "unclear" instead of "out". It calls Apple Pay and the cookie banner "in scope" (Stripe Checkout supports Apple Pay; a consent banner is part of the analytics set-up). Each is a defensible reading.
- **The keyword heuristic** misses where the wording has no keyword: the brand-colour request (none of its words appears in the design clause), and two borderline asks (cookie banner, account deletion) that it files under analytics and accounts.

The heuristic scores slightly higher here because I wrote its keywords while building this log, so treat that number with care. Gemini only saw the SOW text. In both cases the verdict is a first pass for the project manager, not a contract ruling.

The demo shows Gemini's verdicts and keeps the heuristic as the offline fallback.


## Ask Claude

Below the headline there is a box where a visitor can ask a question about the data in plain words. The answer comes from Claude (model `claude-haiku-5-5` by default, set `CLAUDE_MODEL` to change it). The server sends Claude only the demo's numbers, so it can answer from them and nothing else, and it never invents figures. Protection: same-site requests only, 8 questions per visitor per 10 minutes, 150 per day per server instance. Without `ANTHROPIC_API_KEY` the box says Claude is not connected and the rest of the page works as before.

## Choose your tool

When the page opens it asks where the team keeps its requests, and a switcher in the header changes it later (`?source=clickup` or `?source=notion` opens a link pre-selected).

- **Jira** is real too: `npm run jira:seed` creates a Jira Cloud project (default key `SGDEMO`) with one issue per request, and `npm run jira:import` reads it back into `data/project.jira.json` (all 49 requests match). Needs `JIRA_EMAIL` and `JIRA_TOKEN` (an Atlassian API token) only to refresh the data, not to run the demo.
- **ClickUp** is real: `npm run clickup:seed` creates a "Scope Guard Demo" space with one task per request, and `npm run clickup:import` reads it back into `data/project.clickup.json`. The round trip is lossless (all 49 requests match the original data). The free ClickUp plan only has "to do" and "complete", so "in progress" and "declined" are kept as tags.
- **Notion** is real: `npm run notion:seed` creates a project page with two databases (scope register and requests) in a Notion workspace, and `npm run notion:import` reads them back into `data/project.notion.json` (all 49 requests and 19 clauses match the original data). Needs `NOTION_TOKEN` (a Notion API token) and `NOTION_PARENT_PAGE_ID` only to refresh the data, not to run the demo.

The SOW clauses are shared by both sources, and verdicts are keyed by request id, so they are identical in both. Only the request log changes with the tool.

## Demo data

`lib/demo.ts` holds a fictional 12-week fixed-price project, captured as a snapshot at the end of week 9: Lantern Digital builds a patient portal for Harborview Dental Group (1,080 hours at $110/h). It has a 19-clause SOW and 49 requests from four people on the client side. Like a real Notion request log, most of it is routine: 35 requests are plain in-scope work (bugs, copy changes, configuration), 5 are unclear and 8 are out of scope. Together, the out-of-scope items add up to 128 hours, about 12% of the budget. The creep follows the usual patterns:

- Excluded channels and content: SMS reminders, Spanish, insurance checks, blog articles.
- "Small" extensions of agreed features: photo attachments, family accounts, bulk messages.
- Broken limits: a fourth clinic, two-way PMS sync, a third design round.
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

## Live updates (real test messages)

The "Live updates" card previews the message a manager would get on a phone. When messenger variables are set on the server, it can also send one real test message to the developer's own account through `/api/notify`:

| Channel | Variables | Notes |
| --- | --- | --- |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Bot token from @BotFather. |
| Slack | `SLACK_WEBHOOK_URL` | An incoming webhook. |
| WhatsApp | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TO` | Meta Cloud API test number; free text is delivered only inside the 24-hour window after the recipient writes to the test number. |
| Microsoft Teams | `TEAMS_WEBHOOK_URL` | A Teams "Workflows" webhook URL (Power Automate, "Post to a channel when a webhook request is received"). |
| Email | `RESEND_API_KEY`, `EMAIL_TO`, optional `EMAIL_FROM` | Resend API key; mail goes only to `EMAIL_TO`, the developer's own address. |

Channels without variables stay preview-only (Microsoft Teams and Email always do). Tokens stay on the server, requests must come from the same site, and sending is limited to 3 messages per visitor per 10 minutes and 40 per day. Covered by `tests/notify.test.ts`.
