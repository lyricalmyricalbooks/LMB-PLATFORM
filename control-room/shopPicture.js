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
  "aurel-editorial": { cobalt: "#f6f6f7", sand: "#ffffff", night: "#141311", oxblood: "#f4f7f8" },
  "starter-gallery": { linen: "#ffffff", stone: "#e6e7e8", night: "#131313", slate: "#ffffff" },
  "starter-warehouse": { signal: "#e4e5e4", cobalt: "#ffffff", night: "#121314", olive: "#eceae3" },
  "starter-larder": { berry: "#fef8f6", harvest: "#faf3e4", olive: "#f6f2e7", night: "#1b140e" },
  "starter-salon": { sage: "#ffffff", blush: "#ffffff", night: "#13181b", dusk: "#f6f7f2" },
  "starter-workshop": { sunny: "#ffffff", mint: "#ffffff", night: "#1f2a27", cobalt: "#ffffff" },
  "starter-commission": { walnut: "#eeeef0", espresso: "#1c1b1a", chalk: "#ffffff", cedar: "#eeeef0" },
  "starter-expedition": { ridge: "#15211c", harbour: "#ffffff", summit: "#121314", studio: "#ffffff" },
  "starter-ritual": { plum: "#ffffff", moss: "#ffffff", midnight: "#151114", apricot: "#ffffff" },
  "starter-residence": { fern: "#f5f6f3", clay: "#f8f2eb", slate: "#f3f5f7", evening: "#171a17" },
  "starter-wardrobe": { mono: "#ffffff", bone: "#ffffff", noir: "#111111", rouge: "#ffffff" },
  "starter-toolroom": { amber: "#ffffff", daylight: "#ffffff", cobalt: "#ffffff", ember: "#141715" },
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
