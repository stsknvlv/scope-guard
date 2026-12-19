// Creates the demo request log in a real Jira Cloud project (default key SGDEMO): one issue per request.
// Status maps to workflow states (To Do, In Progress, Done); "Declined" is Done plus a "declined" label.
// Run: npm run jira:seed   (needs JIRA_EMAIL and JIRA_TOKEN; safe to rerun, it skips issues that exist)
import { readFileSync } from "node:fs";
import { jiraClient, loadJiraEnv } from "../lib/jira";
import type { Project } from "../lib/types";

loadJiraEnv();
const KEY = process.env.JIRA_PROJECT_KEY ?? "SGDEMO";
const jira = jiraClient();
const project = JSON.parse(readFileSync("data/project.json", "utf8")) as Project;

async function ensureProject() {
  try {
    await jira("GET", `/rest/api/3/project/${KEY}`);
  } catch {
    const me = await jira("GET", "/rest/api/3/myself");
    await jira("POST", "/rest/api/3/project", {
      key: KEY, name: `Scope Guard Demo (${project.name})`, projectTypeKey: "software",
      projectTemplateKey: "com.pyxis.greenhopper.jira:gh-simplified-kanban-classic",
      leadAccountId: me.accountId, assigneeType: "PROJECT_LEAD",
      description: "Synthetic request log for the Scope Guard portfolio demo.",
    });
    console.log(`created project ${KEY}`);
  }
}

const bodyDoc = (text: string) => ({ type: "doc", version: 1, content: text.split(/\n\n+/).map((p) => ({ type: "paragraph", content: [{ type: "text", text: p }] })) });

async function main() {
  await ensureProject();
  const have = new Set<string>();
  let token: string | undefined;
  do {
    const q = new URLSearchParams({ jql: `project = ${KEY}`, fields: "labels", maxResults: "100" });
    if (token) q.set("nextPageToken", token);
    const page = await jira("GET", `/rest/api/3/search/jql?${q}`);
    for (const i of page.issues) for (const l of i.fields.labels ?? []) if (l.startsWith("req-")) have.add(l.slice(4).toUpperCase());
    token = page.nextPageToken;
  } while (token);

  const todo = project.requests.filter((r) => !have.has(r.id));
  const created: { key: string; status: string }[] = [];
  for (let i = 0; i < todo.length; i += 40) {
    const batch = todo.slice(i, i + 40);
    const res = await jira("POST", "/rest/api/3/issue/bulk", {
      issueUpdates: batch.map((r) => ({
        fields: {
          project: { key: KEY }, summary: r.title, issuetype: { name: "Task" },
          description: bodyDoc(`Requested by ${r.from} via ${r.channel} on ${r.date}.\n\n${r.body}\n\nDemo key: ${r.id}`),
          labels: [`req-${r.id.toLowerCase()}`, r.channel.toLowerCase(), ...(r.status === "Declined" ? ["declined"] : []), ...(r.expected ? [`hand-${r.expected}`] : [])],
        },
      })),
    });
    if (res.errors?.length) throw new Error("Bulk create errors: " + JSON.stringify(res.errors).slice(0, 500));
    res.issues.forEach((issue: any, n: number) => created.push({ key: issue.key, status: batch[n].status }));
  }

  for (const c of created) {
    if (c.status === "New") continue;
    const wanted = c.status === "In progress" ? "indeterminate" : "done";
    const { transitions } = await jira("GET", `/rest/api/3/issue/${c.key}/transitions`);
    const t = transitions.find((x: any) => x.to?.statusCategory?.key === wanted);
    if (!t) throw new Error(`No ${wanted} transition on ${c.key}`);
    await jira("POST", `/rest/api/3/issue/${c.key}/transitions`, { transition: { id: t.id } });
  }
  console.log(`done: ${created.length} issues created, ${have.size} already there`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
