// Reads the scope register and the request log from Notion and writes
// data/project.notion.json in the same shape as the demo data.
// The databases come from .notion-seed-state.json, or from NOTION_SCOPE_DB_ID
// and NOTION_REQUESTS_DB_ID to use databases you made yourself with the same columns.
// Project settings (rate, budget, dates) are taken from data/project.json
// unless NOTION_PROJECT_* variables override them.
//
// Usage: npm run notion:import
// Then:  npm run classify -- --input data/project.notion.json
//        SCOPE_DATA=notion npm run dev

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { queryAll, read, STATE_FILE, type SeedState } from "../lib/notion";
import type { Clause, Project, ScopeRequest } from "../lib/types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const sharedEnv = process.env.NOTION_ENV_FILE ?? "../../Claude Files/notion.env"; // optional credentials file kept outside the repo
if (existsSync(sharedEnv)) process.loadEnvFile(sharedEnv);

async function main() {
  const state: Partial<SeedState> = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};
  const scopeDbId = process.env.NOTION_SCOPE_DB_ID ?? state.scopeDbId;
  const requestsDbId = process.env.NOTION_REQUESTS_DB_ID ?? state.requestsDbId;
  if (!scopeDbId || !requestsDbId) throw new Error("No databases: run npm run notion:seed or set NOTION_SCOPE_DB_ID and NOTION_REQUESTS_DB_ID.");
  const base: Project = JSON.parse(readFileSync("data/project.json", "utf8"));
  const env = process.env;

  const clauses: Clause[] = (await queryAll(scopeDbId)).map((pg) => {
    const p = pg.properties;
    return {
      id: read.text(p.ID),
      kind: (read.select(p.Kind) ?? "deliverable") as Clause["kind"],
      title: read.title(p.Clause),
      text: read.text(p.Text),
      keywords: read.list(p.Keywords),
      beyond: read.list(p.Beyond),
      breaks: read.list(p.Breaks),
      extraHours: read.num(p["Extra hours"]),
    };
  });
  clauses.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));

  const requests: ScopeRequest[] = (await queryAll(requestsDbId)).map((pg, i) => {
    const p = pg.properties;
    return {
      id: read.text(p.ID) || `N-${i + 1}`,
      title: read.title(p.Request),
      body: read.text(p.Details),
      from: read.text(p.From) || "Unknown",
      channel: (read.select(p.Channel) ?? "Email") as ScopeRequest["channel"],
      date: read.date(p.Date) ?? pg.created_time.slice(0, 10),
      status: (read.select(p.Status) ?? "New") as ScopeRequest["status"],
      expected: base.requests.find((b) => b.id === read.text(p.ID))?.expected, // hand label, not stored in Notion
      url: pg.url,
    };
  });
  requests.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  const project: Project = {
    ...base,
    source: "notion",
    name: env.NOTION_PROJECT_NAME ?? base.name,
    client: env.NOTION_PROJECT_CLIENT ?? base.client,
    rate: Number(env.NOTION_PROJECT_RATE ?? base.rate),
    budgetHours: Number(env.NOTION_PROJECT_BUDGET_HOURS ?? base.budgetHours),
    clauses,
    requests,
  };
  writeFileSync("data/project.notion.json", JSON.stringify(project, null, 2) + "\n");
  console.log(`Wrote data/project.notion.json: ${clauses.length} clauses, ${requests.length} requests.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
