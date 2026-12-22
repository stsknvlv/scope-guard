// Aggregates for the dashboard: how much out-of-scope work has piled up,
// how much of it was already done without a change request, who asks and
// which clauses are under pressure.

import type { Analysis, Assessment, Project, ScopeRequest, Verdict } from "./types";

export interface Row extends ScopeRequest {
  a: Assessment;
  week: number;
  /** Work started or finished although the request was not in scope. */
  leaked: boolean;
}

export function rows(project: Project, analysis: Analysis): Row[] {
  const byId = new Map(analysis.assessments.map((a) => [a.requestId, a]));
  const start = Date.parse(`${project.start}T00:00:00Z`);
  return project.requests
    .filter((r) => byId.has(r.id))
    .map((r) => {
      const a = byId.get(r.id)!;
      return {
        ...r,
        a,
        week: Math.floor((Date.parse(`${r.date}T00:00:00Z`) - start) / (7 * 864e5)) + 1,
        leaked: a.verdict !== "in" && (r.status === "Done" || r.status === "In progress"),
      };
    })
    .sort((x, y) => x.date.localeCompare(y.date));
}

/** Project length in weeks. */
export function totalWeeks(project: Project) {
  return Math.ceil((Date.parse(`${project.end}T00:00:00Z`) - Date.parse(`${project.start}T00:00:00Z`)) / (7 * 864e5));
}

/** Weeks elapsed at the snapshot date. */
export function weeks(project: Project) {
  return Math.ceil((Date.parse(`${project.asOf}T00:00:00Z`) - Date.parse(`${project.start}T00:00:00Z`)) / (7 * 864e5));
}

const sum = (xs: Row[]) => xs.reduce((s, r) => s + r.a.hours, 0);

export function summary(project: Project, all: Row[]) {
  const live = all.filter((r) => r.status !== "Declined");
  const out = live.filter((r) => r.a.verdict === "out");
  const unclear = live.filter((r) => r.a.verdict === "unclear");
  const leaked = live.filter((r) => r.leaked);
  const outHours = sum(out);
  return {
    count: { in: all.filter((r) => r.a.verdict === "in").length, unclear: unclear.length, out: out.length, declined: all.length - live.length, total: all.length },
    outHours,
    outCost: outHours * project.rate,
    unclearHours: sum(unclear),
    leakedHours: sum(leaked),
    leakedCost: sum(leaked) * project.rate,
    leakedCount: leaked.length,
    budgetShare: outHours / project.budgetHours,
    scheduleDays: Math.ceil((outHours / project.dailyCapacity) * 2) / 2,
  };
}

/** Cumulative out-of-scope and unclear hours at the end of each week (declined requests excluded). */
export function cumulative(project: Project, all: Row[]) {
  const n = weeks(project);
  const pts: { week: number; out: number; unclear: number; leaked: number }[] = [];
  for (let w = 1; w <= n; w++) {
    const upTo = all.filter((r) => r.week <= w && r.status !== "Declined");
    pts.push({
      week: w,
      out: sum(upTo.filter((r) => r.a.verdict === "out")),
      unclear: sum(upTo.filter((r) => r.a.verdict === "unclear")),
      leaked: sum(upTo.filter((r) => r.leaked)),
    });
  }
  return pts;
}

/** Out-of-scope and unclear hours per requester, biggest first. */
export function byRequester(all: Row[]) {
  const m = new Map<string, Record<Verdict, number> & { count: number }>();
  for (const r of all) {
    if (r.status === "Declined") continue;
    const e = m.get(r.from) ?? { in: 0, unclear: 0, out: 0, count: 0 };
    e[r.a.verdict] += r.a.verdict === "in" ? 1 : r.a.hours;
    e.count++;
    m.set(r.from, e);
  }
  return [...m.entries()].map(([who, v]) => ({ who, ...v })).sort((a, b) => b.out + b.unclear - (a.out + a.unclear));
}

/** How many requests lean on each clause, split by verdict. */
export function clausePressure(project: Project, all: Row[]) {
  return project.clauses.map((c) => {
    const rs = all.filter((r) => r.a.clauseIds[0] === c.id);
    return { clause: c, in: rs.filter((r) => r.a.verdict === "in").length, unclear: rs.filter((r) => r.a.verdict === "unclear").length, out: rs.filter((r) => r.a.verdict === "out").length };
  });
}

export const fmtUsd = (v: number) => (v >= 10000 ? `$${(v / 1000).toFixed(1)}k` : `$${Math.round(v).toLocaleString("en-US")}`);
export const fmtH = (v: number) => `${Math.round(v)}h`;

/** One ready-to-send message listing every out-of-scope request that has not been declined. */
export function clientSummary(project: Project, all: Row[]) {
  const s = summary(project, all);
  const items = all.filter((r) => r.a.verdict === "out" && r.status !== "Declined");
  const lines = items.map((r) => `- ${r.title} (asked by ${r.from}): about ${fmtH(r.a.hours)}, ${fmtUsd(r.a.hours * project.rate)}${r.leaked ? " - work already started" : ""}`);
  return [
    `Subject: ${project.name}: requests outside the agreed scope`,
    "",
    `Hi ${project.client} team,`,
    "",
    `These ${items.length} requests go beyond what our statement of work covers:`,
    "",
    ...lines,
    "",
    `Total: about ${fmtH(s.outHours)}, ${fmtUsd(s.outCost)} at $${project.rate}/h, roughly ${s.scheduleDays} working days.`,
    "",
    "Could you tell us which of these you want to approve as a change request? We will agree the price and dates before any further extra work.",
    "",
    "Best regards",
  ].join("\n");
}
