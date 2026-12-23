// The public status of the platform (plan 4.4), made from the health run's results on every registry row
// (services/health). It names no shop: only how many shops each part is working for. The page (index.html) shows it;
// publish.js saves it where the page can read it. Runs in Node and in the browser.

export const PARTS = Object.freeze([
  { id: "pages", name: "Shop and stockroom pages" },
  { id: "checkout", name: "Checkout" },
  { id: "errors", name: "Checkout stability" },
  { id: "webhook", name: "Payments" },
  { id: "backup", name: "Backups" },
]);

// Checks run every 15 minutes (17 November 2026, to cut shops' running costs); a summary older than this means the
// checks themselves have stopped (two runs missed).
export const STALE_MINUTES = 40;

/** "working" | "some" (some shops affected) | "most" (half or more affected) | "none" (no shop uses it yet). */
function partState(failing, total) {
  if (!total) return "none";
  if (!failing) return "working";
  return failing * 2 >= total ? "most" : "some";
}

/**
 * `statusSummary(rows, { now })` -> { updatedAt, overall, parts: [{ id, name, state, affected, total }] }.
 * `overall`: "working", "some" (a part has trouble for some shops) or "most" (a part has trouble for half or more).
 */
export function statusSummary(rows, { now = () => new Date(), platformChecks = null } = {}) {
  const live = rows.filter((row) => row?.status === "live" && row.health?.checks);
  const parts = PARTS.map(({ id, name }) => {
    const states = live.map((row) => row.health.checks[id]).filter(Boolean);
    const affected = states.filter((state) => !state.ok).length;
    return { id, name, state: partState(affected, states.length), affected, total: states.length };
  });
  if (platformChecks?.platformApi) {
    parts.push({ id: "platformApi", name: "Platform web door", state: platformChecks.platformApi.ok ? "working" : "most", affected: platformChecks.platformApi.ok ? 0 : 1, total: 1 });
  }
  if (platformChecks?.email) {
    parts.push({ id: "email", name: "Email sending", state: platformChecks.email.ok ? "working" : "most", affected: platformChecks.email.ok ? 0 : 1, total: 1 });
  }
  const rank = { none: 0, working: 0, some: 1, most: 2 };
  const worst = Math.max(0, ...parts.map((part) => rank[part.state]));
  const checkedAt = live.map((row) => row.health.checkedAt).filter(Boolean).sort()[0] ?? null;
  return { updatedAt: now().toISOString(), checkedAt, overall: ["working", "some", "most"][worst], parts };
}

const PART_NAMES_FR = Object.freeze({
  pages: "Pages de la boutique et de l'inventaire", checkout: "Caisse", errors: "Stabilité de la caisse", webhook: "Paiements",
  backup: "Sauvegardes", platformApi: "Accès à la plateforme", email: "Envoi des courriels",
});

/** What the page says for a summary, in plain words. `now` lets the page notice a summary that stopped updating. */
export function statusWords(summary, { now = () => new Date(), lang = "en" } = {}) {
  const fr = lang === "fr";
  if (!summary?.checkedAt) return { headline: fr ? "Les vérifications n'ont pas encore commencé." : "Status checks haven't started yet.", tone: "quiet", parts: [] };
  const minutes = (now().getTime() - Date.parse(summary.checkedAt)) / 60_000;
  const late = minutes > STALE_MINUTES;
  const headline = late
    ? (fr ? "Impossible de confirmer l'état actuel : les vérifications n'ont rien envoyé récemment." : "We can't confirm the current status: the checks haven't reported recently.")
    : (fr
      ? { working: "Tout fonctionne.", some: "Certaines boutiques ont des ennuis.", most: "Un problème touche plusieurs boutiques." }
      : { working: "Everything is working.", some: "Some shops are having trouble.", most: "We're having a problem across shops." })[summary.overall];
  const tone = late ? "quiet" : { working: "good", some: "warn", most: "bad" }[summary.overall];
  const parts = summary.parts.filter((part) => part.state !== "none").map((part) => ({
    id: part.id,
    name: (fr && PART_NAMES_FR[part.id]) || part.name,
    state: part.state,
    words: part.state === "working" ? (fr ? "Fonctionne" : "Working")
      : fr ? `Ennuis pour ${part.affected} boutique${part.affected === 1 ? "" : "s"} sur ${part.total}` : `Trouble for ${part.affected} of ${part.total} shops`,
  }));
  return { headline, tone, parts, checkedAt: summary.checkedAt };
}
