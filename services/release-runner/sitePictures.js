// The picture of each shop's website the control room shows (24 December 2026): taken while the shop's pages are drawn
// (apps/shop/scripts/homePicture.mjs), so it is retaken every time the shop changes its website, at no cost of its own.
//
// Kept in the platform's own registry, under the shop: the newest is always the website as it is now, and an older one
// stays when the design really changed, up to KEPT of them, for "The website over time" on the shop's page. The shop's row
// says which there are: `sitePictures: { id, at, sign, website, past: [{ id, at, website }] }`, newest first.
//
//   keepSitePictures({ registry, row, pictures, at }) -> { kept: id, replaced: id | null }, or null with nothing to keep
//   forgetSitePictures({ registry, row })             removes them all, for a shop deleted for good
//
// Safe to run twice. It never stops a shop's pages from going out: every failure is a line in the run's log.

export const KEPT = 12;
/** How different two fingerprints are before the website counts as changed: a mean step in lightness, of 255. */
export const CHANGED_BY = 9;
// A Firestore document holds at most 1 MiB.
const LARGEST = 900_000;
const PICTURE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const SIGN = /^(?:[0-9a-f]{2}){160}$/;

/** The mean difference between two fingerprints, or Infinity when either isn't one. */
export function differs(a, b) {
  if (!SIGN.test(String(a ?? "")) || !SIGN.test(String(b ?? ""))) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i += 2) sum += Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16));
  return sum / (a.length / 2);
}

const usable = (p) => Boolean(p && SIGN.test(String(p.sign ?? "")) && [p.home, p.phone, p.small].every((src) => PICTURE.test(String(src ?? ""))) && p.home.length + p.phone.length < LARGEST && p.small.length < LARGEST);

export async function keepSitePictures({ registry, row, pictures, at = new Date().toISOString(), print = () => {} }) {
  if (!usable(pictures) || typeof registry.savePicture !== "function") return null;
  try {
    const before = (await registry.getShop(row.shopId))?.sitePictures ?? null;
    const id = at.replace(/[^0-9]/g, "").slice(0, 14);
    await registry.savePicture(row.shopId, id, { at, home: pictures.home, phone: pictures.phone });
    await registry.savePicture(row.shopId, `${id}-small`, { at, src: pictures.small });
    // Nearly the same as the last one: that one makes way, so the past holds designs and not every new product.
    const same = before?.id && before.id !== id && differs(before.sign, pictures.sign) < CHANGED_BY;
    const all = [...(before?.id && before.id !== id && !same ? [{ id: before.id, at: before.at, website: before.website ?? null }] : []), ...(before?.past ?? [])];
    const past = all.slice(0, KEPT - 1);
    // The row first: it never names a picture that is already gone.
    await registry.updateShop(row.shopId, { sitePictures: { id, at, sign: pictures.sign, website: row.website ?? null, past } });
    for (const old of [...(same ? [before.id] : []), ...all.slice(KEPT - 1).map((p) => p.id)]) await remove(registry, row.shopId, old);
    return { kept: id, replaced: same ? before.id : null };
  } catch (error) {
    print(`${row.shopId}: its website's picture wasn't kept (${error instanceof Error ? error.message : String(error)}); its pages are out all the same.`);
    return null;
  }
}

async function remove(registry, shopId, id) {
  await registry.removePicture(shopId, id);
  await registry.removePicture(shopId, `${id}-small`);
}

export async function forgetSitePictures({ registry, row }) {
  const kept = row?.sitePictures;
  if (!kept?.id || typeof registry.removePicture !== "function") return;
  for (const { id } of [kept, ...(kept.past ?? [])]) await remove(registry, row.shopId, id);
  await registry.updateShop(row.shopId, { sitePictures: null });
}
