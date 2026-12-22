"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Code2, Copy, Hammer, Inbox, ScrollText, Search, ShieldAlert, ShieldCheck, Sparkles, TriangleAlert, CircleHelp } from "lucide-react";
import AskClaude from "./ask";
import LiveUpdates from "./live-updates";
import { changeRequestMarkdown, heuristicAssess, matchClauses } from "../lib/classify";
import { byRequester, clausePressure, cumulative, fmtH, fmtUsd, rows, clientSummary, summary, totalWeeks, weeks, type Row } from "../lib/metrics";
import { VERDICT_LABEL, type Analysis, type Assessment, type Clause, type Project, type Verdict } from "../lib/types";

// Set NEXT_PUBLIC_REPO_URL in Vercel to show the source link.
const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL;

type Filter = "all" | Verdict | "leaked";

const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const pct = (v: number) => `${Math.round(v * 100)}%`;
const person = (from: string) => from.replace(/\s*\(.*\)$/, "");
const role = (from: string) => from.match(/\((.*)\)/)?.[1] ?? "";

function Badge({ v, big }: { v: Verdict; big?: boolean }) {
  const Icon = v === "out" ? TriangleAlert : v === "unclear" ? CircleHelp : ShieldCheck;
  return (
    <span className={`badge ${v}${big ? " big" : ""}`}>
      <Icon size={big ? 14 : 12} /> {VERDICT_LABEL[v]}
    </span>
  );
}

function Status({ s }: { s: Row["status"] }) {
  const cls = { Done: "done", "In progress": "prog", New: "new", Declined: "declined" }[s];
  return <span className={`status ${cls}`}>{s}</span>;
}

