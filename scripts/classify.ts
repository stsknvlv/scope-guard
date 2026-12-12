// Builds data/analysis.json: a scope verdict, the clauses it relies on, a
// rough estimate and (for out-of-scope items) a change request per request.
//
// With GEMINI_API_KEY set (free tier is enough), Gemini reads the SOW and the
// request log and writes the verdicts. Without it, the keyword heuristic in
// lib/classify.ts is used. Either way the output is committed, so visitors of
// the demo never trigger an AI call. Cost and timeline impact are always
// computed from the hours, the rate and the team capacity, never by the model.
//
// Usage: npm run classify            (reads .env.local if present)
//        npm run classify -- --input data/project.notion.json

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { changeRequest, heuristicAssess } from "../lib/classify";
import type { Analysis, Assessment, Project, Verdict } from "../lib/types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const inputArg = process.argv.indexOf("--input");
const INPUT = inputArg > 0 ? process.argv[inputArg + 1] : "data/project.json";
const OUTPUT = INPUT.replace(/project(\.\w+)?\.json$/, "analysis$1.json");
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash";
const project: Project = JSON.parse(readFileSync(INPUT, "utf8"));
const today = new Date().toISOString().slice(0, 10);

const heuristic = project.requests.map((r) => heuristicAssess(r, project));

interface GeminiItem {
  id: string;
  verdict: Verdict;
  clauseIds: string[];
  rationale: string;
  hours: number;
  summary?: string;
  recommendation?: string;
}

async function fromGemini(key: string): Promise<Assessment[]> {
  const sow = project.clauses.map((c) => ({ id: c.id, kind: c.kind, title: c.title, text: c.text }));
  const requests = project.requests.map((r) => ({ id: r.id, title: r.title, body: r.body, from: r.from }));
  const prompt = `You are a delivery manager at ${project.vendor}, guarding the fixed-price scope of the "${project.name}" project for ${project.client}.
The SOW below is a closed list: "deliverable" clauses are what the price covers, "limit" clauses cap them, "exclusion" clauses are explicitly out.
For each request decide:
- "in": an agreed deliverable covers it as written (configuration, bug fixes and details of an agreed feature count as in).
- "unclear": it touches an agreed deliverable but goes past its wording, or the SOW is silent and the client could reasonably argue it is implied.
- "out": an exclusion names it, it breaks a limit, or it is a new capability no clause mentions.

For each request return:
- clauseIds: the SOW clause ids the verdict relies on, most relevant first (empty only if no clause is relevant).
- rationale: 1 or 2 plain sentences that cite the clause by number ("Section 4.2 excludes ...").
- hours: a realistic effort estimate in whole hours for a 3-person web team that already knows the codebase, covering design, build, test and release of this request alone. Typical sizes: a copy or config tweak 1-2h, a small UI change 3-6h, a new screen or integration point 12-30h. Do not inflate or pad.
- For "out" only: summary (one sentence, what the client asks, in their terms) and recommendation (one sentence: separate phase, change to current phase, or decline).
No marketing words, no exclamation marks.

Return JSON: [{"id": string, "verdict": "in"|"unclear"|"out", "clauseIds": string[], "rationale": string, "hours": number, "summary"?: string, "recommendation"?: string}]

SOW: ${JSON.stringify(sow)}

REQUESTS: ${JSON.stringify(requests)}`;

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
  const body = await res.json();
  const items = JSON.parse(body.candidates[0].content.parts[0].text) as GeminiItem[];

  // Validate everything the model returns before trusting it.
  const ids = new Set(project.clauses.map((c) => c.id));
  const byId = new Map(items.map((i) => [i.id, i]));
  return project.requests.map((r) => {
    const i = byId.get(r.id);
    if (!i) throw new Error(`no verdict for ${r.id}`);
    if (!["in", "unclear", "out"].includes(i.verdict)) throw new Error(`${r.id}: bad verdict ${i.verdict}`);
    const unknown = i.clauseIds.filter((c) => !ids.has(c));
    if (unknown.length) throw new Error(`${r.id}: unknown clauses ${unknown.join(", ")}`);
    const hours = Math.round(i.hours);
    if (!(hours >= 1 && hours <= 400)) throw new Error(`${r.id}: implausible estimate ${i.hours}`);
    const a: Assessment = { requestId: r.id, verdict: i.verdict, clauseIds: i.clauseIds, rationale: i.rationale.trim(), hours };
    if (i.verdict === "out") {
      const clause = project.clauses.find((c) => c.id === i.clauseIds[0]);
      a.changeRequest = changeRequest(r, hours, project, clause, i.summary, i.recommendation);
    }
    return a;
  });
}

const agree = (as: Assessment[]) => as.filter((a, k) => a.verdict === project.requests[k].expected).length;

async function main() {
  const labelled = project.requests.every((r) => r.expected);
  let analysis: Analysis = { source: "heuristic", generatedAt: today, assessments: heuristic };
  const key = process.env.GEMINI_API_KEY;
  if (key) {
    for (let attempt = 1; attempt <= 4 && analysis.source === "heuristic"; attempt++) {
      try {
        analysis = { source: "gemini", model: MODEL, generatedAt: today, assessments: await fromGemini(key) };
      } catch (err) {
        console.warn(`Attempt ${attempt}: ${(err as Error).message.slice(0, 200)}`);
        await new Promise((r) => setTimeout(r, 3000 * attempt));
      }
    }
    if (analysis.source === "heuristic") console.warn("Gemini gave no usable answer, using the heuristic.");
  } else {
    console.log("GEMINI_API_KEY not set, using the keyword heuristic.");
  }
  if (labelled) {
    analysis.agreement = {
      heuristic: agree(heuristic),
      gemini: analysis.source === "gemini" ? agree(analysis.assessments) : undefined,
      total: project.requests.length,
    };
  }
  writeFileSync(OUTPUT, JSON.stringify(analysis, null, 2) + "\n");
  const counts = Object.fromEntries((["in", "unclear", "out"] as const).map((v) => [v, analysis.assessments.filter((a) => a.verdict === v).length]));
  console.log(`Wrote ${OUTPUT} (${analysis.source}): ${JSON.stringify(counts)}${analysis.agreement ? `, agreement with hand labels ${JSON.stringify(analysis.agreement)}` : ""}`);
  analysis.assessments.forEach((a, k) => {
    const r = project.requests[k];
    if (r.expected && r.expected !== a.verdict) console.log(`  differs from hand label: ${r.id} ${r.title}: ${a.verdict} (label ${r.expected})`);
  });
}

main();
