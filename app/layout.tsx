import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://scope-guard-demo.vercel.app"),
  title: "Scope Guard",
  description: "Catches scope creep in a Notion-run project: checks every request against the SOW, drafts change requests and shows what has piled up.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
