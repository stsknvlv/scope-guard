// Creates the demo project in your Notion workspace: a project page with two
// databases, "Scope register" (one row per SOW clause) and "Requests" (the
// request log). Run it once; the ids are saved to .notion-seed-state.json.
//
// Setup: create an internal integration at https://www.notion.so/my-integrations,
// share an empty page with it (page menu > Connections), then set NOTION_TOKEN
// and NOTION_PARENT_PAGE_ID in .env.local.
//
// Usage: npm run notion:seed

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { date, notion, num, select, STATE_FILE, text, title, type SeedState } from "../lib/notion";
import type { Project } from "../lib/types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const sharedEnv = process.env.NOTION_ENV_FILE ?? "../../Claude Files/notion.env"; // optional credentials file kept outside the repo
if (existsSync(sharedEnv)) process.loadEnvFile(sharedEnv);

async function main() {
  if (existsSync(STATE_FILE)) throw new Error(`${STATE_FILE} exists: the project is already seeded. Delete the file to seed again.`);
  const parent = process.env.NOTION_PARENT_PAGE_ID;
  if (!parent) throw new Error("Set NOTION_PARENT_PAGE_ID to a page shared with your integration.");
  const p: Project = JSON.parse(readFileSync("data/project.json", "utf8"));

  const page = await notion("POST", "/pages", {
    parent: { page_id: parent },
    icon: { type: "emoji", emoji: "🛡️" },
    properties: { title: title(`${p.client} · ${p.name}`) },
    children: [
      {
        object: "block", type: "callout",
        callout: {
          icon: { type: "emoji", emoji: "📄" },
          rich_text: [{ text: { content: `Fixed price: ${p.budgetHours}h at $${p.rate}/h, ${p.start} to ${p.end}. Scope Guard checks every request below against the scope register.` } }],
        },
      },
    ],
  });
  console.log(`Project page: ${page.url}`);

  const scopeDb = await notion("POST", "/databases", {
    parent: { page_id: page.id },
    title: [{ text: { content: "Scope register" } }],
    properties: {
      Clause: { title: {} },
      ID: { rich_text: {} },
      Kind: { select: { options: [{ name: "deliverable", color: "green" }, { name: "limit", color: "yellow" }, { name: "exclusion", color: "red" }] } },
      Text: { rich_text: {} },
      Keywords: { rich_text: {} },
      Beyond: { rich_text: {} },
      Breaks: { rich_text: {} },
      "Extra hours": { number: {} },
    },
  });
  // Notion lists new rows first, so create them in reverse to keep the SOW order.
  for (const c of [...p.clauses].reverse()) {
    await notion("POST", "/pages", {
      parent: { database_id: scopeDb.id },
      properties: {
        Clause: title(c.title), ID: text(c.id), Kind: select(c.kind), Text: text(c.text),
        Keywords: text(c.keywords.join(", ")), Beyond: text((c.beyond ?? []).join(", ")), Breaks: text((c.breaks ?? []).join(", ")),
        "Extra hours": num(c.extraHours),
      },
    });
  }
  console.log(`Scope register: ${p.clauses.length} clauses`);

  const reqDb = await notion("POST", "/databases", {
    parent: { page_id: page.id },
    title: [{ text: { content: "Requests" } }],
    properties: {
      Request: { title: {} },
      ID: { rich_text: {} },
      Details: { rich_text: {} },
      From: { rich_text: {} },
      Channel: { select: { options: ["Email", "Call", "Meeting", "Slack"].map((name) => ({ name })) } },
      Date: { date: {} },
      Status: { select: { options: [{ name: "New", color: "gray" }, { name: "In progress", color: "yellow" }, { name: "Done", color: "green" }, { name: "Declined", color: "brown" }] } },
      // Filled by `npm run notion:sync` after `npm run classify`.
      Verdict: { select: { options: [{ name: "In scope", color: "green" }, { name: "Unclear", color: "yellow" }, { name: "Out of scope", color: "red" }] } },
      "SOW clauses": { rich_text: {} },
      "Estimate (h)": { number: {} },
      Rationale: { rich_text: {} },
    },
  });
  for (const r of [...p.requests].reverse()) {
    await notion("POST", "/pages", {
      parent: { database_id: reqDb.id },
      properties: {
        Request: title(r.title), ID: text(r.id), Details: text(r.body), From: text(r.from),
        Channel: select(r.channel), Date: date(r.date), Status: select(r.status),
      },
    });
  }
  console.log(`Requests: ${p.requests.length}`);

  const state: SeedState = { pageId: page.id, scopeDbId: scopeDb.id, requestsDbId: reqDb.id };
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
  console.log(`Saved ${STATE_FILE}. Next: npm run notion:import`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