function View({ project, analysis, switcher }: { project: Project; analysis: Analysis; switcher: ReactNode }) {
  const all = useMemo(() => rows(project, analysis), [project, analysis]);
  const s = useMemo(() => summary(project, all), [project, all]);
  const clauseById = useMemo(() => new Map(project.clauses.map((c) => [c.id, c])), [project]);

  const [filter, setFilter] = useState<Filter>("out");
  const shown = all.filter((r) => (filter === "all" ? true : filter === "leaked" ? r.leaked : r.a.verdict === filter));
  const firstOut = all.find((r) => r.leaked && r.a.verdict === "out") ?? all[0];
  const [selId, setSelId] = useState(firstOut.id);
  const sel = all.find((r) => r.id === selId) ?? all[0];
  const pick = (id: string) => {
    setSelId(id);
    // On narrow screens the detail panel sits below the table: bring it into view.
    if (window.innerWidth <= 980) document.getElementById("detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const filters: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: "All", n: all.length },
    { id: "out", label: "Out of scope", n: all.filter((r) => r.a.verdict === "out").length },
    { id: "unclear", label: "Unclear", n: all.filter((r) => r.a.verdict === "unclear").length },
    { id: "in", label: "In scope", n: all.filter((r) => r.a.verdict === "in").length },
    { id: "leaked", label: "Done without approval", n: s.leakedCount },
  ];

  const aiLabel = analysis.source === "gemini" ? `Gemini (${analysis.model})` : "keyword heuristic";

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden><ShieldAlert size={20} /></span>
          <div>
            Scope Guard
            <small>scope creep watch for client projects</small>
          </div>
        </div>
        <div className="topMeta">
          {switcher}
          {REPO_URL && <a className="ghost" href={REPO_URL} target="_blank" rel="noreferrer"><Code2 size={15} /> Source</a>}
        </div>
      </header>

      <main className="content">
        <section className="card brief" aria-label="In plain words">
          <div><span>What it is</span><p>It checks every request a client sends against the signed contract, and says which ones are extra work.</p></div>
          <div><span>Why use it</span><p>Clients keep asking for "small" extras. The team does them for free and the project quietly goes over budget.</p></div>
          <div><span>What you get</span><p>A list of the extra requests with their cost, and a ready draft message asking the client to approve and pay.</p></div>
        </section>

        <section className="hero">
          <div>
            <p className="eyebrow">{project.client} · {project.name} · fixed price {project.budgetHours}h · week {weeks(project)} of {totalWeeks(project)}</p>
            <h1>The client has asked for <em>{fmtH(s.outHours)}</em> of work the price does not cover.</h1>
            <p className="lede">
              {s.count.out} of {s.count.total} requests in the {project.source === "clickup" ? "ClickUp" : project.source === "jira" ? "Jira" : "Notion"} log fall outside the signed SOW (statement of work, the contract that lists what was agreed): <strong>{fmtUsd(s.outCost)}</strong> at ${project.rate}/h,{" "}
              <strong>{pct(s.budgetShare)}</strong> of the budget and about <strong>{s.scheduleDays} working days</strong>.{" "}
              {s.leakedCount > 0 && <><strong>{fmtH(s.leakedHours)}</strong> of out-of-scope or unconfirmed work is already in progress or done without the client's approval of extra pay (a "change request").</>}
            </p>
          </div>
          <BudgetBars project={project} s={s} message={clientSummary(project, all)} />
        </section>

        <LiveUpdates
          product="Scope Guard"
          intro="Get a short message when extra work piles up, even when you are away from your desk. Pick where it should arrive and what counts as urgent."
          rules={[
            { id: "new", label: "a new out-of-scope request arrives", message: `New out-of-scope request: "${firstOut.title}", about ${fmtH(firstOut.a.hours)}. A draft change request is ready.` },
            { id: "leak", label: "extra work is built without approval", message: `${fmtH(s.leakedHours)} of extra work is already in progress or done without an approved change request (${s.leakedCount} requests).` },
            { id: "budget", label: "extras grow past a share of the budget", message: `Extra requests now equal ${pct(s.budgetShare)} of the budget: ${fmtUsd(s.outCost)} at ${project.rate}/h.` },
          ]}
        />

        <AskClaude source={project.source} examples={["Who asks for the most extra work?", "What should I tell the client?", "Which extra items are already being built?"]} />

        <section className="stats">
          <div className="card stat">
            <div><Inbox size={15} /> Requests logged</div>
            <strong>{s.count.total}</strong>
            <small>{fmtDate(project.start)} – {fmtDate(project.asOf)}, {s.count.declined} declined</small>
          </div>
          <div className="card stat out">
            <div><TriangleAlert size={15} /> Out of scope</div>
            <strong>{s.count.out}</strong>
            <small>{fmtH(s.outHours)} · {fmtUsd(s.outCost)} to quote as change requests</small>
          </div>
          <div className="card stat unclear">
            <div><CircleHelp size={15} /> Unclear</div>
            <strong>{s.count.unclear}</strong>
            <small>{fmtH(s.unclearHours)} to confirm with the client</small>
          </div>
          <div className="card stat out">
            <div><Hammer size={15} /> Done without approval</div>
            <strong>{fmtUsd(s.leakedCost)}</strong>
            <small>{s.leakedCount} extra requests already in progress or done, {fmtH(s.leakedHours)}</small>
          </div>
        </section>

        <section className="split">
          <div className="card panel">
            <div className="panelHead">
              <div>
                <h2>How the creep built up</h2>
                <p>Cumulative estimated hours of requests outside the SOW, by week of the project.</p>
              </div>
            </div>
            <CreepChart points={cumulative(project, all)} budget={project.budgetHours} />
          </div>
          <div className="card panel">
            <div className="panelHead">
              <div>
                <h2>Who asks</h2>
                <p>Out-of-scope and unclear hours per requester.</p>
              </div>
            </div>
            <WhoAsks data={byRequester(all)} />
          </div>
        </section>

        <section className="split wide">
          <div className="card panel">
            <div className="panelHead">
              <div>
                <h2><ScrollText size={18} /> Request log</h2>
                <p>Every task and client request from the request log, checked against the SOW. Showing the out-of-scope ones first; use the tabs to see the rest. Click a row for the reasoning.</p>
              </div>
            </div>
            <div className="chips" role="tablist">
              {filters.map((f) => (
                <button key={f.id} className={filter === f.id ? "on" : ""} onClick={() => setFilter(f.id)}>
                  {f.label}<span>{f.n}</span>
                </button>
              ))}
            </div>
            <div className="tableWrap">
              <table className="table">
                <thead>
                  <tr>
                    <th className="hideSm">Date</th>
                    <th>Request</th>
                    <th className="hideSm">Status</th>
                    <th>Verdict</th>
                    <th className="num">Est.</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id} className={r.id === sel.id ? "sel" : ""} onClick={() => pick(r.id)}>
                      <td className="hideSm num" style={{ textAlign: "left" }}>{fmtDate(r.date)}</td>
                      <td className="title">
                        <strong>{r.title}</strong>
                        <small>{person(r.from)} · {r.channel}{r.a.clauseIds[0] ? ` · §${r.a.clauseIds[0]}` : ""}</small>
                      </td>
                      <td className="hideSm"><Status s={r.status} /></td>
                      <td><Badge v={r.a.verdict} /></td>
                      <td className="num">{r.a.verdict === "in" ? <span className="muted">—</span> : fmtH(r.a.hours)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Detail key={sel.id} r={sel} clauseById={clauseById} project={project} aiLabel={aiLabel} />
        </section>

        <section className="split even">
          <div className="card panel">
            <div className="panelHead">
              <div>
                <h2>Scope register</h2>
                <p>The signed SOW as clauses. Squares show the requests that lean on each clause.</p>
              </div>
            </div>
            <Register project={project} all={all} />
          </div>
          <Checker project={project} />
        </section>

        <section className="card panel method">
          <div>
            <h3><Sparkles size={15} /> How the verdicts are made</h3>
            <p>
              {analysis.source === "gemini" ? `Gemini (${analysis.model}, free tier)` : "A keyword heuristic"} read the SOW and the request log once and gave each request a verdict,
              the clauses it relies on and a rough estimate. The model's output is validated (known clause ids, plausible hours) and saved to JSON, so this page makes no AI calls.
            </p>
          </div>
          <div>
            <h3><ShieldCheck size={15} /> How good they are</h3>
            <p>
              {analysis.agreement
                ? `On this demo log, ${analysis.agreement.gemini !== undefined ? `Gemini agrees with hand labels on ${analysis.agreement.gemini} of ${analysis.agreement.total} requests and ` : ""}the offline keyword check on ${analysis.agreement.heuristic} of ${analysis.agreement.total}. The misses are borderline "unclear" calls and a new feature no clause mentions.`
                : "Verdicts are a first pass for the project manager, not a contract ruling."}
            </p>
          </div>
          <div>
            <h3><Hammer size={15} /> How the money is counted</h3>
            <p>
              Cost = hours × ${project.rate}/h. Timeline impact = hours ÷ {project.dailyCapacity} team hours per working day. "Built without a CR" counts out-of-scope or unclear requests already in
              progress or done. Declined requests are left out of the totals.
            </p>
          </div>
        </section>
        <p className="foot">
          {project.vendor}, {project.client} and every request are fictional. Verdicts: {aiLabel}, generated {analysis.generatedAt}.
        </p>
      </main>
    </div>
  );
}

// ---------- hero bars ----------

function BudgetBars({ project, s, message }: { project: Project; s: ReturnType<typeof summary>; message: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };
  const max = project.budgetHours + s.outHours + s.unclearHours;
  const w = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="budget">
      <div className="budgetRow">
        <span>Contracted</span>
        <span className="track"><span className="fill budgetFill" style={{ width: w(project.budgetHours) }} /></span>
        <strong>{fmtH(project.budgetHours)}</strong>
      </div>
      <div className="budgetRow">
        <span>Asked so far</span>
        <span className="track">
          <span className="fill budgetFill" style={{ width: w(project.budgetHours) }} />
          <span className="fill out" style={{ width: w(s.outHours) }} />
          <span className="fill unclear" style={{ width: w(s.unclearHours) }} />
        </span>
        <strong>{fmtH(project.budgetHours + s.outHours + s.unclearHours)}</strong>
      </div>
      <div className="legend" style={{ marginTop: 0 }}>
        <span><i className="key out" />Out of scope +{fmtH(s.outHours)}</span>
        <span><i className="key unclear" />Unclear +{fmtH(s.unclearHours)}</span>
      </div>
      <p>If every open request is built, the project grows by {pct((s.outHours + s.unclearHours) / project.budgetHours)} at the same fixed price.</p>
      {s.count.out > 0 && (
        <button type="button" className="copy clientCopy" onClick={copy}>{copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy message to the client</>}</button>
      )}
    </div>
  );
}

