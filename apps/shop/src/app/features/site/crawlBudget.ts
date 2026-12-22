const SCANNER_NOISE = /(\.php|\.env|wp-admin|wp-login|xmlrpc|\.git\/|cgi-bin)/i;

export type MissingPage = { path: string; hits: number; topReferrer: string };

/** The addresses shoppers asked for that don't exist, most asked first, with where most of them came from. */
export function rankTop404Paths(logs: Array<{ path?: string; count?: number; referrer?: string }>, { max = 20 }: { max?: number } = {}): MissingPage[] {
  const counts = new Map<string, { hits: number; from: Map<string, number> }>();
  for (const row of logs || []) {
    const raw = String(row?.path || "").split("?")[0].trim().toLowerCase();
    if (!raw || raw === "/" || SCANNER_NOISE.test(raw)) continue;
    const path = `/${raw.replace(/^\/+|\/+$/g, "")}`;
    const hits = Math.max(1, Math.floor(Number(row?.count) || 1));
    const entry = counts.get(path) || { hits: 0, from: new Map<string, number>() };
    entry.hits += hits;
    const referrer = String(row?.referrer || "").trim();
    if (referrer) entry.from.set(referrer, (entry.from.get(referrer) || 0) + hits);
    counts.set(path, entry);
  }
  return [...counts.entries()]
    .map(([path, { hits, from }]) => ({ path, hits, topReferrer: [...from.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "" }))
    .sort((a, b) => b.hits - a.hits || a.path.localeCompare(b.path))
    .slice(0, max);
}
