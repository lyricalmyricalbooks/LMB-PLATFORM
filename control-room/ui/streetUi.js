// The street on Today (control room, round two, 24 December 2026): every shop is a building with its own website in the
// window, so how the shops are doing reads at a glance. Shutters are down when a website is down, boards are up while a
// shop is being set up, and the tag above the roof says the one thing worth knowing. Free plots fill the row, so it looks
// like a street from the first shop on.
//
//   townShops({ shops, items, orders }) -> [{ shopId, name, website, state, tag, tone, words }], the ones to show first
//   renderTown({ el, shops, plots, onOpen, label }) -> the drawing, each building a button
import { shopPicture } from "../shopPicture.js";
import { icon } from "./todayUi.js";

/** How many buildings the street holds; the rest are on the Shops page. */
export const TOWN_SHOPS = 12;
/** A street is never shorter than this: free plots fill it up. */
export const TOWN_LENGTH = 7;

// Each starter website's own strong colour, so a building looks like the website in its window.
const WALLS = {
  "starter-larder": "#c62a1c", "aurel-editorial": "#f39a12", "starter-homeware": "#5a1d17", "starter-denim": "#23406b", "starter-photobooks": "#f0682f", "starter-riso": "#e8402a", "starter-mural": "#a2341d", "starter-spectrum": "#ffb27a", "starter-roster": "#c4291c", "starter-tableau": "#a9c7e8", "starter-duo": "#2a5f55", "starter-ritual": "#f77f97", "starter-warehouse": "#3c4148",
  "starter-toolroom": "#b9a0ee", "starter-salon": "#0f4d6b", "starter-workshop": "#f0c838", "starter-residence": "#22628c", "starter-gallery": "#4c6b3a",
  "starter-expedition": "#f2a51e", "juniper-catalogue": "#1c4e9c", "juniper-slow-season": "#7cd6cc", "starter-wardrobe": "#93d8a5", "starter-commission": "#1e5a40",
};
const PLAIN_WALLS = ["#f77f97", "#22628c", "#f0c838", "#1e5a40", "#b9a0ee", "#c62a1c", "#7cd6cc", "#f39a12"];
const hash = (words) => [...String(words ?? "")].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);
/** A building's colour, roof and height: always the same ones for the same shop. */
export function buildingOf({ shopId, website }) {
  const n = hash(shopId);
  return { wall: WALLS[website?.starter] ?? PLAIN_WALLS[n % PLAIN_WALLS.length], roof: ["flat", "round", "step"][n % 3], floors: n % 5 };
}

const orderWords = (n) => `${n} order${n === 1 ? "" : "s"}`;
const DAY = 86_400_000;

/**
 * Which shops stand on the street and what their tags say. Trouble first, then the ones that sell most, then the newest.
 * `items` is the to-do list; a shop with a line there shows that line's few words.
 */
export function townShops({ shops, items = [], now = Date.now(), max = TOWN_SHOPS }) {
  const trouble = new Map(items.filter((item) => item.shopId).map((item, i) => [item.shopId, { item, i }]));
  return shops.map((shop) => {
    const { item, i } = trouble.get(shop.shopId) ?? {};
    const firstSale = shop.firstOrderOn && now - Date.parse(shop.firstOrderOn) < 7 * DAY;
    const today = shop.today ?? 0;
    const week = shop.week ?? 0;
    const state = item?.off ? "down" : shop.live ? "open" : "building";
    const [tag, tone] = item ? [item.short, item.urgent ? "bad" : "warn"]
      : !shop.live ? ["Setting up", "warn"]
      : firstSale ? ["First sale!", "hot"]
      : today ? [`${today} today`, "good"]
      : week ? [`${week} this week`, "good"]
      : ["", "good"];
    return { shopId: shop.shopId, name: shop.name, website: shop.website, state, tag, tone, words: today || week ? `${orderWords(today || week)} ${today ? "today" : "this week"}` : tag || "Open", rank: item ? i - 1000 : 0, sold: (firstSale && !item ? 1e6 : 0) + today * 1000 + week, createdAt: String(shop.createdAt ?? "") };
  }).sort((a, b) => a.rank - b.rank || b.sold - a.sold || b.createdAt.localeCompare(a.createdAt)).slice(0, max);
}

function building({ el }, shop, onOpen) {
  const { wall, roof, floors } = buildingOf(shop);
  const front = el("span", { className: "cr-house-front" },
    el("b", { className: "cr-house-sign", textContent: shop.name }),
    el("span", { className: "cr-house-window" }, shop.state === "open" ? shopPicture({ name: shop.name, website: shop.website }) : null),
    el("i", { className: "cr-house-step" }));
  const house = el("button", { type: "button", className: "cr-house", dataset: { roof, state: shop.state }, style: `--wall: ${wall}; --floors: ${floors}`, ariaLabel: `${shop.name}: ${shop.words}` },
    shop.tag ? el("span", { className: "cr-house-tag", dataset: { tone: shop.tone }, textContent: shop.tag }) : null,
    el("span", { className: "cr-house-wall" }, el("span", { className: "cr-house-panes", ariaHidden: "true" }, el("i"), el("i"), el("i")), front));
  house.addEventListener("click", () => onOpen(shop));
  return el("li", {}, house);
}

/** `invite`: { words, run }: the first free plot, where the next shop goes. Without it no plots are drawn. */
export function renderTown({ el, shops, invite = null, onOpen, label = "Your shops", length = TOWN_LENGTH }) {
  const free = invite ? Math.max(shops.length < TOWN_SHOPS ? 1 : 0, length - shops.length) : 0;
  const next = invite ? el("button", { type: "button", className: "cr-plot cr-plot-next" }, el("span", { className: "cr-plot-plus", ariaHidden: "true" }, icon("plus", 18)), invite.words) : null;
  next?.addEventListener("click", () => invite.run());
  return el("div", { className: "cr-town" },
    el("span", { className: "cr-town-sky", ariaHidden: "true" }, el("i", { className: "cr-town-sun" }), el("i", { className: "cr-town-cloud" })),
    el("ul", { className: "cr-town-row", ariaLabel: label }, ...shops.map((shop) => building({ el }, shop, onOpen)),
      ...(free ? [el("li", {}, next)] : []), ...Array.from({ length: Math.max(0, free - 1) }, () => el("li", { className: "cr-plot-empty", ariaHidden: "true" }, el("span", { className: "cr-plot" })))));
}
