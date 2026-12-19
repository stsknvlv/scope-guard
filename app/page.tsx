import { existsSync, readFileSync } from "node:fs";
import type { Analysis, Project } from "../lib/types";
import Dashboard, { type Source } from "./dashboard";

// Everything is static: the project and the verdicts are committed JSON files,
// read at build time, so visitors trigger no Notion or AI calls.
// SCOPE_DATA=notion shows a local Notion snapshot (data/*.notion.json) instead of the demo.
function load() {
  const suffix = process.env.SCOPE_DATA === "notion" && existsSync("data/project.notion.json") ? ".notion" : "";
  const json = (name: string) => JSON.parse(readFileSync(`data/${name}${suffix}.json`, "utf8"));
  return { project: json("project") as Project, analysis: json("analysis") as Analysis };
}

export default function Page() {
  const { project, analysis } = load();
  const sources: Source[] = [];
  // The same fake project, kept in each tool. Verdicts are keyed by request id, so they are shared.
  if (existsSync("data/project.clickup.json")) {
    sources.push({
      id: "clickup",
      label: "ClickUp",
      note: "A real demo space in ClickUp, read back through the ClickUp API.",
      project: JSON.parse(readFileSync("data/project.clickup.json", "utf8")) as Project,
    });
  }
  if (existsSync("data/project.jira.json")) {
    sources.push({
      id: "jira",
      label: "Jira",
      note: "A real Jira Cloud project, read back through the Jira API.",
      project: JSON.parse(readFileSync("data/project.jira.json", "utf8")) as Project,
    });
  }
  if (existsSync("data/project.notion.json")) {
    sources.push({
      id: "notion",
      label: "Notion",
      note: "A real Notion workspace (scope register and request log as two databases), read back through the Notion API.",
      project: JSON.parse(readFileSync("data/project.notion.json", "utf8")) as Project,
    });
  } else {
    sources.push({
      id: "notion",
      label: "Notion (sample)",
      note: "Sample data laid out like a Notion database. The Notion importer is included but not connected to a live workspace.",
      project,
    });
  }
  return <Dashboard sources={sources} analysis={analysis} />;
}
