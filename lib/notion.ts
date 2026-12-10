// Minimal Notion REST client for the seed, import and sync scripts.
// Uses API version 2022-06-28 (classic databases), which every internal
// integration token supports. Docs: https://developers.notion.com/reference

const API = "https://api.notion.com/v1";
const VERSION = "2022-06-28";

export function token() {
  const t = process.env.NOTION_TOKEN;
  if (!t) throw new Error("Set NOTION_TOKEN in .env.local (an internal integration secret, starts with ntn_ or secret_).");
  return t;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Calls the Notion API, pacing requests under the 3-per-second limit and retrying on 429. */
export async function notion<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    await sleep(350);
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token()}`, "Notion-Version": VERSION, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429 && attempt < 5) {
      await sleep(Number(res.headers.get("retry-after") ?? 1) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`Notion ${method} ${path}: ${res.status} ${await res.text()}`);
    return res.json() as Promise<T>;
  }
}

/** All rows of a database, following pagination. */
export async function queryAll(databaseId: string) {
  const out: any[] = [];
  let cursor: string | undefined;
  do {
    const page = await notion("POST", `/databases/${databaseId}/query`, { page_size: 100, start_cursor: cursor });
    out.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return out;
}

// ----- property helpers -----

const chunks = (s: string) => (s.match(/[\s\S]{1,1900}/g) ?? [""]).map((c) => ({ text: { content: c } }));
export const title = (s: string) => ({ title: [{ text: { content: s } }] });
export const text = (s: string) => ({ rich_text: s ? chunks(s) : [] });
export const select = (s: string | undefined) => ({ select: s ? { name: s } : null });
export const num = (n: number | undefined) => ({ number: n ?? null });
export const date = (iso: string) => ({ date: { start: iso } });

const plain = (rt: any[] | undefined) => (rt ?? []).map((t) => t.plain_text).join("");
export const read = {
  title: (p: any) => plain(p?.title),
  text: (p: any) => plain(p?.rich_text),
  select: (p: any) => p?.select?.name as string | undefined,
  num: (p: any) => (p?.number ?? undefined) as number | undefined,
  date: (p: any) => p?.date?.start as string | undefined,
  list: (p: any) => plain(p?.rich_text).split(",").map((s) => s.trim()).filter(Boolean),
};

export const STATE_FILE = ".notion-seed-state.json";
export interface SeedState {
  pageId: string;
  scopeDbId: string;
  requestsDbId: string;
}
