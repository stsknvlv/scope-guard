import { test } from "node:test";
import assert from "node:assert/strict";
import { changeRequestMarkdown, heuristicAssess, matchClauses, scheduleDays } from "../lib/classify";
import { demoProject } from "../lib/demo";
import { clientSummary, cumulative, rows, summary, totalWeeks, weeks } from "../lib/metrics";
import type { Analysis } from "../lib/types";

const project = demoProject();
const check = (title: string, body = "") => heuristicAssess({ id: "t", title, body }, project);

test("the demo project is deterministic and every request has a hand label", () => {
  assert.deepEqual(demoProject(), demoProject());
  assert.ok(project.requests.every((r) => r.expected));
});

test("an excluded channel is out of scope and cites the exclusion", () => {
  const a = check("Reminders by SMS", "Send reminders by SMS instead of email.");
  assert.equal(a.verdict, "out");
  assert.equal(a.clauseIds[0], "4.2");
  assert.ok(a.changeRequest);
});

test("breaking an explicit limit is out of scope", () => {
  assert.equal(check("Fourth location", "We open a fourth clinic next year.").verdict, "out");
  assert.equal(check("Another round of design", "The board wants another round of design revisions.").verdict, "out");
});

test("stretching a deliverable is unclear, and an agreed feature is in scope", () => {
  assert.equal(check("Attach X-rays", "Let patients upload X-rays to their treatment history.").verdict, "unclear");
  const a = check("Reschedule link", "Patients should be able to reschedule an appointment.");
  assert.equal(a.verdict, "in");
  assert.equal(a.changeRequest, undefined);
});

test("text no clause mentions is never in scope", () => {
  assert.notEqual(check("Lobby screens", "Quarterly newsletter for the lobby screens").verdict, "in");
});

test("matching is on whole words", () => {
  assert.equal(matchClauses("Paying attention", "nothing here", project.clauses).some((m) => m.hits.includes("pay")), false);
});

test("the heuristic agrees with the hand labels on most of the demo log", () => {
  const ok = project.requests.filter((r) => check(r.title, r.body).verdict === r.expected).length;
  assert.ok(ok >= project.requests.length * 0.8, `only ${ok} of ${project.requests.length}`);
});

test("cost and timeline are computed from hours, rate and capacity", () => {
  const a = check("Spanish version", "The whole portal in Spanish.");
  assert.equal(a.changeRequest!.cost, a.hours * project.rate);
  assert.equal(scheduleDays(19, 18), 1.5);
  const md = changeRequestMarkdown(a.changeRequest!, a, project);
  assert.ok(md.includes("SOW section 4.3"));
  assert.ok(md.includes(`$${(a.hours * project.rate).toLocaleString("en-US")}`));
});

test("summary leaves declined requests out and counts work built without a CR", () => {
  const analysis: Analysis = { source: "heuristic", generatedAt: "2026-12-10", assessments: project.requests.map((r) => heuristicAssess(r, project)) };
  const all = rows(project, analysis);
  const s = summary(project, all);
  assert.equal(all.find((r) => r.title.startsWith("Blog"))!.status, "Declined");
  const liveOut = all.filter((r) => r.a.verdict === "out" && r.status !== "Declined").reduce((x, r) => x + r.a.hours, 0);
  assert.equal(s.outHours, liveOut);
  assert.ok(s.leakedHours > 0 && s.leakedHours <= s.outHours + s.unclearHours);
  const pts = cumulative(project, all);
  assert.equal(pts.length, weeks(project));
  assert.ok(weeks(project) < totalWeeks(project));
  assert.equal(pts[pts.length - 1].out, s.outHours);
});

test("the client message lists every open out-of-scope request with the total", () => {
  const analysis = { source: "heuristic" as const, generatedAt: "", assessments: project.requests.map((r) => heuristicAssess(r, project)) };
  const all = rows(project, analysis);
  const text = clientSummary(project, all);
  const out = all.filter((r) => r.a.verdict === "out" && r.status !== "Declined");
  assert.equal(text.split("\n").filter((l) => l.startsWith("- ")).length, out.length);
  assert.ok(out.every((r) => text.includes(r.title)));
  assert.match(text, /Total: about \d+h/);
});
