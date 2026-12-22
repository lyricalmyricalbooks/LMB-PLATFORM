// Today's Protection tile (legal protection plan part 7): four counts, each opening its list in the side panel. Pure
// DOM through the `el` the page passes in, no innerHTML. The lists come from GET /api/control/protection.

/** The four rows, in the order the tile shows them. */
export const PROTECTION_ROWS = Object.freeze([
  { key: "olderTerms", words: "On older terms", why: "Haven’t agreed to the newest words", empty: "Every open shop has agreed to the terms in force now." },
  { key: "sellerMissing", words: "Missing seller details", why: "Their website doesn’t say who sells", empty: "Every open shop's website says who sells." },
  { key: "products", words: "Products to look at", why: "Might not be allowed on Colophon", empty: "Nothing from the weekly can't-be-sold check is waiting." },
  { key: "problems", words: "Open problems", why: "Told to shops, or a card charged with no order", empty: "No open problems, and no card charged without its order." },
]);

/** The figure each row shows: shops for the first two, products for the third, problems for the last. */
export function protectionCount(data, key) {
  if (!data) return 0;
  if (key === "products") return data.productCount ?? 0;
  return (data[key] ?? []).length;
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One line under a list row, in plain words. */
export function protectionLine(key, item, when = (iso) => iso) {
  if (key === "olderTerms") return item.agreed ? `Agreed to ${item.agreed}, not the words in force now` : "Hasn't agreed to the terms yet";
  if (key === "sellerMissing") return `Website doesn't give its ${item.words}${item.at ? ` · checked ${when(item.at)}` : ""}`;
  if (key === "products") return `${plural(item.count, "product")}: ${item.titles.join(", ")}${item.count > item.titles.length ? "…" : ""}`;
  if (item.kind === "payment-check") return "Payment check failed · " + when(item.at) + " · Open the shop to retry.";
  if (item.kind === "incident") return `${item.severity ?? "minor"} · ${item.state ?? "investigating"} · opened ${when(item.at)}`;
  return `${plural(item.count, "card")} charged, order still unpaid · ${when(item.at)}`;
}

/** The tile: a short line, then the four rows as buttons; a row with nothing waiting is quiet. */
export function renderProtectionTile({ el, data, onOpen }) {
  const total = PROTECTION_ROWS.reduce((sum, r) => sum + protectionCount(data, r.key), 0);
  const rows = PROTECTION_ROWS.map((row) => {
    const n = protectionCount(data, row.key);
    const tone = !data ? null : n ? (row.key === "problems" ? "bad" : "warn") : "good";
    const button = el("button", { type: "button", className: "cr-protect-row", dataset: { protect: row.key } },
      el("span", { className: "cr-dot", ariaHidden: "true", dataset: tone ? { tone } : {} }),
      el("span", { textContent: row.words }),
      el("b", { textContent: data ? String(n) : "—" }));
    button.addEventListener("click", () => onOpen(row.key));
    return el("li", {}, button);
  });
  return [
    el("p", { className: "cr-protect-sum", textContent: !data ? "Reading…" : total ? "Each count opens its list." : "All clear." }),
    el("ul", { className: "cr-protect" }, ...rows),
  ];
}

/**
 * One list for the side panel. `openShop(shopId)` opens that shop's record; `openRunbook()` goes to the incidents.
 * Returns the body nodes for openDrawer.
 */
export function renderProtectionList({ el, data, key, when, openShop, openRunbook }) {
  const row = PROTECTION_ROWS.find((r) => r.key === key);
  const items = data?.[key] ?? [];
  if (!items.length) return [el("p", { className: "cr-needs-empty", textContent: row.empty })];
  return [el("ul", { className: "cr-protect-list" }, ...items.map((item) => {
    const incident = item.kind === "incident";
    const action = el("button", { type: "button", className: "rp-btn cr-outline", textContent: incident ? "Open the run book" : "Open shop" });
    action.addEventListener("click", () => (incident ? openRunbook() : openShop(item.shopId)));
    return el("li", {},
      el("div", { className: "cr-protect-text" },
        el("p", { className: "cr-need-title", textContent: incident ? item.title : item.pressName }),
        el("p", { className: "cr-need-why", textContent: protectionLine(key, item, when) })),
      action);
  }))];
}
