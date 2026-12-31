// Colour themes every starter can wear, beside its own four styles (31 December 2026). A theme is one set of colours; it is
// put on a starter by the part each colour plays in that starter's own look (page, words, accent, bright block, dark
// footer…), so a starter keeps its character: Gallery stays quiet, Roster stays one colour from edge to edge.
import { contrastRatio, mixColors, readableOn } from "../../features/site/colorSchemes";
import { statusColours } from "./starterMaker/starterMaker";
import type { StarterStyle, StyleFeel } from "./starterStyles";

export type ColourTheme = {
  id: string; name: string; feels: StyleFeel[];
  paper: string; ink: string; soft: string; muted: string; line: string;
  /** Reads as words on the page and carries words itself. */
  accent: string;
  /** The bright colour of whole tiles, notices and footers. */
  block: string;
  /** The dark footer. */
  deep: string;
  /** Four colours for starters that change colour from part to part. */
  bands: [string, string, string, string];
};

export const COLOUR_THEMES: ColourTheme[] = [
  { id: "butter", name: "Butter and cobalt", feels: ["bold"], paper: "#fffcf0", ink: "#151d40", soft: "#f7f1da", muted: "#565b74", line: "#e2dcc4", accent: "#2440b0", block: "#f8df7b", deep: "#1b2f86", bands: ["#f8df7b", "#bccdf5", "#f6c6a8", "#cfe0b4"] },
  { id: "lilac", name: "Lilac and moss", feels: ["calm"], paper: "#fcfbfe", ink: "#22281a", soft: "#f1edf8", muted: "#5b5f55", line: "#ddd7e6", accent: "#4b5a22", block: "#cfc0f0", deep: "#2f3a17", bands: ["#cfc0f0", "#d5dea6", "#f3cfdc", "#f4dd9c"] },
  { id: "sky", name: "Sky and tomato", feels: ["bold", "classic"], paper: "#ffffff", ink: "#1b1d22", soft: "#edf3f7", muted: "#565c64", line: "#d3dce3", accent: "#bf321b", block: "#b3d5ee", deep: "#23313d", bands: ["#b3d5ee", "#f7b7a3", "#f5e2b0", "#cdd9c0"] },
  { id: "peach", name: "Peach and teal", feels: ["bold", "calm"], paper: "#fffbf7", ink: "#112b2c", soft: "#fbeee3", muted: "#54666a", line: "#e8d8ca", accent: "#0d5a5b", block: "#ffc59e", deep: "#0f4243", bands: ["#ffc59e", "#a9d6d0", "#f9e0a2", "#f2b3ad"] },
  { id: "pistachio", name: "Pistachio and plum", feels: ["bold"], paper: "#fdfef9", ink: "#2c1526", soft: "#eff4e0", muted: "#66565f", line: "#dae1c8", accent: "#6f2957", block: "#cfe09d", deep: "#4a1b3a", bands: ["#cfe09d", "#eabfd8", "#f6d79a", "#bcd9d2"] },
  { id: "rose", name: "Rose and wine", feels: ["classic", "calm"], paper: "#fffaf8", ink: "#33121b", soft: "#f8eae7", muted: "#6d545a", line: "#e8d5d2", accent: "#7b1b35", block: "#f2bdb8", deep: "#571226", bands: ["#f2bdb8", "#e9d2b4", "#d6bfd6", "#f3d38f"] },
  { id: "oat", name: "Oat", feels: ["calm", "classic"], paper: "#f6f2ea", ink: "#1f1b16", soft: "#eae3d5", muted: "#625a4e", line: "#d6cdbb", accent: "#5f4930", block: "#dccdb1", deep: "#2d261d", bands: ["#dccdb1", "#c9ccb5", "#e2bfa6", "#cfc3bb"] },
  { id: "fog", name: "Fog", feels: ["calm"], paper: "#f0f2f3", ink: "#182025", soft: "#e1e6e8", muted: "#515c63", line: "#c9d1d5", accent: "#35525f", block: "#bccdd5", deep: "#22333c", bands: ["#bccdd5", "#d5cfc4", "#c4d2c5", "#d3cadb"] },
  { id: "garden", name: "Mint and pink", feels: ["bold"], paper: "#e2f0e7", ink: "#12322a", soft: "#d1e4d8", muted: "#47625a", line: "#b3cdbf", accent: "#14594a", block: "#f7b3c2", deep: "#123f35", bands: ["#f7b3c2", "#f9df8e", "#cdbdf0", "#b9cdf0"] },
  { id: "pine", name: "Pine and gold", feels: ["bold", "classic"], paper: "#11271f", ink: "#f4f1e4", soft: "#1c362c", muted: "#b0bfb4", line: "#3a5548", accent: "#e6c36a", block: "#e6c36a", deep: "#0a1a14", bands: ["#e6c36a", "#a9cbb2", "#e8a98a", "#efe6c8"] },
  { id: "aubergine", name: "Aubergine and coral", feels: ["bold"], paper: "#1f1125", ink: "#fbf5f9", soft: "#301d39", muted: "#c3b2c6", line: "#503a59", accent: "#f6a68e", block: "#f6a68e", deep: "#140a18", bands: ["#f6a68e", "#cdb4ea", "#f3d08a", "#f2bfd0"] },
  { id: "nightsky", name: "Midnight and sky", feels: ["bold", "calm"], paper: "#0f1a36", ink: "#eff3fc", soft: "#1b294c", muted: "#b0bcd6", line: "#3a4a72", accent: "#a9c8f5", block: "#a9c8f5", deep: "#091126", bands: ["#a9c8f5", "#f4d79a", "#f1b7c0", "#b5dcc9"] },
];

