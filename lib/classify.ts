// Deterministic scope check: matches a request against the scope register by
// keyword phrases. It runs in the browser for "Check a request" and is the
// fallback for scripts/classify.ts when no Gemini key is set.
//
// Rules, in order:
// 1. The request names something the SOW excludes (section 4)  -> out of scope.
// 2. It matches a clause and contradicts an explicit limit in it -> out of scope
//    (a fourth location when the SOW says three, two-way sync when it says one-way).
// 3. It matches a deliverable but asks for more than it says    -> unclear.
// 4. It matches a deliverable                                    -> in scope.
// 5. Nothing matches                                             -> unclear (a closed-list
//    SOW makes it out of scope, but a keyword match is too weak to say so).

import type { Assessment, ChangeRequest, Clause, Project, ScopeRequest, Verdict } from "./types";

const DEFAULT_EXTRA_HOURS = 16; // an extension of an agreed feature
const IN_SCOPE_HOURS = 6;

const normalise = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/** True if `phrase` occurs in the normalised text as whole words (a trailing "s" or "es" is allowed). */
function has(text: string, phrase: string) {
  const p = normalise(phrase).trim();
  if (!p) return false;
  return text.includes(` ${p} `) || text.includes(` ${p}s `) || text.includes(` ${p}es `);
}

export interface ClauseMatch {
  clause: Clause;
  score: number;
  hits: string[];
  beyond: string[];
  breaks: string[];
}

export function matchClauses(title: string, body: string, clauses: Clause[]): ClauseMatch[] {
  const t = normalise(title);
  const all = normalise(`${title} ${body}`);
  return clauses
    .map((clause) => {
      const hits = clause.keywords.filter((k) => has(all, k));
      // Phrases count more than single words, and words in the title count double.
      const score = hits.reduce((s, k) => s + (k.includes(" ") ? 2 : 1) * (has(t, k) ? 2 : 1), 0);
      const beyond = (clause.beyond ?? []).filter((k) => has(all, k));
      const breaks = (clause.breaks ?? []).filter((k) => has(all, k));
      return { clause, score, hits, beyond, breaks };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);
}

const quote = (k: string[]) => k.map((x) => `"${x}"`).join(", ");

export function heuristicAssess(req: Pick<ScopeRequest, "id" | "title" | "body">, project: Pick<Project, "clauses" | "rate" | "dailyCapacity">): Assessment {
  const matches = matchClauses(req.title, req.body, project.clauses);
  const excl = matches.filter((m) => m.clause.kind === "exclusion");
  const limit = matches.find((m) => m.clause.kind !== "exclusion" && m.breaks.length);
  const deliv = matches.filter((m) => m.clause.kind === "deliverable");
  const stretched = deliv.find((m) => m.beyond.length);

  let verdict: Verdict;
  let clauses: Clause[];
  let rationale: string;
  let hours: number;

  if (excl.length) {
    const c = excl[0].clause;
    verdict = "out";
    clauses = [c, ...deliv.slice(0, 1).map((m) => m.clause)];
    rationale = `Section ${c.id} (${c.title}) puts this out of scope: "${c.text}" The request mentions ${quote(excl[0].hits)}.`;
    hours = c.extraHours ?? DEFAULT_EXTRA_HOURS * 2;
  } else if (limit) {
    const c = limit.clause;
    verdict = "out";
    clauses = [c];
    rationale = `Section ${c.id} sets a limit: "${c.text}" The request asks for ${quote(limit.breaks)}, which goes past it.`;
    hours = c.extraHours ?? DEFAULT_EXTRA_HOURS;
  } else if (stretched) {
    const c = stretched.clause;
    verdict = "unclear";
    clauses = [c];
    rationale = `Section ${c.id} covers ${c.title.toLowerCase()}, but only as written: "${c.text}" The request adds ${quote(stretched.beyond)}, which the clause does not mention. Confirm with the client before doing it.`;
    hours = c.extraHours ?? DEFAULT_EXTRA_HOURS;
  } else if (deliv.length) {
    const c = deliv[0].clause;
    verdict = "in";
    clauses = deliv.slice(0, 2).map((m) => m.clause);
    rationale = `Covered by section ${c.id} (${c.title}): "${c.text}"`;
    hours = IN_SCOPE_HOURS;
  } else {
    verdict = "unclear";
    clauses = [];
    rationale = "No clause of the SOW mentions this. Under a closed-list SOW that makes it out of scope, but check the wording with the client first.";
    hours = DEFAULT_EXTRA_HOURS;
  }

  const a: Assessment = { requestId: req.id, verdict, clauseIds: clauses.map((c) => c.id), rationale, hours };
  if (verdict === "out") a.changeRequest = changeRequest(req, hours, project, clauses[0]);
  return a;
}

export function changeRequest(
  req: Pick<ScopeRequest, "title" | "body">,
  hours: number,
  project: Pick<Project, "rate" | "dailyCapacity">,
  clause?: Clause,
  summary?: string,
  recommendation?: string,
): ChangeRequest {
  return {
    title: `Change request: ${req.title}`,
    summary: summary ?? req.body,
    hours,
    cost: hours * project.rate,
    scheduleDays: scheduleDays(hours, project.dailyCapacity),
    recommendation:
      recommendation ??
      (clause?.kind === "exclusion"
        ? `Quote it as a separate phase after launch; section ${clause.id} keeps it out of the current fixed price.`
        : "Quote it as a change to the current phase and get written approval before the work starts."),
  };
}

/** Working days the team needs for `hours`, rounded up to half a day. */
export const scheduleDays = (hours: number, dailyCapacity: number) => Math.ceil((hours / dailyCapacity) * 2) / 2;

/** Markdown version of a change request, for pasting into Notion or an email. */
export function changeRequestMarkdown(cr: ChangeRequest, a: Assessment, project: Pick<Project, "name" | "client" | "rate">) {
  return [
    `## ${cr.title}`,
    "",
    `**Project:** ${project.client} · ${project.name}`,
    `**Scope reference:** ${a.clauseIds.length ? `SOW section ${a.clauseIds.join(", ")}` : "not covered by the SOW"}`,
    "",
    `**What is asked:** ${cr.summary}`,
    "",
    `**Why it is a change:** ${a.rationale}`,
    "",
    `| Estimate | Cost at $${project.rate}/h | Timeline impact |`,
    "|---|---|---|",
    `| ${cr.hours} h | $${cr.cost.toLocaleString("en-US")} | +${cr.scheduleDays} working days |`,
    "",
    `**Recommendation:** ${cr.recommendation}`,
  ].join("\n");
}
