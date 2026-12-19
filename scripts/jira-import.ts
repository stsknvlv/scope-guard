// Reads the request log back from Jira into data/project.jira.json.
// Run: npm run jira:import   (needs JIRA_EMAIL and JIRA_TOKEN; reads the project written by jira:seed)
// The SOW clauses are not stored in Jira here, so they are carried over from data/project.json.
import { readFileSync, writeFileSync } from "node:fs";
import { jiraClient, loadJiraEnv } from "../lib/jira";
import type { Project, RequestStatus, ScopeRequest, Verdict } from "../lib/types";

loadJiraEnv();
const KEY = process.env.JIRA_PROJECT_KEY ?? "SGDEMO";
const SITE = (process.env.JIRA_SITE ?? "https://stsknvlv.atlassian.net").replace(/\/$/, "");
const jira = jiraClient();
const base = JSON.parse(readFileSync("data/project.json", "utf8")) as Project;

/** Flattens an Atlassian Document Format body into plain text, one blank line between paragraphs. */
function text(node: any): string {
  if (!node) return "";
  if (node.type === "text") return node.text ?? "";
  const inner = (node.content ?? []).map(text);
  return node.type === "doc" ? inner.join("\n\n") : inner.join("");
}

async function main() {
  const requests: ScopeRequest[] = [];
  let token: string | undefined;
  do {
    const q = new URLSearchParams({ jql: `project = ${KEY} ORDER BY key ASC`, fields: "summary,description,labels,status", maxResults: "100" });
    if (token) q.set("nextPageToken", token);
    const page = await jira("GET", `/rest/api/3/search/jql?${q}`);
    for (const i of page.issues) {
      const d = text(i.fields.description);
      const head = d.match(/^Requested by (.+) via (Email|Call|Meeting|Slack) on (\d{4}-\d{2}-\d{2})\./);
      const key = d.match(/Demo key: (REQ-\d+)/)?.[1];
      if (!head || !key) continue;
      const labels: string[] = i.fields.labels ?? [];
      const cat = i.fields.status?.statusCategory?.key;
      const status: RequestStatus = cat === "done" ? (labels.includes("declined") ? "Declined" : "Done") : cat === "indeterminate" ? "In progress" : "New";
      const hand = labels.find((l) => l.startsWith("hand-"))?.slice(5) as Verdict | undefined;
      requests.push({
        id: key, title: i.fields.summary, body: d.slice(head[0].length).replace(/Demo key: REQ-\d+\s*$/, "").trim(),
        from: head[1], channel: head[2] as ScopeRequest["channel"], date: head[3], status, expected: hand, url: `${SITE}/browse/${i.key}`,
      });
    }
    token = page.nextPageToken;
  } while (token);
  requests.sort((a, b) => a.id.localeCompare(b.id));
  const project: Project = { ...base, source: "jira", requests };
  writeFileSync("data/project.jira.json", JSON.stringify(project, null, 2) + "\n");
  console.log(`imported ${requests.length} requests from Jira`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
