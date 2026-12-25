// The Websites page follows the control room's switches: a website that isn't shown to shops has no sample shop to open
// (apps/shop/src/demoShop/libraryPage.ts sends its address back here), so its card is taken off the page. The page is
// built with every website in it, so nothing is lost when the answer can't be read.

/** The ids of `ids` that shops can't pick now. No saved choice, or one that shows none of them, takes nothing away. */
export function notOffered(ids, choice) {
  if (!Array.isArray(choice?.known)) return [];
  const hidden = Array.isArray(choice.hidden) ? choice.hidden : [];
  const away = ids.filter((id) => !choice.known.includes(id) || hidden.includes(id));
  return away.length === ids.length ? [] : away;
}

export async function followSwitches(root, fetcher = fetch) {
  const cards = [...root.querySelectorAll("[data-website]")];
  try {
    const answer = await fetcher("/api/starters/offered");
    if (!answer.ok) return;
    const away = notOffered(cards.map((card) => card.dataset.website), (await answer.json()).choice);
    for (const card of cards) card.hidden = away.includes(card.dataset.website);
  } catch { /* every website stays on the page */ }
}

if (typeof document !== "undefined") followSwitches(document);
