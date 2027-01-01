// A shop's picture in the control room: the starter website it wears, with the shop's own name across the top in place
// of the starter's sample name. The pictures are the shop app's own (apps/shop/public/starters/thumbs), published at
// /control/pictures/ (site/build.js), so nothing visits a shop and nothing costs anything. A shop with a look of its
// own, or no website, gets a plain tile with its first letter.
//
// `website` is { starter, style }, kept on the shop's registry row once a day (driftWatch.js checkLook).

/** Each starter's styles, its own style first: the colour across the top of its picture and the ink that reads on it. */
const DARK_INK = "#1f1e1b";
const PALE_INK = "#ffffff";
/** The page colour of each colour theme every starter comes in (apps/shop studio/colourThemes.ts). */
const THEMES = { butter: "#fffcf0", lilac: "#fcfbfe", sky: "#ffffff", peach: "#fffbf7", pistachio: "#fdfef9", rose: "#fffaf8", oat: "#f6f2ea", fog: "#f0f2f3", garden: "#e2f0e7", pine: "#11271f", aubergine: "#1f1125", nightsky: "#0f1a36" };
/** Roster is one strong colour from edge to edge, so a light theme's strong colour is its page. */
const STRONG = { butter: "#2440b0", lilac: "#4b5a22", sky: "#bf321b", peach: "#0d5a5b", pistachio: "#6f2957", rose: "#7b1b35", oat: "#5f4930", fog: "#35525f", garden: "#14594a" };
const OWN = {
  "juniper-slow-season": { terracotta: "#f1f9f8", sage: "#ffffff", night: "#122322", ochre: "#ffffff" },
  "juniper-catalogue": { acid: "#ffffff", blueprint: "#ffffff", night: "#12203c", crimson: "#ffffff" },
  "aurel-editorial": { cobalt: "#f6f6f7", sand: "#ffffff", night: "#141311", oxblood: "#f4f7f8" },
  "starter-gallery": { linen: "#ffffff", stone: "#e6e7e8", night: "#131313", slate: "#ffffff" },
  "starter-warehouse": { signal: "#e4e5e4", cobalt: "#ffffff", night: "#121314", olive: "#eceae3" },
  "starter-larder": { berry: "#ffffff", harvest: "#ffffff", olive: "#ffffff", night: "#1a1413" },
  "starter-salon": { sage: "#ffffff", blush: "#ffffff", night: "#13181b", dusk: "#f6f7f2" },
  "starter-workshop": { sunny: "#ffffff", mint: "#ffffff", night: "#1f2a27", cobalt: "#ffffff" },
  "starter-commission": { walnut: "#eeeef0", espresso: "#1c1b1a", chalk: "#ffffff", cedar: "#eeeef0" },
  "starter-expedition": { ridge: "#15211c", harbour: "#ffffff", summit: "#121314", studio: "#ffffff" },
  "starter-ritual": { plum: "#ffffff", moss: "#ffffff", midnight: "#151114", apricot: "#ffffff" },
  "starter-residence": { fern: "#ffffff", clay: "#ffffff", slate: "#ffffff", evening: "#171b22" },
  "starter-wardrobe": { mono: "#ffffff", bone: "#ffffff", noir: "#111111", rouge: "#ffffff" },
  "starter-riso": { black: "#000000", cream: "#faf6ec", blue: "#1c37c8", pink: "#f9b4c8" },
  "starter-mural": { red: "#e4e5e4", blue: "#ffffff", green: "#e6eae2", pink: "#f6dfe0" },
  "starter-spectrum": { candy: "#fdfcfa", mineral: "#fbfcfa", citrus: "#ffffff", night: "#161513" },
  "starter-roster": { red: "#b3241a", blue: "#17408b", green: "#1f5a3c", cream: "#fbf3e2" },
  "starter-tableau": { pastel: "#fdfdfb", clay: "#fdfbf8", mint: "#fcfefd", evening: "#14181f" },
  "starter-duo": { forest: "#fefefe", cobalt: "#ffffff", plum: "#fffdfd", night: "#161a19" },
  "starter-photobooks": { orange: "#ffffff", blue: "#ffffff", pink: "#fffdfb", black: "#141413" },
  "starter-denim": { indigo: "#f1f2f6", leather: "#ffffff", forest: "#f0f3f0", black: "#15171b" },
  "starter-homeware": { wine: "#ffffff", olive: "#ffffff", harbour: "#ffffff", night: "#191412" },
  "starter-toolroom": { amber: "#ffffff", daylight: "#ffffff", cobalt: "#ffffff", ember: "#141715" },
};
export const PICTURES = Object.freeze(Object.fromEntries(Object.entries(OWN).map(([id, own]) => [id, { ...own, ...THEMES, ...(id === "starter-roster" ? STRONG : {}) }])));

