// Shared data model. A project is what lives in Notion: a scope register
// (one row per SOW clause) and a request log (one row per task or client ask).

export type ClauseKind = "deliverable" | "exclusion" | "limit";
export type Verdict = "in" | "unclear" | "out";
export type RequestStatus = "New" | "In progress" | "Done" | "Declined";

export const VERDICTS: Verdict[] = ["in", "unclear", "out"];
export const VERDICT_LABEL: Record<Verdict, string> = { in: "In scope", unclear: "Unclear", out: "Out of scope" };

export interface Clause {
  id: string; // SOW section number, e.g. "2.3" or "4.1"
  kind: ClauseKind;
  title: string;
  text: string; // the wording agreed in the SOW
  keywords: string[]; // phrases that point a request at this clause
  beyond?: string[]; // phrases that push a matching request past what the clause covers
  breaks?: string[]; // phrases that contradict an explicit limit in the clause wording
  extraHours?: number; // typical effort when a request goes past this clause (exclusions, limits)
}

export interface ScopeRequest {
  id: string;
  title: string;
  body: string;
  from: string;
  channel: "Email" | "Call" | "Meeting" | "Slack";
  date: string; // ISO date
  status: RequestStatus;
  expected?: Verdict; // hand label, demo data only: used to measure the classifiers
  url?: string; // Notion page, when imported
}

export interface Project {
  source: "synthetic" | "notion" | "clickup" | "jira";
  name: string;
  client: string;
  vendor: string;
  start: string;
  end: string;
  asOf: string; // the log is a snapshot taken on this date (requests after it do not exist yet)
  rate: number; // USD per hour
  budgetHours: number; // fixed-price budget in hours
  dailyCapacity: number; // team hours per working day, for schedule impact
  clauses: Clause[];
  requests: ScopeRequest[];
}

export interface ChangeRequest {
  title: string;
  summary: string; // what is asked, in the client's terms
  hours: number;
  cost: number;
  scheduleDays: number;
  recommendation: string;
}

export interface Assessment {
  requestId: string;
  verdict: Verdict;
  clauseIds: string[]; // clauses the verdict relies on, most relevant first
  rationale: string;
  hours: number; // rough effort, also for in-scope items (for the burn picture)
  changeRequest?: ChangeRequest; // only for "out"
}

export interface Analysis {
  source: "gemini" | "heuristic";
  model?: string;
  generatedAt: string;
  assessments: Assessment[];
  agreement?: { heuristic: number; gemini?: number; total: number }; // matches with the hand labels
}
