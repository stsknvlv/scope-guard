import { handleAsk } from "../../../lib/claude";
import { rows, summary } from "../../../lib/metrics";
import type { Analysis, Project } from "../../../lib/types";
import analysis from "../../../data/analysis.json";
import clickup from "../../../data/project.clickup.json";
import jira from "../../../data/project.jira.json";
import notion from "../../../data/project.notion.json";
import sample from "../../../data/project.json";

export const POST = (request: Request) =>
  handleAsk(request, (source) => {
    const project = (source === "clickup" ? clickup : source === "jira" ? jira : source === "notion" ? notion : sample) as Project;
    const all = rows(project, analysis as Analysis);
    return JSON.stringify({
      tool: source === "clickup" ? "ClickUp" : source === "jira" ? "Jira" : "Notion",
      project: { client: project.client, vendor: project.vendor, asOf: project.asOf, hourlyRateUsd: project.rate, contractedHours: project.budgetHours },
      totals: summary(project, all),
      contractClauses: project.clauses.map(({ id, kind, title, text }) => ({ id, kind, title, text })),
      requests: all.map((r) => ({ id: r.id, title: r.title, from: r.from, date: r.date, status: r.status, verdict: r.a.verdict, hours: r.a.hours, clauses: r.a.clauseIds })),
    });
  });