const isDark = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
};

/** { src, paper, ink } for a shop's website, or null when there is no picture of it. */
export function pictureOf(website) {
  const styles = Object.hasOwn(PICTURES, website?.starter ?? "") ? PICTURES[website.starter] : null;
  if (!styles) return null;
  const style = Object.hasOwn(styles, website.style ?? "") ? website.style : Object.keys(styles)[0];
  const paper = styles[style];
  return { src: `/control/pictures/${website.starter}-${style}.webp`, paper, ink: isDark(paper) ? PALE_INK : DARK_INK };
}

/** The letter on a plain tile: "The Paper Bird" is a P. */
export const initialOf = (name) => (String(name ?? "").replace(/^the\s+/i, "").match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();

// The same shop always gets the same tile colour.
const TINTS = ["mint", "sky", "lilac", "apricot"];
export const tintOf = (name) => TINTS[[...String(name ?? "")].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % TINTS.length];

// Real pictures of shops' websites (sitePictures.js), by the shop's name, which every caller already passes. Two shops with
// one name keep the drawn picture, so neither ever shows the other's website.
const REAL = new Map();
export function useRealPictures(pictures, doc = document) {
  const names = new Map();
  for (const { name } of pictures) names.set(name, (names.get(name) ?? 0) + 1);
  REAL.clear();
  for (const { name, src } of pictures) if (names.get(name) === 1) REAL.set(name, src);
  // The ones already on the page change where they stand.
  for (const box of doc.querySelectorAll?.(".cr-shot[data-shop]") ?? []) if (REAL.has(box.dataset.shop) && box.querySelector("img")?.src !== REAL.get(box.dataset.shop)) realPicture(box, REAL.get(box.dataset.shop), doc);
}
function realPicture(box, src, doc) {
  const image = doc.createElement("img");
  image.src = src;
  image.alt = "";
  image.decoding = "async";
  box.classList.remove("cr-shot-plain", "cr-shot-mint", "cr-shot-sky", "cr-shot-lilac", "cr-shot-apricot");
  box.replaceChildren(image);
  return box;
}

/** The picture as an element. `off` greys it out (the shop isn't opening). It is decoration: the name is always beside it. */
export function shopPicture({ name, website, off = false, size = "", drawn = false } = {}, doc = document) {
  const box = doc.createElement("div");
  box.className = `cr-shot${size ? ` cr-shot-${size}` : ""}${off ? " cr-shot-off" : ""}`;
  box.setAttribute("aria-hidden", "true");
  if (box.dataset && name) box.dataset.shop = name;
  if (!drawn && REAL.has(name)) return realPicture(box, REAL.get(name), doc);
  const picture = pictureOf(website);
  const plain = () => {
    box.replaceChildren();
    box.classList.add("cr-shot-plain", `cr-shot-${tintOf(name)}`);
    const letter = doc.createElement("span");
    letter.textContent = initialOf(name);
    box.append(letter);
  };
  if (!picture) {
    plain();
    return box;
  }
  const image = doc.createElement("img");
  image.src = picture.src;
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", plain, { once: true });
  const bar = doc.createElement("b");
  bar.textContent = name;
  bar.style.background = picture.paper;
  bar.style.color = picture.ink;
  box.append(image, bar);
  return box;
}
