// What "See your own shop" found, kept in the visitor's own browser only (nothing about them is saved on the platform
// until they sign up). The page writes it, the preview (/demo/?own=1, apps/shop/src/demoShop/ownShop.ts) reads the same
// key, and sign-up (join/) carries it into the new shop. Plain ES module with no imports, so every page loads it as is.

/** The same key as apps/shop/src/demoShop/ownShop.ts `LOOK_KEY` (a test holds them together). */
export const LOOK_KEY = "colophon-shop-look";
/** "Saved for you" lasts this long. */
export const LOOK_DAYS = 30;

const word = (v, max) => String(v ?? "").replace(/[<>\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * { name, address, host, about, count, more, catalogue, sellsWords, starter, starterName, style, products[], photos[] }.
 * `address` is empty when the visitor typed a name and photos instead.
 */
export function cleanLook(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = word(raw.name, 60);
  if (!name) return null;
  const photo = (v) => (typeof v === "string" && (/^https:\/\//.test(v) || /^\/(?!\/)/.test(v) || /^data:image\/(jpeg|webp|png);/.test(v)) ? v : "");
  const money = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const products = (Array.isArray(raw.products) ? raw.products : []).slice(0, 48).map((p) => ({
    title: word(p?.title, 120), price: money(p?.price), was: money(p?.was), type: word(p?.type, 40), text: word(p?.text, 400),
    soldOut: p?.soldOut === true, photos: (Array.isArray(p?.photos) ? p.photos : []).map(photo).filter(Boolean).slice(0, 4),
  })).filter((p) => p.title);
  return {
    name, address: word(raw.address, 200), host: word(raw.host, 120), about: word(raw.about, 160),
    count: Number.isInteger(raw.count) && raw.count > 0 ? raw.count : products.length, more: raw.more === true,
    catalogue: ID.test(raw.catalogue ?? "") ? raw.catalogue : "", sellsWords: word(raw.sellsWords, 60),
    starter: ID.test(raw.starter ?? "") ? raw.starter : "", starterName: word(raw.starterName, 60), style: ID.test(raw.style ?? "") ? raw.style : "",
    products, photos: (Array.isArray(raw.photos) ? raw.photos : []).map(photo).filter(Boolean).slice(0, 3),
  };
}

export function saveLook(storage, look, now = Date.now()) {
  const clean = cleanLook(look);
  if (!clean) return false;
  try { storage.setItem(LOOK_KEY, JSON.stringify({ ...clean, at: now })); return true; } catch { return false; }
}

export function readLook(storage, now = Date.now()) {
  try {
    const raw = JSON.parse(storage.getItem(LOOK_KEY) || "null");
    if (!raw || !(now - raw.at < LOOK_DAYS * 86_400_000)) return null;
    return cleanLook(raw);
  } catch { return null; }
}

export function forgetLook(storage) {
  try { storage.removeItem(LOOK_KEY); } catch { /* storage is off: nothing was kept */ }
}

const BOOKS = /\b(books?|zines?|comics?|novels?|poetry|paperbacks?|hardcovers?|chapbooks?|livres?|romans?|po[ée]sie|bandes? dessin[ée]es?)\b/i;
const CLOTHES = /\b(shirts?|t-?shirts?|tees?|dress(es)?|sweaters?|hoodies?|jeans|trousers|pants|jackets?|coats?|skirts?|knitwear|clothing|apparel|v[êe]tements?|robes?)\b/i;

/** The sign-up answer most of the products point to ("books", "clothing"), or "" when it isn't clear. */
export function guessCatalogue(products) {
  const share = (test) => products.filter((p) => test.test(`${p.type} ${p.title}`)).length / Math.max(1, products.length);
  return share(BOOKS) >= 0.5 ? "books" : share(CLOTHES) >= 0.5 ? "clothing" : "";
}

// The websites offered first for what someone sells; the rest are under "More websites". Ids from GET /api/starters/gallery.
const FIRST = {
  books: ["juniper-catalogue", "aurel-editorial", "starter-gallery"],
  clothing: ["juniper-slow-season", "starter-gallery", "starter-warehouse"],
  food: ["starter-larder", "starter-gallery", "starter-warehouse"],
  other: ["starter-gallery", "starter-warehouse", "starter-commission"],
};
/** The open starters, the three that suit this shop first. `kind` is a catalogue answer, or "food". */
export function orderedStarters(starters, kind) {
  const first = FIRST[["books", "zines", "comics", "mixed"].includes(kind) ? "books" : ["clothing", "shoes"].includes(kind) ? "clothing" : kind === "food" ? "food" : "other"];
  const at = (s) => { const i = first.indexOf(s.id); return i < 0 ? first.length : i; };
  return [...starters].sort((a, b) => at(a) - at(b));
}

/** The preview's address: the visitor's own shop (kept in this browser) in one starter and style. */
export function lookPreview({ starter, style, country, french }) {
  const q = new URLSearchParams({ own: "1", embed: "1", starter });
  if (style) q.set("style", style);
  if (country === "US" || country === "CA") q.set("country", country);
  if (french) q.set("lang", "fr");
  return `/demo/?${q}`;
}

/** The address someone typed, tidied ("https://Shop.com/" → "Shop.com"), or "" when it can't be one. */
export function typedAddress(text) {
  const t = String(text ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  return /^[^\s/@]+\.[^\s/.@]{2,}([/?#]\S*)?$/.test(t) && t.length <= 200 ? t : "";
}
