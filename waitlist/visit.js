// Counts one visit to Colophon's website: the number goes up by one for the day, under how the visitor came (cameBy.js).
// Nothing is kept on the visitor's device and nothing about them is sent, so there is no cookie to ask about. The way
// they came travels with them only in the address of the sign-up page (`?by=google`), so a new shop can be counted under
// it too, and a campaign's own name with it (`?go=potters`). A browser that asks not to be tracked isn't counted.
import { CAME_BY, GO_NAME, cameBy } from "./cameBy.js";

/** The way this visitor came, kept for this page only: from the address when an earlier page passed it on. */
export function wayIn({ location, referrer }) {
  const passed = new URLSearchParams(location.search).get("by");
  return { by: CAME_BY.includes(passed) ? passed : null, fresh: cameBy({ referrer, host: location.hostname, search: location.search }) };
}

/** The campaign whose link opened Colophon, or "". */
export const campaignIn = (search) => { const go = new URLSearchParams(search).get("go") ?? ""; return GO_NAME.test(go) ? go : ""; };

export function countVisit({ location = globalThis.location, document = globalThis.document, navigator = globalThis.navigator } = {}) {
  const { by, fresh } = wayIn({ location, referrer: document.referrer });
  const way = by ?? fresh;
  const go = campaignIn(location.search);
  if (!by && fresh && !navigator.webdriver && navigator.doNotTrack !== "1" && navigator.globalPrivacyControl !== true) {
    try { navigator.sendBeacon?.("/api/visit", new Blob([JSON.stringify({ by: fresh })], { type: "application/json" })); } catch { /* a count, no more */ }
  }
  if (!way || way === "typed") return way;
  // On to the next page of ours with the visitor.
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || link.origin !== location.origin || link.pathname === location.pathname) return;
    const to = new URL(link.href);
    if (to.searchParams.has("by") || to.searchParams.has("from")) return;
    to.searchParams.set("by", way);
    if (go) to.searchParams.set("go", go);
    link.href = to.href;
  }, { capture: true });
  return way;
}
