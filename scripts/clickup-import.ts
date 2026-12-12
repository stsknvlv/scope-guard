// Reads the request log back from ClickUp into data/project.clickup.json.
// Run: npm run clickup:import   (needs CLICKUP_TOKEN; reads the list written by clickup:seed)
// The SOW clauses are not stored in ClickUp here, so they are carried over from data/project.json.
import { readFileSync, writeFileSync } from "node:fs";
import { clickup, requireEnv } from "../lib/clickup";
import type { Project, RequestStatus, ScopeRequest, Verdict } from "../lib/types";

const token = requireEnv("CLICKUP_TOKEN");
const base = JSON.parse(readFileSync("data/project.json", "utf8")) as Project;
const { list } = JSON.parse(readFileSync(".clickup-seed-state.json", "utf8")) as { list: string };

function statusOf(t: any): RequestStatus {
  const tags = (t.tags as { name: string }[]).map((g) => g.name);
  if (t.status.status === "complete") return tags.includes("declined") ? "Declined" : "Done";
  return tags.includes("in-progress") ? "In progress" : "New";
}

async function main() {
  const requests: ScopeRequest[] = [];
  for (let page = 0; ; page++) {
    const { tasks } = await clickup<{ tasks: any[] }>(token, "GET", `/list/${list}/task?include_closed=true&page=${page}`);
    for (const t of tasks) {
      const d: string = t.description ?? "";
      const head = d.match(/^Requested by (.+) via (Email|Call|Meeting|Slack) on (\d{4}-\d{2}-\d{2})\./);
      const key = d.match(/Demo key: (REQ-\d+)/)?.[1];
      if (!head || !key) continue;
      const body = d.slice(head[0].length).replace(/Demo key: REQ-\d+\s*$/, "").trim();
      const hand = (t.tags as { name: string }[]).find((g) => g.name.startsWith("hand-"))?.name.slice(5) as Verdict | undefined;
      requests.push({
        id: key, title: t.name, body, from: head[1], channel: head[2] as ScopeRequest["channel"], date: head[3],
        status: statusOf(t), expected: hand, url: t.url,
      });
    }
    if (tasks.length < 100) break;
  }
  requests.sort((a, b) => a.id.localeCompare(b.id));
  const project: Project = { ...base, source: "clickup", requests };
  writeFileSync("data/project.clickup.json", JSON.stringify(project, null, 2) + "\n");
  console.log(`imported ${requests.length} requests from ClickUp`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
