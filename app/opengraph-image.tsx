// Link preview image (resume, LinkedIn, chat apps). Rendered once at build time.
import { ImageResponse } from "next/og";
import project from "../data/project.json";
import analysis from "../data/analysis.json";
import { rows, summary } from "../lib/metrics";
import type { Analysis, Project } from "../lib/types";

export const alt = "Scope Guard: scope creep watch for Notion projects";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const p = project as Project;
  const all = rows(p, analysis as Analysis);
  const s = summary(p, all);
  const list = all.filter((r) => r.status !== "Declined").slice(2, 8);
  const color = { in: ["#d3ecd9", "#23783a", "In scope"], unclear: ["#f7e3b8", "#94640c", "Unclear"], out: ["#f6d2c9", "#b0372a", "Out of scope"] } as const;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#f6f5f2", color: "#1b1a17", padding: 64, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 600 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 700 }}>
            <div style={{ width: 52, height: 52, borderRadius: 12, background: "#1b1a17", display: "flex", alignItems: "center", justifyContent: "center", color: "#d4513b", fontSize: 34, fontWeight: 800 }}>!</div>
            Scope Guard
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 70, fontWeight: 800, lineHeight: 1.03, letterSpacing: -3, display: "flex", flexWrap: "wrap" }}>
              <span style={{ color: "#c0392b", marginRight: 18 }}>{`${Math.round(s.outHours)}h`}</span>
              <span>of work the price does not cover.</span>
            </div>
            <div style={{ fontSize: 27, color: "#69655d", marginTop: 20 }}>Every Notion request checked against the SOW, with change requests drafted.</div>
          </div>
          <div style={{ fontSize: 22, color: "#69655d", display: "flex" }}>{`${s.count.total} requests · ${s.count.out} out of scope · demo data`}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 14, marginLeft: 48, flex: 1 }}>
          {list.map((r) => {
            const [bg, ink, label] = color[r.a.verdict];
            return (
              <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 6, background: "#ffffff", border: "1px solid #e6e3dc", borderRadius: 12, padding: "12px 16px" }}>
                <div style={{ fontSize: 21, fontWeight: 600, display: "flex" }}>{r.title}</div>
                <div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 17 }}>
                  <div style={{ background: bg, color: ink, borderRadius: 999, padding: "2px 12px", fontWeight: 700, display: "flex" }}>{label}</div>
                  <div style={{ color: "#69655d", display: "flex" }}>{r.a.clauseIds[0] ? `§${r.a.clauseIds[0]}` : "no clause"}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    ),
    size,
  );
}
