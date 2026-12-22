// Shops past their date, on Shops, Closed: one tile, only when there is something in it. Each row says what the shop
// still holds and has one button, Delete for good. Pure DOM through the `el` and `button` the page passes in.

const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString("en-CA")} ${n === 1 ? one : many}`;

/** "2.4 MB" for a number of bytes. */
export function sizeWords(bytes) {
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${(bytes / 1e9).toFixed(2)} GB`;
}

/** What the shop still holds, in one line. */
export function holdsWords(holds) {
  return [
    plural(holds.records, "record"),
    holds.files === null ? null : holds.files ? `${plural(holds.files, "file")} (${sizeWords(holds.bytes)})` : "no files",
    holds.backups ? `${plural(holds.backups, "backup file")}, kept 30 more days` : null,
    holds.addresses.length ? holds.addresses.join(", ") : null,
  ].filter(Boolean).join(" · ");
}

/** The question before deleting: what goes, and that it can't come back. */
export const deleteQuestion = (name) => `Delete ${name} for good? Its website, products, orders, pictures and sign-ins are removed and can't be brought back. Its backups go 30 days later, and its invoices are kept.`;

/**
 * Fills `target` with the tile (or empties it when nothing is due) and gives back the ids of the shops in it. `api(method, path, body)`, `ask(words)` -> yes,
 * `say(words)` for the page's status line, `when(iso)` for a date, `done()` after a shop is deleted.
 */
export async function showClosedShops({ target, el, button, api, ask, say, when, done = () => {} }) {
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
    const holds = el("p", { className: "cr-closed-holds", textContent: answer.available ? "Counting what it holds…" : "Deleting isn't switched on here." });
    const remove = button("Delete for good", "danger", { disabled: true });
    const row = el("li", { className: "cr-closed-row" },
      el("div", { className: "cr-closed-words" },
        el("p", { className: "cr-closed-name" }, el("b", { textContent: shop.pressName }),
          el("span", { textContent: ` closed ${when(shop.closedAt)}, due since ${when(shop.deleteAfter)}` })),
        holds,
        shop.problem ? el("p", { className: "cr-closed-problem", textContent: `Last try didn't finish: ${shop.problem}` }) : null),
      remove);
    if (answer.available) {
      api("POST", "/control/closed-shops/holds", { shopId: shop.shopId }).then(
        (found) => { holds.textContent = holdsWords(found.holds); remove.disabled = false; },
        (failure) => { holds.textContent = failure.message; },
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

  target.replaceChildren(el("div", { className: "rp-card cr-closed-card" },
    el("h2", { className: "cr-card-title", textContent: answer.shops.length === 1 ? "1 shop is ready to delete" : `${answer.shops.length} shops are ready to delete` }),
    el("p", { className: "rp-hint", textContent: "Closed for 90 days, with both warning emails sent. Nothing is deleted until you press the button." }),
    el("ul", { className: "cr-closed-list" }, ...rows)));
  return answer.shops.map((shop) => shop.shopId);
}
