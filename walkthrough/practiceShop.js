// The made-up old shop "See your own shop" (see-your-shop/) reads in the walkthrough: nothing outside this computer is
// ever read. hollowandpine.example has ten things with photos, plainshelf.example three without any; any other address is a site that doesn't let us look.
// The photos are the shop app's own sample pictures, which the demo build serves at /demo/samples/.
import { NOTHING_FOUND } from "../services/moving/oldShop.js";

const made = (title, price, type, photo, more = {}) => ({
  handle: title.toLowerCase().replace(/\W+/g, "-"), title, type, tags: [], options: [], html: `${title}, made to order in our own workshop.`,
  versions: [{ picks: [], sku: "", grams: "", stock: "", price: String(price), was: "", ...more }], photos: [`/demo/samples/${photo}.webp`], oldPath: "",
});

export const HOLLOW_AND_PINE = Object.freeze([
  made("Oak chair", 420, "Chairs", "made/chair"), made("Round table", 1450, "Tables", "made/round-table"),
  made("Hall bench", 560, "Benches", "made/bench"), made("Spindle chair", 390, "Chairs", "made/spindle-chair"),
  made("Pedestal table", 1280, "Tables", "made/pedestal-table", { was: "1400" }), made("Workshop stool", 180, "Chairs", "made/stool"),
  made("Wall shelf", 140, "Shelves", "made/wall-shelf"), made("Serving bowls", 96, "For the table", "home/bowls"),
  made("Pillar candle", 28, "For the table", "home/pillar-candle", { stock: "0" }), made("Linen napkins", 44, "For the table", "home/napkins"),
]);

const PLAIN_SHELF = HOLLOW_AND_PINE.slice(0, 3).map((item) => ({ ...item, photos: [] }));
const isPlain = (address) => /plainshelf\.example/i.test(String(address));
const isPractice = (address) => /hollow-?and-?pine\.example/i.test(String(address));

/** Stands in for the two careful reads in signup/shopLook.js. */
export const practiceShopReads = Object.freeze({
  readProducts: async (address) => (isPractice(address)
    ? { ok: true, host: "hollowandpine.example", items: structuredClone(HOLLOW_AND_PINE), stockShown: false, notes: [] }
    : isPlain(address) ? { ok: true, host: "plainshelf.example", items: structuredClone(PLAIN_SHELF), stockShown: false, notes: [] }
    : { ok: false, message: NOTHING_FOUND }),
  readPage: async (url) => {
    if (isPlain(url)) return '<title>Plain Shelf</title><meta property="og:site_name" content="Plain Shelf">';
    if (!isPractice(url)) throw new Error("this site refuses visitors");
    return '<title>Hollow &amp; Pine</title><meta property="og:site_name" content="Hollow &amp; Pine"><meta name="description" content="Oak furniture, made to order.">';
  },
});