const HEX = /^#[0-9a-f]{6}$/i;
const ratio = (a: string, b: string) => contrastRatio(a, b) || 1;
const lum = (c: string) => (ratio(c, "#000000") * 0.05) - 0.05;
const low = (c: unknown) => String(c ?? "").toLowerCase();
const vivid = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v); };
/** Dark or light words, whichever read better on a colour. */
const on = (bg: string, t: ColourTheme) => {
  const words = lum(t.ink) > 0.3 && lum(t.paper) > 0.02 ? [t.deep, t.ink] : [t.ink, t.paper, t.deep, "#ffffff"];
  const good = words.find((w) => ratio(w, bg) >= 7) || words.sort((a, b) => ratio(b, bg) - ratio(a, bg))[0];
  return ratio(good, bg) >= 4.5 ? good : readableOn(bg);
};
/** A quieter version of the words on a colour that still reads. */
const quiet = (bg: string, words: string) => [0.28, 0.2, 0.12].map((n) => mixColors(words, bg, 1 - n)).find((c) => ratio(c, bg) >= 4.6) || words;

/** Every pair of words and what they stand on, in a look's own settings. */
const WORDS_ON: [words: string, ground: string][] = [
  ["buttonTextColor", "buttonColor"], ["buttonHoverTextColor", "buttonHoverBgColor"], ["footerTextColor", "footerBg"],
  ["announcementColor", "announcementBg"], ["badgeTextPrimary", "badgeBgPrimary"], ["badgeTextSecondary", "badgeBgSecondary"],
  ["pdpChipActiveText", "pdpChipActiveBg"],
];

