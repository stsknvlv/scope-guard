// Writes the verdicts back to Notion: Verdict, SOW clauses, Estimate (h) and
// Rationale on each row of the Requests database, so the labels live where
// the team works.
//
// Usage: npm run notion:import && npm run classify -- --input data/project.notion.json && npm run notion:sync

import { existsSync, readFileSync } from "node:fs";
import { notion, num, select, text } from "../lib/notion";
import { VERDICT_LABEL, type Analysis, type Project } from "../lib/types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const sharedEnv = process.env.NOTION_ENV_FILE ?? "../../Claude Files/notion.env"; // optional credentials file kept outside the repo
if (existsSync(sharedEnv)) process.loadEnvFile(sharedEnv);

async function main() {
  const project: Project = JSON.parse(readFileSync("data/project.notion.json", "utf8"));
  const analysis: Analysis = JSON.parse(readFileSync("data/analysis.notion.json", "utf8"));
  const byId = new Map(analysis.assessments.map((a) => [a.requestId, a]));
  let n = 0;
  for (const r of project.requests) {
    const a = byId.get(r.id);
    const pageId = r.url?.match(/([0-9a-f]{32})(?:\?|$)/)?.[1];
    if (!a || !pageId) continue;
    await notion("PATCH", `/pages/${pageId}`, {
      properties: {
        Verdict: select(VERDICT_LABEL[a.verdict]),
        "SOW clauses": text(a.clauseIds.join(", ")),
        "Estimate (h)": num(a.hours),
        Rationale: text(a.rationale),
      },
    });
    n++;
  }
  console.log(`Updated ${n} requests in Notion.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
