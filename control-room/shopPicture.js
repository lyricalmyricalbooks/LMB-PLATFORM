// A shop's picture in the control room: the starter website it wears, with the shop's own name across the top in place
// of the starter's sample name. The pictures are the shop app's own (apps/shop/public/starters/thumbs), published at
// /control/pictures/ (site/build.js), so nothing visits a shop and nothing costs anything. A shop with a look of its
// own, or no website, gets a plain tile with its first letter.
//
// `website` is { starter, style }, kept on the shop's registry row once a day (driftWatch.js checkLook).

/** Each starter's styles, its own style first: the colour across the top of its picture and the ink that reads on it. */
const DARK_INK = "#1f1e1b";
const PALE_INK = "#ffffff";
export const PICTURES = Object.freeze({
  "juniper-slow-season": { terracotta: "#faf6f0", sage: "#f7f6ee", night: "#14140f", ochre: "#f7f0e5" },
  "juniper-catalogue": { acid: "#e7e8e4", blueprint: "#eef1f7", night: "#121310", crimson: "#eaeae2" },
  "aurel-editorial": { cobalt: "#f2ede5", sand: "#eee6db", night: "#131621", oxblood: "#f4f0ea" },
  "starter-gallery": { linen: "#f6f4f0", stone: "#eae5df", night: "#141413", slate: "#eceef2" },
  "starter-warehouse": { signal: "#fefefe", cobalt: "#f1f2f8", night: "#0f0f0f", olive: "#f2f2ea" },
  "starter-larder": { berry: "#fef8f6", harvest: "#faf3e4", olive: "#f6f2e7", night: "#1b140e" },
  "starter-salon": { sage: "#edf2ec", blush: "#f7e7e2", night: "#15131a", dusk: "#eeecf2" },
  "starter-workshop": { sunny: "#fef1c9", mint: "#f0f6f2", night: "#151320", cobalt: "#ecf3f9" },
  "starter-commission": { walnut: "#f3eee8", espresso: "#17120f", chalk: "#f6f6f4", cedar: "#1d1513" },
  "starter-expedition": { ridge: "#fbfdfc", harbour: "#ffffff", summit: "#111516", studio: "#f4f4f2" },
  "starter-ritual": { plum: "#f8f6f9", moss: "#f4f6f0", midnight: "#18131d", apricot: "#fdf5ed" },
  "starter-residence": { fern: "#f5f6f3", clay: "#f8f2eb", slate: "#f3f5f7", evening: "#171a17" },
  "starter-wardrobe": { mono: "#ffffff", bone: "#f3efe7", noir: "#101011", rouge: "#fdfbfb" },
  "starter-toolroom": { amber: "#16181b", daylight: "#f6f7f7", cobalt: "#f1f4fb", ember: "#1a1716" },
});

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
  return { src: `/control/pictures/${website.starter}-${style}.jpg`, paper, ink: isDark(paper) ? PALE_INK : DARK_INK };
}

/** The letter on a plain tile: "The Paper Bird" is a P. */
export const initialOf = (name) => (String(name ?? "").replace(/^the\s+/i, "").match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();

// The same shop always gets the same tile colour.
const TINTS = ["mint", "sky", "lilac", "apricot"];
export const tintOf = (name) => TINTS[[...String(name ?? "")].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % TINTS.length];

/** The picture as an element. `off` greys it out (the shop isn't opening). It is decoration: the name is always beside it. */
export function shopPicture({ name, website, off = false, size = "" } = {}, doc = document) {
  const box = doc.createElement("div");
  box.className = `cr-shot${size ? ` cr-shot-${size}` : ""}${off ? " cr-shot-off" : ""}`;
  box.setAttribute("aria-hidden", "true");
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