// ---------- cumulative chart ----------

function CreepChart({ points, budget }: { points: ReturnType<typeof cumulative>; budget: number }) {
  const W = 640, H = 260, L = 44, R = 64, T = 14, B = 30;
  const top = Math.max(...points.map((p) => p.out + p.unclear));
  const step = Math.ceil((top * 1.08) / 4 / 50) * 50;
  const maxY = step * 4;
  const x = (w: number) => L + ((w - 1) / (points.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B);
  const ticks = Array.from({ length: 5 }, (_, i) => step * i);
  const area = (lo: (p: (typeof points)[0]) => number, hi: (p: (typeof points)[0]) => number) =>
    `M${points.map((p) => `${x(p.week)},${y(hi(p))}`).join("L")}L${[...points].reverse().map((p) => `${x(p.week)},${y(lo(p))}`).join("L")}Z`;
  const last = points[points.length - 1];
  const [hover, setHover] = useState<number | null>(null);
  const hp = hover !== null ? points[hover] : null;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cumulative out-of-scope hours by week">
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
            <text className="tick" x={L - 8} y={y(t) + 4} textAnchor="end">{t}h</text>
          </g>
        ))}
        <path className="area out" d={area(() => 0, (p) => p.out)} />
        <path className="area unclear" d={area((p) => p.out, (p) => p.out + p.unclear)} />
        <path className="leakLine" d={`M${points.map((p) => `${x(p.week)},${y(p.leaked)}`).join("L")}`} />
        <line className="baseline" x1={L} x2={W - R} y1={y(0)} y2={y(0)} />
        {points.map((p) => (
          <text key={p.week} className="tick" x={x(p.week)} y={H - 10} textAnchor="middle">W{p.week}</text>
        ))}
        <text className="annot out" x={x(last.week) + 8} y={y(last.out / 2) + 4}>{fmtH(last.out)} out</text>
        <text className="annot" x={x(last.week) + 8} y={y(last.out + last.unclear / 2) + 4}>{fmtH(last.unclear)} unclear</text>
        <text className="annot" x={x(last.week) + 8} y={y(last.leaked) + 4 + (Math.abs(y(last.leaked) - y(last.out / 2)) < 16 ? 16 : 0)}>{fmtH(last.leaked)} built</text>
        {points.map((p, i) => (
          <rect key={p.week} className="hit" x={x(p.week) - (W - L - R) / (points.length - 1) / 2} width={(W - L - R) / (points.length - 1)} y={T} height={H - T - B}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
        ))}
        {hp && <line className="baseline" x1={x(hp.week)} x2={x(hp.week)} y1={T} y2={y(0)} style={{ pointerEvents: "none" }} />}
      </svg>
      <div className="legend">
        {hp ? (
          <span>Week {hp.week}: <b>{fmtH(hp.out)}</b> out of scope, <b>{fmtH(hp.unclear)}</b> unclear, <b>{fmtH(hp.leaked)}</b> already being built · {pct(hp.out / budget)} of budget</span>
        ) : (
          <>
            <span><i className="key out" />Out of scope</span>
            <span><i className="key unclear" />Unclear</span>
            <span><i className="key line" />Built without a change request</span>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- who asks ----------

function WhoAsks({ data }: { data: ReturnType<typeof byRequester> }) {
  const max = Math.max(...data.map((d) => d.out + d.unclear), 1);
  return (
    <div className="who">
      {data.map((d) => (
        <div className="whoRow" key={d.who}>
          <span>{person(d.who)}<small>{role(d.who)} · {d.count} requests</small></span>
          <span className="track" style={{ background: "transparent" }}>
            <span className="fill out" style={{ width: `${(d.out / max) * 100}%`, borderRadius: "4px 0 0 4px" }} />
            <span className="fill unclear" style={{ width: `${(d.unclear / max) * 100}%`, borderRadius: "0 4px 4px 0" }} />
          </span>
          <strong>{fmtH(d.out + d.unclear)}</strong>
        </div>
      ))}
      <div className="legend">
        <span><i className="key out" />Out of scope</span>
        <span><i className="key unclear" />Unclear</span>
      </div>
    </div>
  );
}

// ---------- request detail ----------

function Detail({ r, clauseById, project, aiLabel }: { r: Row; clauseById: Map<string, Clause>; project: Project; aiLabel: string }) {
  const [copied, setCopied] = useState(false);
  const cr = r.a.changeRequest;
  const copy = async () => {
    if (!cr) return;
    try {
      await navigator.clipboard.writeText(changeRequestMarkdown(cr, r.a, project));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };
  return (
    <aside id="detail" className="card panel detail" aria-live="polite">
      <div>
        <p className="eyebrow">{r.id} · {fmtDate(r.date)}</p>
        <h2 style={{ marginTop: 4 }}>{r.title}</h2>
      </div>
      <p className="reqText">“{r.body}”</p>
      <div className="meta">
        <span>{r.from}</span><span>via {r.channel}</span><Status s={r.status} />
        {r.leaked && <span className="badge leak">work started without approval</span>}
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        <div><Badge v={r.a.verdict} big /></div>
        <p className="rationale">{r.a.rationale}</p>
      </div>
      {r.a.clauseIds.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <p className="subhead" style={{ margin: 0 }}>SOW clauses relied on</p>
          {r.a.clauseIds.map((id) => {
            const c = clauseById.get(id);
            return c ? (
              <div className="clauseCite" key={id}>
                <b>§{c.id}</b>{c.title}<span className="muted"> · {c.kind}</span>
                <p>{c.text}</p>
              </div>
            ) : null;
          })}
        </div>
      )}
      {cr ? (
        <div className="cr">
          <div className="crHead">
            Draft change request
            <button className="copy" onClick={copy}>{copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy as Markdown</>}</button>
          </div>
          <div className="crBody">
            <p>{cr.summary}</p>
            <div className="crNums">
              <div><strong>{cr.hours}h</strong>rough estimate</div>
              <div><strong>{fmtUsd(cr.cost)}</strong>at ${project.rate}/h</div>
              <div><strong>+{cr.scheduleDays}d</strong>working days</div>
            </div>
            <p className="muted" style={{ fontSize: 13 }}>{cr.recommendation}</p>
          </div>
        </div>
      ) : r.a.verdict === "unclear" ? (
        <p className="note">Rough estimate {r.a.hours}h. Ask the client whether they read the clause the same way before the team starts; if not, it becomes a change request.</p>
      ) : (
        <p className="note">Covered by the agreed price. No change request needed.</p>
      )}
      <small>Verdict by {aiLabel}. A first pass for the project manager, not a contract ruling.</small>
    </aside>
  );
}

// ---------- scope register ----------

function Register({ project, all }: { project: Project; all: Row[] }) {
  const pressure = clausePressure(project, all);
  const groups: { kind: Clause["kind"]; label: string }[] = [
    { kind: "deliverable", label: "2 · Deliverables" },
    { kind: "limit", label: "3 · Limits" },
    { kind: "exclusion", label: "4 · Out of scope" },
  ];
  return (
    <div className="register">
      {groups.map((g) => (
        <div key={g.kind}>
          <p className="subhead">{g.label}</p>
          {pressure.filter((p) => p.clause.kind === g.kind).map((p) => (
            <div className="clause" key={p.clause.id}>
              <b>{p.clause.id}</b>
              <div>
                <h3>{p.clause.title}</h3>
                <p>{p.clause.text}</p>
              </div>
              <span className="pressure" title={`${p.in} in scope, ${p.unclear} unclear, ${p.out} out of scope`}>
                {Array.from({ length: p.out }, (_, i) => <i key={`o${i}`} className="out" />)}
                {Array.from({ length: p.unclear }, (_, i) => <i key={`u${i}`} className="unclear" />)}
                {Array.from({ length: p.in }, (_, i) => <i key={`i${i}`} className="in" />)}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ---------- try it ----------

const EXAMPLES = [
  { title: "SMS reminders", body: "Could reminders go out by SMS instead of email?" },
  { title: "Reschedule from the confirmation email", body: "Add a link in the booking confirmation email so patients can reschedule." },
  { title: "Attach X-rays to treatment history", body: "Patients want to upload their old X-rays into the treatment history." },
];

function Checker({ project }: { project: Project }) {
  const [title, setTitle] = useState(EXAMPLES[0].title);
  const [body, setBody] = useState(EXAMPLES[0].body);
  const a: Assessment | null = title.trim() || body.trim() ? heuristicAssess({ id: "try", title, body }, project) : null;
  const hits = a ? matchClauses(title, body, project.clauses).slice(0, 4) : [];
  return (
    <div className="card panel checker">
      <div className="panelHead" style={{ marginBottom: 0 }}>
        <div>
          <h2><Search size={18} /> Check a request</h2>
          <p>Type a new client request. A keyword check runs in your browser against the scope register above, with no AI call.</p>
        </div>
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short title" aria-label="Request title" />
      <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What the client asked for" aria-label="Request text" />
      <div className="examples">
        Try:
        {EXAMPLES.map((e) => (
          <button key={e.title} onClick={() => { setTitle(e.title); setBody(e.body); }}>{e.title}</button>
        ))}
      </div>
      {a && (
        <div className="result">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
            <Badge v={a.verdict} big />
            {a.verdict !== "in" && <span className="muted" style={{ fontSize: 13 }}>~{a.hours}h · {fmtUsd(a.hours * project.rate)}</span>}
          </div>
          <p className="rationale">{a.rationale}</p>
          {hits.length > 0 && (
            <div className="hits">
              <span className="muted">Matched:</span>
              {hits.map((h) => <code key={h.clause.id}>§{h.clause.id} {[...h.hits, ...h.beyond, ...h.breaks].join(", ")}</code>)}
            </div>
          )}
          {a.changeRequest && <small>A change request draft would be added for this item, like the ones in the log.</small>}
        </div>
      )}
    </div>
  );
}

// ---------- source picker: the demo can show the request log as it looks in different tools ----------

export interface Source { id: string; label: string; note: string; project: Project }

export default function Dashboard({ sources, analysis }: { sources: Source[]; analysis: Analysis }) {
  const [id, setId] = useState(sources[0].id);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("source");
    if (fromUrl && sources.some((s) => s.id === fromUrl)) setId(fromUrl);
    else if (sources.length > 1 && !sessionStorage.getItem("scope-guard-source-seen")) setAsking(true);
  }, [sources]);

  const choose = (next: string) => {
    setId(next);
    setAsking(false);
    sessionStorage.setItem("scope-guard-source-seen", "1");
    const url = new URL(window.location.href);
    url.searchParams.set("source", next);
    window.history.replaceState(null, "", url);
  };

  const current = sources.find((s) => s.id === id) ?? sources[0];
  const switcher =
    sources.length > 1 ? (
      <label className="chip picker">
        Requests from
        <select value={current.id} onChange={(e) => choose(e.target.value)} aria-label="Tool the requests come from">
          {sources.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </label>
    ) : (
      <span className="chip">Demo data</span>
    );

  return (
    <>
      <View key={current.id} project={current.project} analysis={analysis} switcher={switcher} />
      {asking && (
        <div className="modalBack" role="dialog" aria-modal="true" aria-labelledby="pickTitle">
          <div className="modal card">
            <h2 id="pickTitle">Where does your team keep its requests?</h2>
            <p>Pick a tool and the demo loads a ready-made fake project from it. Nothing is typed in or sent anywhere, and no real data is shown.</p>
            <div className="pickList">
              {sources.map((s) => (
                <button key={s.id} onClick={() => choose(s.id)}>
                  <strong>{s.label}</strong>
                  <small>{s.note}</small>
                </button>
              ))}
            </div>
            <button className="skip" onClick={() => choose(current.id)}>Skip, show the default</button>
          </div>
        </div>
      )}
    </>
  );
}
