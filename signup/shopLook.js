// "See your own shop before you sign up" (item 30 of the 38 improvements, 22 December 2026). A visitor types the address
// of the shop they have; the page (see-your-shop/) shows their own name, photos and prices in a Colophon website. Two
// public calls, so the page can say what it has found while the rest is still being read:
//
//   POST /api/shop-look/name      { address }  the shop's own name, from its front page: { host, name, about }
//   POST /api/shop-look/products  { address }  its products as any shopper sees them: { host, count, more, products }
//
// Only what the old shop publishes for everyone is read, with the same careful fetch the bring-over uses
// (services/moving/safeFetch.js), and nothing is kept here: the visitor's own browser holds the answer. Fair use is held
// per network (limits.js `shopLook`).
import { getPublicPage } from "../services/moving/safeFetch.js";
import { NOT_AN_ADDRESS, UNREACHABLE, readOldProducts, shopOrigin } from "../services/moving/oldShop.js";
import { cut, meta, nameFromPage } from "../services/moving/oldDetails.js";
export { nameFromHost, nameFromPage } from "../services/moving/oldDetails.js";
import { SignupError } from "./signup.js";

/** Products counted at most; a bigger shop reads "300+". */
export const MAX_COUNTED = 300;
/** Products the preview is handed: a full home page and shop page. */
export const MAX_SHOWN = 48;
/** The page's own request gives up at a minute, so the answer comes back before it. */
export const LOOK_MS = 45_000;

/** One product as the preview shows it, or null when there's nothing to show. */
function shownProduct(p) {
  const title = cut(p.title, 120);
  if (!title) return null;
  const priced = p.versions.filter((v) => v.price !== "");
  const open = priced.filter((v) => v.stock !== "0");
  const cheapest = [...(open.length ? open : priced)].sort((a, b) => Number(a.price) - Number(b.price))[0];
  return {
    title, price: cheapest ? Number(cheapest.price) : null, was: cheapest?.was ? Number(cheapest.was) : null,
    photos: p.photos.slice(0, 4), type: cut(p.type, 40), text: cut(p.html, 400),
    soldOut: p.versions.length > 0 && p.versions.every((v) => v.stock === "0"),
  };
}

export function createShopLook({ readProducts = readOldProducts, readPage = getPublicPage, lookMs = LOOK_MS } = {}) {
  const hostOf = (body) => {
    const origin = shopOrigin(body?.address);
    if (!origin) throw new SignupError(400, NOT_AN_ADDRESS, { address: NOT_AN_ADDRESS });
    return { origin, host: new URL(origin).hostname };
  };
  return {
    async name(body = {}) {
      const { origin, host } = hostOf(body);
      let html = "";
      try { html = (await readPage(`${origin}/`)) ?? ""; } catch { /* the address still gives a name */ }
      return { host, name: nameFromPage(html, host), about: cut(meta(html, "description") || meta(html, "og:description"), 160) };
    },
    async products(body = {}) {
      const { host } = hostOf(body);
      let timer;
      const late = new Promise((resolve) => { timer = setTimeout(() => resolve({ ok: false, message: UNREACHABLE }), lookMs); });
      const read = await Promise.race([readProducts(String(body.address), { max: MAX_COUNTED }), late]).finally(() => clearTimeout(timer));
      if (!read.ok) throw new SignupError(422, read.message);
      const all = read.items.map(shownProduct).filter(Boolean);
      // Things on sale now with a photo come first, each in the old shop's own order.
      const rank = (p) => (p.photos.length ? 0 : 2) + (p.soldOut ? 1 : 0);
      const products = all.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).slice(0, MAX_SHOWN).map(({ p }) => p);
      return { host, count: all.length, more: read.items.length >= MAX_COUNTED, products };
    },
  };
}

export const shopLookPublicRoutes = (look) => ({
  "POST /api/shop-look/name": (request) => look.name(request.body ?? {}),
  "POST /api/shop-look/products": (request) => look.products(request.body ?? {}),
});
