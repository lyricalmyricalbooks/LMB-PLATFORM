// Money › Disputes (control-room/disputes.js): every payment a shopper's bank took back, in all shops. What is open and how
// much is held, the ones a shop still has to answer with the day it has to, the shops that get too many, and what was
// decided. The answer itself is the shop's: here you can nudge its owner. Pure DOM through the `el` the page passes in.
import { blank, board, picks, rows } from "./rows.js";
import { figureTile } from "./tiles.js";

/** The bank's reason, in the shopper's words. */
export const REASONS = Object.freeze({
  fraudulent: "They say they didn’t buy it", product_not_received: "They say it never came", product_unacceptable: "They say it isn’t what they paid for",
  duplicate: "They say they paid twice", subscription_canceled: "They say they had cancelled", credit_not_processed: "They say a refund never came",
  unrecognized: "They don’t recognize it", incorrect_account_details: "The account details were wrong", insufficient_funds: "There wasn’t enough money", general: "No reason given",
});
export const reasonWords = (reason) => REASONS[reason] ?? REASONS.general;
const DAY = 86_400_000;
const midnight = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

/** How long a shop has: ["bad", "2 days left"]. */
export function timeLeft(dueAt, now = Date.now()) {
  if (!dueAt) return ["warn", "Has to answer"];
  if (Date.parse(dueAt) <= now) return ["bad", "Too late to answer"];
  const days = Math.round((midnight(Date.parse(dueAt)) - midnight(now)) / DAY);
  return [days <= 3 ? "bad" : "warn", days === 0 ? "Answer today" : days === 1 ? "1 day left" : `${days} days left`];
}
const STATE = { waiting: ["none", "The bank is deciding"], won: ["good", "The shop kept it"], lost: ["none", "The shopper kept it"] };

export function createDisputesPage({ el, api, host, money, day, unread, waiting, openShop, writeTo }) {
  let shown = "open";
  const nudge = (row) => (_owner, me) => ({
    subject: "A shopper’s bank is waiting for your side",
    body: `Hi${_owner ? ` ${_owner}` : ""},\n\nA shopper asked their bank for ${money(row.cents, row.currency)} back. ${reasonWords(row.reason)}.\n\nYou can tell the bank your side${row.dueAt ? ` until ${day(row.dueAt)}` : ""}. Open the order in your admin and press Answer the bank. A photo of the parcel or its tracking number helps most. If you don’t answer, the shopper keeps the money.\n\nIf you’re stuck, answer here and I’ll help.\n\n${me}`,
  });
  const press = (words, onPress) => { const b = el("button", { type: "button", className: "rp-btn rp-btn-secondary cr-row-btn", textContent: words }); b.addEventListener("click", onPress); return b; };
  const rowOf = (row) => {
    const [level, words] = row.state === "answer" ? timeLeft(row.dueAt) : STATE[row.state];
    return {
      shop: { name: row.name, website: row.website }, title: row.name, open: () => openShop(row.shopId, "money"),
      sub: `${reasonWords(row.reason)}.${row.practice ? " A test shop’s own." : row.asking && !row.closedAt ? " The bank is only asking, no money is held." : ""}`,
      level, words: row.closedAt ? `${words}, ${day(row.closedAt)}` : words, end: money(row.cents, row.currency),
      action: row.state === "answer" && !row.practice ? press("Remind them", () => writeTo({ shopId: row.shopId, name: row.name }, nudge(row))) : null,
    };
  };

  function draw(view) {
    const open = view.items.filter((row) => !row.closedAt);
    const closed = view.items.filter((row) => row.closedAt);
    if (!view.items.length) return host.replaceChildren(blank({ el }, { art: "bill", tint: "mint", title: "No bank has asked for money back", words: "When a shopper asks their bank for a refund, it shows here with the day the shop has to answer by." }));
    const list = el("div", {});
    const fill = () => {
      const some = shown === "open" ? open : closed;
      list.replaceChildren(some.length ? rows({ el }, some.map(rowOf), { label: shown === "open" ? "Open disputes" : "Decided disputes", shown: 12 }) : el("p", { className: "cr-board-lead", textContent: shown === "open" ? "Nothing is open." : "Nothing was decided yet." }));
    };
    if (!open.length) shown = "closed";
    fill();
    const held = Object.entries(view.heldCents);
    const decided = view.year.won + view.year.lost;
    host.replaceChildren(el("div", { className: "cr-desk" },
      el("div", { className: "cr-three" },
        figureTile({ el }, { title: "Open now", figure: String(view.open), tint: view.soon ? "apricot" : "mint", lead: view.soon ? `${view.soon === 1 ? "One has" : `${view.soon} have`} to be answered within 3 days.` : view.open ? "All have time left." : "Nothing to answer." }),
        figureTile({ el }, { title: "Held by banks", figure: held.length ? held.map(([code, cents]) => money(cents, code)).join(" and ") : money(0, "CAD"), lead: "The shops get it back if the bank agrees with them." }),
        figureTile({ el }, { title: "Kept by the shop", figure: decided ? `${view.year.won} of ${decided}` : "None yet", lead: "Decided in the last year." })),
      board({ el }, { title: "Disputes", aside: picks({ el }, [{ id: "open", words: "Open", n: open.length }, { id: "closed", words: "Decided", n: closed.length }], shown, (id) => { shown = id; fill(); }) }, list),
      ...(view.shops.length ? [board({ el }, { title: "By shop, last 90 days", lead: view.shops.some((shop) => shop.often) ? "A shop with many can lose the right to take cards. Ask how it ships and what its photos show." : "No shop has too many." },
        rows({ el }, view.shops.map((shop) => ({
          shop, title: shop.name, open: () => openShop(shop.shopId), sub: shop.orders ? `${shop.count} in about ${shop.orders} ${shop.orders === 1 ? "order" : "orders"}` : `${shop.count} so far`,
          level: shop.often ? "bad" : "good", words: shop.often ? "Too many" : "Fine",
          action: shop.often ? press("Write to them", () => writeTo({ shopId: shop.shopId, name: shop.name }, (owner, me) => ({ subject: "Shoppers’ banks and your shop", body: `Hi${owner ? ` ${owner}` : ""},\n\n${shop.count} shoppers asked their bank for their money back in the last three months. That is more than most shops see, and card companies can stop a shop from taking cards when it goes on.\n\nHow do you send your orders, and how long do they take? I’d like to help you bring it down.\n\n${me}` }))) : null,
        })), { label: "By shop", shown: 8 }))] : [])));
  }

  async function open() {
    if (!host.children.length) host.replaceChildren(waiting());
    try { draw(await api("GET", "/control/disputes")); } catch (failure) { unread(host, "Disputes couldn’t be read", failure, open); }
  }
  return { open };
}
