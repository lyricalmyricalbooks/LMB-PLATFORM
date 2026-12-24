// Shops past their date, on Shops, Closed: one tile, only when there is something in it. Each row says what the shop
// still holds and has one button, Delete for good. Pure DOM through the `el` and `button` the page passes in.

import { board } from "./rows.js";
import { cardActions, cardHead, chips } from "./tiles.js";

const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString("en-CA")} ${n === 1 ? one : many}`;

/** "2.4 MB" for a number of bytes. */
export function sizeWords(bytes) {
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${(bytes / 1e9).toFixed(2)} GB`;
}

/** What the shop still holds, a few words each. */
export function holdsList(holds) {
  return [
    plural(holds.records, "record"),
    holds.files === null ? null : holds.files ? `${plural(holds.files, "file")} (${sizeWords(holds.bytes)})` : "no files",
    holds.backups ? `${plural(holds.backups, "backup file")}, kept 30 more days` : null,
    holds.addresses.length ? holds.addresses.join(", ") : null,
  ].filter(Boolean);
}

/** The question before deleting: what goes, and that it can't come back. */
export const deleteQuestion = (name) => `Delete ${name} for good? Its website, products, orders, pictures and sign-ins are removed and can't be brought back. Its backups go 30 days later, and its invoices are kept.`;

/**
 * Fills `target` with the tile (or empties it when nothing is due) and gives back the ids of the shops in it. `api(method, path, body)`, `ask(words)` -> yes,
 * `say(words)` for the page's status line, `when(iso)` for a date, `done()` after a shop is deleted.
 */
export async function showClosedShops({ target, el, button, api, ask, say, when, websiteOf = () => null, done = () => {} }) {
  let answer;
  try {
    answer = await api("GET", "/control/closed-shops");
  } catch (failure) {
    target.hidden = false;
    target.replaceChildren(el("p", { className: "rp-hint", textContent: `Couldn't check for shops to delete: ${failure.message}` }));
    return [];
  }
  target.hidden = !answer.shops.length;
  if (!answer.shops.length) { target.replaceChildren(); return []; }

  const rows = answer.shops.map((shop) => {
    const holds = el("div", {}, el("p", { className: "cr-board-lead", textContent: answer.available ? "Counting what it holds…" : "Deleting isn’t switched on here." }));
    const remove = button("Delete for good", "danger", { disabled: true });
    const row = board({ el }, { tint: "apricot" },
      cardHead({ el }, { name: shop.pressName, website: websiteOf(shop.shopId), off: true, sub: `Closed ${when(shop.closedAt)}. Ready to delete since ${when(shop.deleteAfter)}.` }),
      holds,
      shop.problem ? el("p", { className: "cr-board-lead", textContent: `The last try didn’t finish: ${shop.problem}` }) : null,
      cardActions({ el }, remove));
    if (answer.available) {
      api("POST", "/control/closed-shops/holds", { shopId: shop.shopId }).then(
        (found) => { holds.replaceChildren(chips({ el }, holdsList(found.holds))); remove.disabled = false; },
        (failure) => { holds.replaceChildren(el("p", { className: "cr-board-lead", textContent: failure.message })); },
      );
    }
    remove.addEventListener("click", async () => {
      if (!(await ask(deleteQuestion(shop.pressName)))) return;
      remove.disabled = true;
      remove.textContent = "Deleting…";
      try {
        await api("POST", "/control/closed-shops/delete", { shopId: shop.shopId });
        say(`${shop.pressName} is deleted. Its owner was emailed.`);
        done();
      } catch (failure) {
        say(failure.message);
        remove.disabled = false;
        remove.textContent = "Delete for good";
      }
    });
    return row;
  });

  target.replaceChildren(el("div", { className: "cr-boards-stack" },
    el("div", { className: "cr-cards" }, ...rows),
    el("p", { className: "cr-foot-note", textContent: "Closed for 90 days, with both warning emails sent. Nothing is deleted until you press the button." })));
  return answer.shops.map((shop) => shop.shopId);
}
