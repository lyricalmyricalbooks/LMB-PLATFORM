// The last few places sold at, kept on this device, so a market that comes round again is one tap (24 December 2026).
const KEY = "colophon-fair-names";
export function recentFairs(): string[] {
  try { const list = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, 5) : []; } catch { return []; }
}
export function rememberFair(name: string): void {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!clean) return;
  try { localStorage.setItem(KEY, JSON.stringify([clean, ...recentFairs().filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5))); } catch { /* this visit only */ }
}
