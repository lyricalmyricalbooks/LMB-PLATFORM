// Colophon's own news by email, one choice a shop. The terms say news goes only to those who ask for it (terms/terms.js,
// "How we write to you"), so nobody is on the list until their owner says yes: on the account page, or with "Get the
// news again" from an email they had before. The yes is kept with who gave it, when and where, on the shop's row:
//   newsAskedAt, newsAskedBy, newsAskedHow ("account" | "email"), newsStoppedAt
// A yes belongs to the owner who gave it: a new owner is asked for their own.
const same = (a, b) => Boolean(a) && String(a).trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

/** "yes", "stopped", or "no" (never asked for it). */
export function newsChoice(row) {
  if (row?.newsStoppedAt) return "stopped";
  return row?.newsAskedAt && same(row.newsAskedBy, row.ownerEmail) ? "yes" : "no";
}

/** Keeps the choice and writes it in the shop's own record. A repeat changes nothing. */
export async function setNews({ registry, auditLog = null, shopId, on, how, at, more = {} }) {
  const row = await registry.getShop(shopId);
  if (!row) return null;
  const was = newsChoice(row);
  if (was === (on ? "yes" : "stopped")) return { on, changed: false };
  await registry.updateShop(shopId, on ? { newsAskedAt: at, newsAskedBy: row.ownerEmail ?? null, newsAskedHow: how, newsStoppedAt: null } : { newsStoppedAt: at });
  const what = on ? "news-asked" : "news-stopped";
  const entry = { id: `news-${at}-${what}`, source: "owner", at, what, how, ...more };
  await registry.recordEvent(shopId, entry);
  if (auditLog && (await Promise.resolve().then(() => auditLog.ready(shopId)).catch(() => false))) await auditLog.write(shopId, entry.id, entry);
  return { on, changed: true };
}
