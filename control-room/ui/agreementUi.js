// The shop record's proof (legal protection plan part 4): who agreed to Colophon's terms, to which words, when and from
// where, and what the shop's policies, sales tax and prices said and when they changed. Pure DOM, no innerHTML.

const HOW = { signup: "at sign-up", admin: "in the shop's admin", notice: "by notice (told 30 days ahead, stayed on)" };
const POLICY = { shipping: "Shipping policy", returns: "Returns policy", privacy: "Privacy policy", terms: "Terms of sale", contact: "Contact" };

/** One line for the record's facts: where the shop stands on the terms in force now. */
export function termsFact(agreement) {
  if (!agreement) return "";
  if (!agreement.agreed) return agreement.earlier ? `agreed to older words (${agreement.earlier}), not to ${agreement.current} yet` : `not agreed to ${agreement.current} yet`;
  return `agreed to ${agreement.current}${agreement.promised ? " · opening promise given" : " · opening promise not given yet"}`;
}

const short = (words, n = 90) => {
  const text = String(words ?? "").replace(/\s+/g, " ").trim();
  return text.length > n ? `${text.slice(0, n - 1)}…` : text || "(empty)";
};
const taxWords = (tax) => (!tax ? "" : tax.collect === false ? "collection off" : `${tax.rates?.length ?? 0} rate${tax.rates?.length === 1 ? "" : "s"}`);
const priceWords = (v) => (v == null ? "none" : String(v));

/** One change in plain words. */
export function changeWords(change) {
  if (change.kind === "policy") return `${POLICY[change.key] ?? `Policy “${change.key}”`} changed: “${short(change.before, 50)}” → “${short(change.after, 50)}”`;
  if (change.kind === "tax") return `Sales tax changed: ${taxWords(change.before)} → ${taxWords(change.after)}`;
  if (change.kind === "price") {
    const what = change.key === "salePrice" ? "Sale price" : change.key.startsWith("variant:") ? `Price of ${change.label ?? "a choice"}` : "Price";
    return `${what} of ${change.about?.title || "a product"}: ${priceWords(change.before)} → ${priceWords(change.after)}`;
  }
  return String(change.kind ?? "Change");
}

/** The two sections for the shop record. `when` formats a time; `history` makes the record's list. */
export function renderProof({ el, history, when, agreement, changes, bannedScan = null, onClear = null }) {
  const parts = [];
  // The weekly look for things that can't be sold (part 5): each flagged product with a Fine button.
  const flags = bannedScan?.flags ?? [];
  if (flags.length) {
    parts.push(el("h3", { className: "cr-section", textContent: `Products to look at (${flags.length})` }));
    parts.push(el("p", { className: "rp-hint", textContent: "Their words are on the can’t-be-sold list. Nothing was hidden: say it’s fine, or write to the owner." }));
    for (const f of flags) {
      const words = (f.found ?? []).map((g) => `${g.group}: ${g.words.join(", ")}`).join("; ");
      parts.push(el("div", { className: "cr-flag" },
        el("span", {}, el("b", { textContent: f.title }), el("small", { textContent: words })),
        ...(onClear ? [el("button", { type: "button", className: "rp-btn rp-btn-secondary rp-btn-sm", textContent: "It's fine", onclick: (event) => onClear(f.key, event.currentTarget) })] : [])));
    }
  }
  parts.push(el("h3", { className: "cr-section", textContent: "Terms agreements" }));
  const entries = agreement?.entries ?? [];
  parts.push(entries.length
    ? history(entries.map((e) => `${when(e.at)} · ${e.version ?? "?"} ${HOW[e.how] ?? e.how}${e.by ? ` by ${e.by}` : ""}${e.from ? ` from ${e.from}` : ""}`))
    : el("p", { className: "rp-hint", textContent: "No agreement on record yet." }));
  if (agreement?.promise?.at) parts.push(el("p", { className: "rp-hint", textContent: `Opening promise (may sell what they list; own tax, refunds and shipping): ${when(agreement.promise.at)}${agreement.promise.by ? ` by ${agreement.promise.by}` : ""}.` }));
  parts.push(el("h3", { className: "cr-section", textContent: "Policy, tax and price changes" }));
  parts.push(changes == null
    ? el("p", { className: "rp-hint", textContent: "Shown once the shop is live." })
    : changes.length
      ? history(changes.map((c) => `${when(c.at)} · ${changeWords(c)}`))
      : el("p", { className: "rp-hint", textContent: "No changes since the record began." }));
  return parts;
}
