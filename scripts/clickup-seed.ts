// Creates the demo request log in a ClickUp workspace: one space, one list, one task per request.
// Run: npm run clickup:seed   (needs CLICKUP_TOKEN in .env.local; safe to run again, it skips tasks that exist)
import { readFileSync, writeFileSync } from "node:fs";
import { clickup, requireEnv } from "../lib/clickup";
import type { Project } from "../lib/types";

const token = requireEnv("CLICKUP_TOKEN");
const project = JSON.parse(readFileSync("data/project.json", "utf8")) as Project;
const SPACE = "Scope Guard Demo";
const LIST = `${project.name} requests`;
// The free plan only has "to do" and "complete", so the two other states are kept as tags.
const STATUS = { New: ["to do", null], "In progress": ["to do", "in-progress"], Done: ["complete", null], Declined: ["complete", "declined"] } as const;

async function main() {
  const { teams } = await clickup<{ teams: { id: string }[] }>(token, "GET", "/team");
  const team = teams[0].id;

  const { spaces } = await clickup<{ spaces: { id: string; name: string }[] }>(token, "GET", `/team/${team}/space?archived=false`);
  let space = spaces.find((s) => s.name === SPACE);
  if (!space) {
    space = await clickup(token, "POST", `/team/${team}/space`, {
      name: SPACE,
      multiple_assignees: true,
      features: { due_dates: { enabled: true, start_date: true }, tags: { enabled: true } },
    });
    console.log("created space", space!.name);
  }

  const { lists } = await clickup<{ lists: { id: string; name: string }[] }>(token, "GET", `/space/${space!.id}/list?archived=false`);
  let list = lists.find((l) => l.name === LIST);
  if (!list) list = await clickup(token, "POST", `/space/${space!.id}/list`, { name: LIST });
  console.log("list", list!.id);

  const have = new Set<string>();
  for (let page = 0; ; page++) {
    const { tasks } = await clickup<{ tasks: { description?: string }[] }>(token, "GET", `/list/${list!.id}/task?include_closed=true&page=${page}`);
    for (const t of tasks) for (const m of (t.description ?? "").matchAll(/Demo key: (REQ-\d+)/g)) have.add(m[1]);
    if (tasks.length < 100) break;
  }

  let made = 0;
  for (const r of project.requests) {
    if (have.has(r.id)) continue;
    const [status, state] = STATUS[r.status];
    const tags = [r.channel.toLowerCase()];
    if (state) tags.push(state);
    if (r.expected) tags.push(`hand-${r.expected}`);
    await clickup(token, "POST", `/list/${list!.id}/task`, {
      name: r.title,
      description: `Requested by ${r.from} via ${r.channel} on ${r.date}.\n\n${r.body}\n\nDemo key: ${r.id}`,
      status,
      start_date: Date.parse(r.date + "T09:00:00Z"),
      tags,
    });
    made++;
  }
  writeFileSync(".clickup-seed-state.json", JSON.stringify({ team, space: space!.id, list: list!.id }, null, 2));
  console.log(`done: ${made} tasks created, ${have.size} already there`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
