// The real pictures of shops' websites, for the control room (24 December 2026). They are taken and kept by
// services/release-runner/sitePictures.js; this only hands them over, to platform admins.
//
//   POST /api/control/site-pictures  { have?: { [shopId]: id } }: the newest small picture of every shop, leaving out the
//                                    ones the page already has -> { pictures: [{ shopId, name, id, at, src }], now: { [shopId]: id } }
//   POST /api/control/site-past      { shopId, id? }: one shop's large picture (the newest, or the one asked for) and the
//                                    small ones of every design it has had -> { at, home, phone, past: [{ id, at, website, src }] }
import { ControlError, adminOf } from "./controlRoom.js";

export function createSitePictures({ admins, registry, now = () => new Date() }) {
  const small = async (shopId, id) => (await registry.readPicture(shopId, `${id}-small`))?.src ?? null;
  return {
    async newest(claims, { have } = {}) {
      adminOf(claims, admins, now().getTime());
      const rows = (await registry.listShops()).filter((row) => row.sitePictures?.id && row.status !== "deleted");
      const known = have && typeof have === "object" ? have : {};
      const pictures = await Promise.all(rows.filter((row) => known[row.shopId] !== row.sitePictures.id).map(async (row) => ({
        shopId: row.shopId, name: row.pressName ?? row.shopId, id: row.sitePictures.id, at: row.sitePictures.at, src: await small(row.shopId, row.sitePictures.id),
      })));
      return { pictures: pictures.filter((p) => p.src), now: Object.fromEntries(rows.map((row) => [row.shopId, row.sitePictures.id])) };
    },
    async past(claims, { shopId, id } = {}) {
      adminOf(claims, admins, now().getTime());
      const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop with that id.");
      const kept = row.sitePictures;
      if (!kept?.id) return { at: null, home: null, phone: null, past: [] };
      const all = [{ id: kept.id, at: kept.at, website: kept.website ?? null }, ...(kept.past ?? [])];
      const wanted = all.find((p) => p.id === (id ?? kept.id));
      if (!wanted) throw new ControlError(404, "That picture isn't kept any more.");
      const large = await registry.readPicture(shopId, wanted.id);
      return {
        id: wanted.id, at: wanted.at, home: large?.home ?? null, phone: large?.phone ?? null,
        past: (await Promise.all(all.map(async (p) => ({ ...p, src: await small(shopId, p.id) })))).filter((p) => p.src || p.website),
      };
    },
  };
}

export function sitePictureRoutes(pictures) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "POST /api/control/site-pictures": (claims, request) => pictures.newest(claims, body(request)),
    "POST /api/control/site-past": (claims, request) => pictures.past(claims, body(request)),
  };
}