/** The theme on a starter: its colour settings, and what each colour written into its sections becomes. */
export function themeStyle(starter: any, theme: ColourTheme): StarterStyle {
  const own = starter.global as Record<string, any>;
  // A page that is one strong colour from edge to edge (Roster) stays one: the theme's accent is the page.
  const flood = lum(own.backgroundColor) > 0.02 && vivid(own.backgroundColor) > 90 && lum(theme.paper) > 0.3;
  const t: ColourTheme = flood
    ? { ...theme, paper: theme.accent, ink: theme.paper, soft: theme.deep, muted: mixColors(theme.paper, theme.accent, 0.86), line: mixColors(theme.paper, theme.accent, 0.4), accent: theme.block, deep: theme.ink }
    : theme;
  const role = (value: string): string => {
    const c = low(value);
    if (c === low(own.backgroundColor)) return t.paper;
    if (c === low(own.textColor)) return t.ink;
    if (c === low(own.surfaceColor) || c === low(own.surfaceRaisedColor)) return t.soft;
    if (c === low(own.mutedTextColor)) return t.muted;
    if (c === low(own.borderColor)) return t.line;
    if (c === low(own.primaryColor)) return t.accent;
    if (lum(c) < 0.06) return t.deep;
    if (vivid(c) < 24 && lum(c) > 0.7) return lum(t.paper) < 0.2 ? t.soft : "#ffffff";
    return t.block;
  };
  const g: Record<string, any> = {};
  for (const [k, v] of Object.entries(own)) {
    if (typeof v !== "string" || !HEX.test(v) || /^bandColor|^success|^danger|^warning/.test(k)) continue;
    g[k] = role(v);
  }
  // In a look whose dark page has no other dark, "dark" things (a chip that is on) are its words.
  const footerInk = low(own.footerBg) === low(own.textColor);
  if (footerInk) g.footerBg = t.deep;
  if (low(own.announcementBg) === low(own.textColor)) g.announcementBg = lum(t.paper) < 0.2 ? t.block : t.deep;
  if (low(own.buttonHoverBgColor) === low(own.primaryColor) || low(own.buttonHoverBgColor) === low(own.textColor)) g.buttonHoverBgColor = low(g.buttonColor) === low(t.accent) ? t.ink : t.accent;
  else g.buttonHoverBgColor = mixColors(g.buttonColor, t.paper, 0.84);
  for (const [words, ground] of WORDS_ON) if (g[ground] && g[words]) g[words] = on(g[ground], t);
  g.footerHeadingColor = quiet(g.footerBg, g.footerTextColor);
  g.logoColor = g.headerColor; g.cartDrawerMuted = t.muted; g.surfaceRaisedColor = lum(t.paper) < 0.2 ? mixColors(t.soft, t.ink, 0.94) : t.soft;
  if (lum(t.paper) < 0.2) g.overlayColor = "#000000";
  else if (own.overlayColor) g.overlayColor = "#ffffff";
  if (ratio(g.linkColorHover, t.paper) < 4.5) g.linkColorHover = t.ink;
  // A see-through header takes the page's words, which a dark page makes pale: it stands on the page instead.
  if (own.transparentHeader && lum(t.paper) < 0.2) g.transparentHeader = false;
  if (own.lowInventoryColor || lum(t.paper) < 0.2) g.lowInventoryColor = t.accent;
  if (own.blockColor) g.blockColor = t.block;
  for (const i of [1, 2, 3, 4]) if (own[`bandColor${i}`]) g[`bandColor${i}`] = lum(own[`bandColor${i}`]) < 0.12 ? (lum(t.paper) < 0.2 ? t.soft : t.accent) : t.bands[i - 1];
  // Small pages that stand on one of the bands keep the same band.
  for (const [k, v] of Object.entries(own)) {
    const back = (v as any)?.pageOwnColours?.background;
    if (!back) continue;
    const n = [1, 2, 3, 4].find((i) => low(own[`bandColor${i}`]) === low(back)) || 1, ground = g[`bandColor${n}`], words = on(ground, t);
    g[k] = { ...(v as any), pageOwnColours: { ...(v as any).pageOwnColours, background: ground, text: words, button: words } };
  }
  return {
    id: theme.id, name: theme.name, feels: theme.feels, swatches: [t.paper, t.ink, t.block],
    global: { ...statusColours(t.paper), ...(flood ? { successColor: "#c9f2d8", successTextColor: "#04150f", dangerColor: "#ffdc85", warningColor: "#ffd25e" } : {}), ...g },
    shared: true,
    recolour: role,
  };
}
