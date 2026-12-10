// Writes the synthetic demo project to data/project.json.
// Usage: npm run generate:demo
import { mkdirSync, writeFileSync } from "node:fs";
import { demoProject } from "../lib/demo";

mkdirSync("data", { recursive: true });
const p = demoProject();
writeFileSync("data/project.json", JSON.stringify(p, null, 2) + "\n");
console.log(`Wrote data/project.json: ${p.clauses.length} clauses, ${p.requests.length} requests.`);
