// Pure matching for the admin top-bar search (riso/shellParts GlobalSearch): orders, customers and the website's own pages.

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Orders matching a number (with or without "#", spaces ignored), an email or a customer name. Test orders skipped. */
export function matchOrders(orders: any[], term: string, limit = 5): any[] {
  const t = norm(term);
  if (!t) return [];
  const num = t.replace(/^#/, "").replace(/\s+/g, "");
  return (orders || []).filter((o) => o && o.isTest !== true && (
    (num.length >= 2 && [o.orderId, o.id].some((v) => norm(v).replace(/^#/, "").includes(num)))
    || (t.length >= 3 && [o.customer?.email, o.customer?.name].some((v) => norm(v).includes(t)))
  )).slice(0, limit);
}

/** Distinct customers (by lowercased email) whose email or name matches. */
export function matchCustomers(orders: any[], term: string, limit = 4): Array<{ email: string; name: string }> {
  const t = norm(term);
  if (t.length < 3) return [];
  const seen = new Map<string, { email: string; name: string }>();
  for (const o of orders || []) {
    if (!o || o.isTest === true) continue;
    const email = norm(o.customer?.email);
    if (!email || seen.has(email)) continue;
    const name = String(o.customer?.name || "");
    if (email.includes(t) || norm(name).includes(t)) seen.set(email, { email, name });
    if (seen.size >= limit) break;
  }
  return [...seen.values()];
}

export type SiteFind = { kind: "Page" | "Blog post" | "Collection"; id: string; label: string; page?: any; hidden?: boolean };

/** The shop's own pages, blog posts and collections by name, those that start with what was typed first. */
export function matchSite(pages: any[], collections: any[], term: string, limit = 5): SiteFind[] {
  const t = norm(term);
  if (t.length < 2) return [];
  const all: SiteFind[] = [
    ...(pages || []).filter((p) => p?.slug).map((p): SiteFind => ({ kind: p.kind === "post" ? "Blog post" : "Page", id: String(p.id), label: String(p.title || "").trim() || p.slug, page: p, hidden: !p.status || p.status === "draft" })),
    ...(collections || []).filter((c) => c?.id && c.name).map((c): SiteFind => ({ kind: "Collection", id: String(c.id), label: String(c.name), hidden: !!c.hidden })),
  ];
  const at = (f: SiteFind) => { const name = norm(f.label); return name === t ? 0 : name.startsWith(t) ? 1 : name.includes(` ${t}`) ? 2 : name.includes(t) ? 3 : -1; };
  // Kept in groups, so each heading ("Pages", "Blog posts") stands once.
  const kinds = ["Page", "Blog post", "Collection"];
  return all.map((f, i) => ({ f, i, n: at(f) })).filter((x) => x.n >= 0).sort((a, b) => a.n - b.n || a.i - b.i).slice(0, limit)
    .map((x) => x.f).sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
}
