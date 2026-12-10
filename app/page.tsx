import { existsSync, readFileSync } from "node:fs";
import type { Analysis, Project } from "../lib/types";
import Dashboard from "./dashboard";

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
  return <Dashboard project={project} analysis={analysis} />;
}
