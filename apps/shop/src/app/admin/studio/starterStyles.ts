// Named styles for starters (24 November 2026, next starters plan phase 2). Every starter comes in three styles: the
// same layout with its own colours and fonts, for example Aurel Amber, Aurel Pink and Aurel Black. The first style is
// the starter as it ships; the others lay their `global` keys over the starter's look and their `sections` patches over
// the settings of every section of that type the starter brings (bands with their own colour, like Slow Season's).
// After its own styles every starter also comes in the twelve shared colour themes (colourThemes.ts, `shared: true`),
// which the lists keep behind "12 more colours".
//
// A style only sets keys Studio can change, so the owner can edit every part afterwards; the theme checks run on every
// style (`STYLED_LOOKS`). Picking a style is the same one-undo step as trying a starter. The control room can hide a
// style from shops (`platform/starters`, `hiddenStyles`).
import { statusColours } from "./starterMaker/starterMaker";
import { THEME_LIBRARY } from "./themeLibrary";
import { COLOUR_THEMES, themeStyle } from "./colourThemes";
import { recolourSections } from "./recolourSections";

export type StyleFeel = "calm" | "bold" | "classic";

export type StarterStyle = {
  id: string;
  name: string;
  /** Background, text and accent, for the swatch. */
  swatches: [string, string, string];
  /** The feels this style answers in the guided start (guidedStart.ts): calm, bold or classic. */
  feels: StyleFeel[];
  global?: Record<string, any>;
  /** Section type → settings laid over every section of that type in the starter. */
  sections?: Record<string, Record<string, any>>;
  /** One of the colour themes every starter comes in (colourThemes.ts): listed after the starter's own, under "More colours". */
  shared?: boolean;
  /** What a colour written into the starter's own sections becomes (a colour theme, colourThemes.ts). */
  recolour?: (colour: string) => string;
};

/** Every colour the starters' looks set, for a style's palette in one line. */
const palette = (p: {
  bg: string; text: string; accent: string; second: string; surface: string; muted: string; border: string;
  button: string; buttonText: string; hover: string; hoverText: string; footer: string; footerText: string; footerHeading?: string;
  announce?: string; announceText?: string; checkout?: string; raised?: string; overlay?: string; block?: string;
}) => ({
  backgroundColor: p.bg, textColor: p.text, primaryColor: p.accent, secondaryColor: p.second, surfaceColor: p.surface,
  mutedTextColor: p.muted, borderColor: p.border, buttonColor: p.button, buttonTextColor: p.buttonText,
  buttonHoverBgColor: p.hover, buttonHoverTextColor: p.hoverText, headerBg: p.bg, headerColor: p.text,
  footerBg: p.footer, footerTextColor: p.footerText, footerHeadingColor: p.footerHeading || p.footerText,
  ...(p.announce ? { announcementBg: p.announce, announcementColor: p.announceText } : {}),
  cartDrawerBg: p.bg, cartDrawerText: p.text, checkoutAccentColor: p.checkout || p.accent, checkoutBgColor: p.bg,
  linkColorHover: p.accent, surfaceRaisedColor: p.raised || p.surface, logoColor: p.text, cartDrawerMuted: p.muted, cartDrawerSurface: p.surface, cartDrawerBorder: p.border, pdpChipActiveBg: p.text, pdpChipActiveText: p.bg,
  ...(p.overlay ? { overlayColor: p.overlay } : {}),
  ...(p.block ? { blockColor: p.block } : {}),
});

export const STARTER_STYLES: Record<string, StarterStyle[]> = {
  "aurel-editorial": [
    { id: "cobalt", name: "Amber", swatches: ["#f6f6f7", "#17140f", "#f0a328"], feels: ["bold", "classic"] },
    { id: "sand", name: "Pink", swatches: ["#ffffff", "#1f1217", "#e58bb0"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#1f1217", accent: "#ad2458", second: "#f4eef0", surface: "#f4eef0", muted: "#67575d", border: "#dccfd4", button: "#1f1217", buttonText: "#ffffff", hover: "#ad2458", hoverText: "#ffffff", footer: "#e58bb0", footerText: "#1f1217", footerHeading: "#4d1930", announce: "#1f1217", announceText: "#ffffff" }), navLinkActiveColor: "#1f1217" } },
    { id: "night", name: "Black", swatches: ["#141311", "#f5f3ee", "#f0a328"], feels: ["bold"],
      global: { ...palette({ bg: "#141311", text: "#f5f3ee", accent: "#f0a328", second: "#24221f", surface: "#24221f", muted: "#b5b0a6", border: "#403c36", button: "#f5f3ee", buttonText: "#141311", hover: "#f0a328", hoverText: "#141311", footer: "#f0a328", footerText: "#17140f", footerHeading: "#4f3506", announce: "#f0a328", announceText: "#17140f", overlay: "#000000" }), navLinkActiveColor: "#f5f3ee" } },
    { id: "oxblood", name: "Blue", swatches: ["#f4f7f8", "#0f1a20", "#8fc3cf"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#f4f7f8", text: "#0f1a20", accent: "#1c6272", second: "#e3ebed", surface: "#e3ebed", muted: "#51616a", border: "#c8d4d8", button: "#0f1a20", buttonText: "#f4f7f8", hover: "#1c6272", hoverText: "#ffffff", footer: "#8fc3cf", footerText: "#0f1a20", footerHeading: "#1b434d", announce: "#0f1a20", announceText: "#ffffff" }), navLinkActiveColor: "#0f1a20", headingFont: "Outfit", headingWeight: 600, bodyFont: "Outfit" } },
  ],
  "juniper-slow-season": [
    { id: "terracotta", name: "Turquoise", swatches: ["#f1f9f8", "#14302f", "#8fdad5"], feels: ["calm", "classic"] },
    { id: "sage", name: "Pink", swatches: ["#ffffff", "#33161f", "#f4b9c7"], feels: ["bold", "calm"],
      global: { ...palette({ bg: "#ffffff", text: "#33161f", accent: "#9a2a4e", second: "#f7f0f2", surface: "#f7f0f2", block: "#f4b9c7", muted: "#6d555d", border: "#e4d3d8", button: "#33161f", buttonText: "#ffffff", hover: "#9a2a4e", hoverText: "#ffffff", footer: "#f4b9c7", footerText: "#33161f", footerHeading: "#5a2c3a", announce: "#f4b9c7", announceText: "#33161f" }), linkColorHover: "#33161f", navLinkActiveColor: "#33161f" } },
    { id: "night", name: "Dark", swatches: ["#122322", "#eff6f5", "#8fdad5"], feels: ["bold"],
      global: { ...palette({ bg: "#122322", text: "#eff6f5", accent: "#8fdad5", second: "#1f3332", surface: "#1f3332", block: "#8fdad5", muted: "#aebfbd", border: "#3b5250", button: "#eff6f5", buttonText: "#122322", hover: "#8fdad5", hoverText: "#122322", footer: "#1f3332", footerText: "#eff6f5", footerHeading: "#aebfbd", announce: "#8fdad5", announceText: "#122322", overlay: "#000000", raised: "#294040" }), linkColorHover: "#8fdad5", navLinkActiveColor: "#8fdad5", lowInventoryColor: "#f5b942" } },
    { id: "ochre", name: "Orange", swatches: ["#ffffff", "#2c1a0c", "#ffb066"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#2c1a0c", accent: "#8c4508", second: "#f7f2ed", surface: "#f7f2ed", block: "#ffb066", muted: "#6a5a4d", border: "#e4d9ce", button: "#2c1a0c", buttonText: "#ffffff", hover: "#8c4508", hoverText: "#ffffff", footer: "#ffb066", footerText: "#2c1a0c", footerHeading: "#573714", announce: "#ffb066", announceText: "#2c1a0c" }), linkColorHover: "#2c1a0c", navLinkActiveColor: "#2c1a0c", headingFont: "Hanken Grotesk", headingWeight: 600, bodyFont: "Hanken Grotesk" } },
  ],
  "juniper-catalogue": [
    { id: "acid", name: "Orange", swatches: ["#ffffff", "#12203c", "#ffaf45"], feels: ["bold"] },
    { id: "blueprint", name: "Blue", swatches: ["#ffffff", "#12203c", "#1d4c96"], feels: ["classic", "calm"],
      global: { ...palette({ bg: "#ffffff", text: "#12203c", accent: "#1d4c96", second: "#edf2fa", surface: "#edf2fa", block: "#1d4c96", muted: "#525d74", border: "#cfd8e8", button: "#1d4c96", buttonText: "#ffffff", hover: "#12203c", hoverText: "#ffffff", footer: "#1d4c96", footerText: "#ffffff", footerHeading: "#cbdaf2", announce: "#ffaf45", announceText: "#12203c" }), linkColorHover: "#1d4c96", navLinkActiveColor: "#1d4c96", headingFont: "Libre Franklin", headingWeight: 700, bodyFont: "Libre Franklin", bandColor1: "#d5e0f2", bandColor2: "#ffaf45", bandColor3: "#b9cbe6", bandColor4: "#e3e8f0" } },
    { id: "night", name: "Navy", swatches: ["#12203c", "#f3f6fb", "#ffaf45"], feels: ["bold"],
      global: { ...palette({ bg: "#12203c", text: "#f3f6fb", accent: "#ffaf45", second: "#1d2d4e", surface: "#1d2d4e", block: "#ffaf45", muted: "#b7c2d8", border: "#3b4b6d", button: "#f3f6fb", buttonText: "#12203c", hover: "#ffaf45", hoverText: "#12203c", footer: "#1d2d4e", footerText: "#f3f6fb", footerHeading: "#b7c2d8", announce: "#ffaf45", announceText: "#12203c", overlay: "#000000", raised: "#26385c" }), linkColorHover: "#ffaf45", navLinkActiveColor: "#ffaf45" } },
    { id: "crimson", name: "Red", swatches: ["#ffffff", "#2a1210", "#c8321f"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#2a1210", accent: "#b52a19", second: "#f7f1f0", surface: "#f7f1f0", block: "#c8321f", muted: "#6b5552", border: "#e3d4d2", button: "#2a1210", buttonText: "#ffffff", hover: "#b52a19", hoverText: "#ffffff", footer: "#c8321f", footerText: "#ffffff", footerHeading: "#ffe0da", announce: "#c8321f", announceText: "#ffffff" }), linkColorHover: "#2a1210", navLinkActiveColor: "#2a1210", bandColor1: "#f3d5cf", bandColor2: "#eda79a", bandColor3: "#e6d3c4", bandColor4: "#e2c3bb" } },
  ],
  "starter-gallery": [
    { id: "linen", name: "White", swatches: ["#ffffff", "#151515", "#f0eeeb"], feels: ["calm", "classic"] },
    { id: "stone", name: "Grey", swatches: ["#e6e7e8", "#17191b", "#3f4a52"], feels: ["calm"],
      global: { ...palette({ bg: "#e6e7e8", text: "#17191b", accent: "#3f4a52", second: "#d9dbdd", surface: "#d9dbdd", muted: "#4f555a", border: "#c2c6c9", button: "#17191b", buttonText: "#ffffff", hover: "#3f4a52", hoverText: "#ffffff", footer: "#d9dbdd", footerText: "#17191b", footerHeading: "#4f555a", announce: "#17191b", announceText: "#ffffff" }), navLinkActiveColor: "#17191b", checkoutSlipBg: "#d9dbdd", bandColor1: "#d9dbdd", bandColor2: "#d9dbdd", bandColor3: "#d9dbdd", bandColor4: "#d9dbdd" } },
    { id: "night", name: "Black", swatches: ["#131313", "#f2f1ef", "#d8c9a8"], feels: ["bold"],
      global: { ...palette({ bg: "#131313", text: "#f2f1ef", accent: "#d8c9a8", second: "#222221", surface: "#222221", muted: "#b3b0ab", border: "#3f3e3c", button: "#f2f1ef", buttonText: "#131313", hover: "#d8c9a8", hoverText: "#131313", footer: "#0a0a0a", footerText: "#f2f1ef", footerHeading: "#b3b0ab", announce: "#222221", announceText: "#f2f1ef", overlay: "#000000" }), navLinkActiveColor: "#f2f1ef", checkoutSlipBg: "#222221", bandColor1: "#222221", bandColor2: "#222221", bandColor3: "#222221", bandColor4: "#222221" } },
    { id: "slate", name: "Moss", swatches: ["#ffffff", "#1c2416", "#4b5f2c"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#1c2416", accent: "#4b5f2c", second: "#eef1e8", surface: "#eef1e8", muted: "#565f4c", border: "#d3d9c9", button: "#4b5f2c", buttonText: "#ffffff", hover: "#1c2416", hoverText: "#ffffff", footer: "#2f3d1c", footerText: "#ffffff", footerHeading: "#cdd9b8", announce: "#4b5f2c", announceText: "#ffffff" }), navLinkActiveColor: "#4b5f2c", headingFont: "Newsreader", headingWeight: 400, bodyFont: "Work Sans", checkoutSlipBg: "#eef1e8", bandColor1: "#eef1e8", bandColor2: "#eef1e8", bandColor3: "#eef1e8", bandColor4: "#eef1e8" } },
  ],
  "starter-warehouse": [
    { id: "signal", name: "Brick", swatches: ["#e4e5e4", "#131415", "#a2341d"], feels: ["bold", "classic"] },
    { id: "cobalt", name: "Blue", swatches: ["#ffffff", "#0c1017", "#1f4fd6"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#0c1017", accent: "#1f4fd6", second: "#eceef1", surface: "#eceef1", muted: "#535a66", border: "#ccd1d9", button: "#0c1017", buttonText: "#ffffff", hover: "#1f4fd6", hoverText: "#ffffff", footer: "#1f4fd6", footerText: "#ffffff", footerHeading: "#d6e0ff", announce: "#1f4fd6", announceText: "#ffffff" }), navLinkActiveColor: "#0c1017" } },
    { id: "night", name: "Black", swatches: ["#121314", "#f1f1f0", "#d9e021"], feels: ["bold"],
      global: { ...palette({ bg: "#121314", text: "#f1f1f0", accent: "#d9e021", second: "#232527", surface: "#232527", muted: "#afb2b3", border: "#3c4042", button: "#f1f1f0", buttonText: "#121314", hover: "#d9e021", hoverText: "#121314", footer: "#080909", footerText: "#f1f1f0", footerHeading: "#afb2b3", announce: "#d9e021", announceText: "#121314", overlay: "#000000" }), navLinkActiveColor: "#f1f1f0" },
      sections: { ContactFormSection: { fieldColor: "#232527" } } },
    { id: "olive", name: "Olive", swatches: ["#eceae3", "#171a12", "#4c5a33"], feels: ["calm"],
      global: { ...palette({ bg: "#eceae3", text: "#171a12", accent: "#4c5a33", second: "#dcd9ce", surface: "#dcd9ce", muted: "#555848", border: "#c2bfb0", button: "#171a12", buttonText: "#eceae3", hover: "#4c5a33", hoverText: "#ffffff", footer: "#4c5a33", footerText: "#ffffff", footerHeading: "#dfe6cd", announce: "#4c5a33", announceText: "#ffffff" }), navLinkActiveColor: "#171a12", headingFont: "Oswald", headingWeight: 600, bodyFont: "Inter" } },
  ],
  "starter-larder": [
    { id: "berry", name: "Red", swatches: ["#ffffff", "#221614", "#c4291c"], feels: ["bold", "classic"] },
    { id: "harvest", name: "Yellow", swatches: ["#ffffff", "#241a08", "#ffc93c"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#241a08", accent: "#7d5200", second: "#f6f3ec", surface: "#f6f3ec", block: "#ffc93c", muted: "#655a45", border: "#e0d9c9", button: "#241a08", buttonText: "#ffffff", hover: "#7d5200", hoverText: "#ffffff", footer: "#ffc93c", footerText: "#241a08", footerHeading: "#4c3a10", announce: "#241a08", announceText: "#ffffff" }), linkColorHover: "#241a08", navLinkActiveColor: "#241a08" } },
    { id: "olive", name: "Green", swatches: ["#ffffff", "#14241a", "#1f5b3a"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#14241a", accent: "#1f5b3a", second: "#eef3ef", surface: "#eef3ef", block: "#1f5b3a", muted: "#52645a", border: "#d0dbd3", button: "#1f5b3a", buttonText: "#ffffff", hover: "#14241a", hoverText: "#ffffff", footer: "#1f5b3a", footerText: "#ffffff", footerHeading: "#c6dccd", announce: "#14241a", announceText: "#ffffff" }), linkColorHover: "#1f5b3a", navLinkActiveColor: "#1f5b3a", headingFont: "Bitter", headingWeight: 800, bodyFont: "Source Sans 3" } },
    { id: "night", name: "Black", swatches: ["#1a1413", "#f7f1ef", "#c4291c"], feels: ["bold"],
      global: { ...palette({ bg: "#1a1413", text: "#f7f1ef", accent: "#ff9d90", second: "#2a2220", surface: "#2a2220", block: "#c4291c", muted: "#c0b3af", border: "#4a3e3b", button: "#f7f1ef", buttonText: "#1a1413", hover: "#ff9d90", hoverText: "#1a1413", footer: "#2a2220", footerText: "#f7f1ef", footerHeading: "#c0b3af", announce: "#c4291c", announceText: "#ffffff", overlay: "#000000", raised: "#332a28" }), linkColorHover: "#ff9d90", navLinkActiveColor: "#ff9d90" } },
  ],
  "starter-salon": [
    { id: "sage", name: "Blue", swatches: ["#ffffff", "#0b2a3a", "#0c4a66"], feels: ["bold", "classic"] },
    { id: "blush", name: "Coral", swatches: ["#ffffff", "#2b1512", "#a5321f"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#2b1512", accent: "#a5321f", second: "#fbeae5", surface: "#fbeae5", muted: "#6d524d", border: "#e3d2cd", button: "#a5321f", buttonText: "#ffffff", hover: "#2b1512", hoverText: "#ffffff", footer: "#f7c4b4", footerText: "#2b1512", footerHeading: "#5a2418", announce: "#f7c4b4", announceText: "#2b1512" }), navLinkActiveColor: "#a5321f" } },
    { id: "night", name: "Black", swatches: ["#13181b", "#f4f1ee", "#f3c3cd"], feels: ["bold"],
      global: { ...palette({ bg: "#13181b", text: "#f4f1ee", accent: "#9fd0e6", second: "#20272b", surface: "#20272b", muted: "#b2b8bb", border: "#3b4448", button: "#f3c3cd", buttonText: "#13181b", hover: "#f4f1ee", hoverText: "#13181b", footer: "#f3c3cd", footerText: "#1b1216", footerHeading: "#4c2530", announce: "#9fd0e6", announceText: "#13181b", overlay: "#000000" }), navLinkActiveColor: "#f4f1ee" } },
    { id: "dusk", name: "Green", swatches: ["#f6f7f2", "#17241c", "#2c5a41"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#f6f7f2", text: "#17241c", accent: "#2c5a41", second: "#e5e9dd", surface: "#e5e9dd", muted: "#55625a", border: "#ccd4c5", button: "#2c5a41", buttonText: "#ffffff", hover: "#17241c", hoverText: "#ffffff", footer: "#cfe0c9", footerText: "#17241c", footerHeading: "#2f4636", announce: "#cfe0c9", announceText: "#17241c" }), navLinkActiveColor: "#2c5a41", headingFont: "Playfair Display", headingWeight: 500, bodyFont: "DM Sans" } },
  ],
  "starter-workshop": [
    { id: "sunny", name: "Yellow", swatches: ["#ffffff", "#1c2523", "#f5cf4f"], feels: ["bold"] },
    { id: "mint", name: "Blue", swatches: ["#ffffff", "#14213a", "#1f4fa3"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#14213a", accent: "#1f4fa3", second: "#eaf0f9", surface: "#eaf0f9", muted: "#51607a", border: "#cdd7e6", button: "#1f4fa3", buttonText: "#ffffff", hover: "#14213a", hoverText: "#ffffff", footer: "#1c3f82", footerText: "#ffffff", footerHeading: "#c3d3ef", announce: "#f5cf4f", announceText: "#14213a" }), navLinkActiveColor: "#1f4fa3", checkoutSlipBg: "#eaf0f9" } },
    { id: "night", name: "Blackboard", swatches: ["#1f2a27", "#f6f5ee", "#f5cf4f"], feels: ["bold"],
      global: { ...palette({ bg: "#1f2a27", text: "#f6f5ee", accent: "#f5cf4f", second: "#2c3935", surface: "#2c3935", muted: "#b9c2bd", border: "#46544f", button: "#f5cf4f", buttonText: "#1f2a27", hover: "#f6f5ee", hoverText: "#1f2a27", footer: "#141d1a", footerText: "#f6f5ee", footerHeading: "#b9c2bd", announce: "#f5cf4f", announceText: "#1f2a27", overlay: "#000000" }), navLinkActiveColor: "#f5cf4f", checkoutSlipBg: "#2c3935" } },
    { id: "cobalt", name: "Red clay", swatches: ["#ffffff", "#2a1a14", "#a03d22"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#2a1a14", accent: "#a03d22", second: "#f5eeeb", surface: "#f5eeeb", muted: "#6b5750", border: "#dfd1cb", button: "#a03d22", buttonText: "#ffffff", hover: "#2a1a14", hoverText: "#ffffff", footer: "#a03d22", footerText: "#ffffff", footerHeading: "#fbdcd1", announce: "#2a1a14", announceText: "#ffffff" }), navLinkActiveColor: "#a03d22", headingFont: "Space Grotesk", headingWeight: 700, bodyFont: "Work Sans", checkoutSlipBg: "#f5eeeb" } },
  ],
  "starter-expedition": [
    { id: "ridge", name: "Green and yellow", swatches: ["#15211c", "#f3f4ef", "#f7ab26"], feels: ["bold"] },
    { id: "harbour", name: "White and yellow", swatches: ["#ffffff", "#15211c", "#f7ab26"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#15211c", accent: "#8f5600", second: "#eff1ee", surface: "#eff1ee", block: "#f7ab26", muted: "#54625b", border: "#d0d7d2", button: "#15211c", buttonText: "#ffffff", hover: "#8f5600", hoverText: "#ffffff", footer: "#f7ab26", footerText: "#15211c", footerHeading: "#46330a", announce: "#15211c", announceText: "#ffffff" }), surfaceRaisedColor: "#ffffff", logoColor: "#15211c", cartDrawerMuted: "#54625b", cartDrawerSurface: "#eff1ee", cartDrawerBorder: "#d0d7d2", overlayColor: "#15211c", linkColorHover: "#15211c", navLinkActiveColor: "#15211c", checkoutSlipBg: "#f7ab26" } },
    { id: "summit", name: "Black and orange", swatches: ["#121314", "#f4f4f2", "#ff7a3d"], feels: ["bold"],
      global: { ...palette({ bg: "#121314", text: "#f4f4f2", accent: "#ff7a3d", second: "#232527", surface: "#232527", block: "#ff7a3d", muted: "#b2b4b4", border: "#404345", button: "#ff7a3d", buttonText: "#121314", hover: "#f4f4f2", hoverText: "#121314", footer: "#ff7a3d", footerText: "#121314", footerHeading: "#421703", announce: "#ff7a3d", announceText: "#121314", overlay: "#000000" }), surfaceRaisedColor: "#2c2f31", logoColor: "#f4f4f2", cartDrawerMuted: "#b2b4b4", cartDrawerSurface: "#232527", cartDrawerBorder: "#404345", navLinkActiveColor: "#ff7a3d", bandColor1: "#ff7a3d", bandColor2: "#ff7a3d", bandColor3: "#ff7a3d", bandColor4: "#ff7a3d" } },
    { id: "studio", name: "Navy and sky", swatches: ["#ffffff", "#0f2036", "#9ccbea"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#0f2036", accent: "#1d5f8f", second: "#edf2f7", surface: "#edf2f7", block: "#9ccbea", muted: "#4f6077", border: "#cfd9e4", button: "#0f2036", buttonText: "#ffffff", hover: "#1d5f8f", hoverText: "#ffffff", footer: "#0f2036", footerText: "#ffffff", footerHeading: "#b8cbe0", announce: "#9ccbea", announceText: "#0f2036" }), surfaceRaisedColor: "#ffffff", logoColor: "#0f2036", cartDrawerMuted: "#4f6077", cartDrawerSurface: "#edf2f7", cartDrawerBorder: "#cfd9e4", overlayColor: "#0f2036", linkColorHover: "#0f2036", navLinkActiveColor: "#0f2036", headingFont: "Archivo", headingWeight: 800, bodyFont: "Inter", bandColor1: "#9ccbea", bandColor2: "#9ccbea", bandColor3: "#9ccbea", bandColor4: "#9ccbea", checkoutSlipBg: "#9ccbea" } },
  ],
  "starter-ritual": [
    { id: "plum", name: "Pink", swatches: ["#ffffff", "#120a0f", "#f78ba6"], feels: ["bold", "classic"] },
    { id: "moss", name: "Mint", swatches: ["#ffffff", "#10201b", "#a9d8c9"], feels: ["calm"],
      global: { ...palette({ bg: "#ffffff", text: "#10201b", accent: "#15684f", second: "#eef3f1", surface: "#eef3f1", muted: "#53635d", border: "#cfdbd6", button: "#10201b", buttonText: "#ffffff", hover: "#15684f", hoverText: "#ffffff", footer: "#a9d8c9", footerText: "#10201b", footerHeading: "#204b3e", announce: "#a9d8c9", announceText: "#10201b" }), navLinkActiveColor: "#10201b", headingFont: "Figtree", headingWeight: 800, bodyFont: "Figtree" } },
    { id: "midnight", name: "Black", swatches: ["#151114", "#f7f1f4", "#f78ba6"], feels: ["bold"],
      global: { ...palette({ bg: "#151114", text: "#f7f1f4", accent: "#f78ba6", second: "#261f24", surface: "#261f24", muted: "#b9acb3", border: "#42373e", button: "#f7f1f4", buttonText: "#151114", hover: "#f78ba6", hoverText: "#151114", footer: "#f78ba6", footerText: "#1b1016", footerHeading: "#4c1526", announce: "#f78ba6", announceText: "#1b1016", overlay: "#000000" }), navLinkActiveColor: "#f7f1f4" } },
    { id: "apricot", name: "Yellow", swatches: ["#ffffff", "#1c1608", "#ffd23f"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#1c1608", accent: "#8a5200", second: "#f5f1e6", surface: "#f5f1e6", muted: "#665d4a", border: "#ddd5c0", button: "#1c1608", buttonText: "#ffffff", hover: "#8a5200", hoverText: "#ffffff", footer: "#ffd23f", footerText: "#1c1608", footerHeading: "#574100", announce: "#ffd23f", announceText: "#1c1608" }), navLinkActiveColor: "#1c1608" } },
  ],
  "starter-residence": [
    { id: "fern", name: "Blush", swatches: ["#ffffff", "#1b2436", "#f3c9b8"], feels: ["calm", "classic"] },
    { id: "clay", name: "Green", swatches: ["#ffffff", "#17281f", "#c4dbc8"], feels: ["calm"],
      global: { ...palette({ bg: "#ffffff", text: "#17281f", accent: "#2b5c43", second: "#eff3f0", surface: "#eff3f0", block: "#c4dbc8", muted: "#54655b", border: "#d2dcd5", button: "#17281f", buttonText: "#ffffff", hover: "#2b5c43", hoverText: "#ffffff", footer: "#1f4431", footerText: "#ffffff", footerHeading: "#c4dbc8", announce: "#c4dbc8", announceText: "#17281f" }), linkColorHover: "#17281f", navLinkActiveColor: "#17281f", checkoutSlipBg: "#c4dbc8" } },
    { id: "slate", name: "Blue", swatches: ["#ffffff", "#14213a", "#27497a"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#14213a", accent: "#27497a", second: "#eef1f6", surface: "#eef1f6", block: "#27497a", muted: "#53607a", border: "#d0d8e4", button: "#27497a", buttonText: "#ffffff", hover: "#14213a", hoverText: "#ffffff", footer: "#27497a", footerText: "#ffffff", footerHeading: "#c9d6ea", announce: "#27497a", announceText: "#ffffff" }), linkColorHover: "#27497a", navLinkActiveColor: "#27497a", headingFont: "Libre Baskerville", headingWeight: 700, bodyFont: "Source Sans 3", checkoutSlipBg: "#eef1f6" } },
    { id: "evening", name: "Dark", swatches: ["#171b22", "#f2f4f7", "#f3c9b8"], feels: ["bold"],
      global: { ...palette({ bg: "#171b22", text: "#f2f4f7", accent: "#f3c9b8", second: "#252b35", surface: "#252b35", block: "#f3c9b8", muted: "#b3bac6", border: "#414957", button: "#f2f4f7", buttonText: "#171b22", hover: "#f3c9b8", hoverText: "#171b22", footer: "#252b35", footerText: "#f2f4f7", footerHeading: "#b3bac6", announce: "#f3c9b8", announceText: "#171b22", overlay: "#000000", raised: "#2f3642" }), linkColorHover: "#f3c9b8", navLinkActiveColor: "#f3c9b8", checkoutSlipBg: "#252b35" } },
  ],
  "starter-wardrobe": [
    { id: "mono", name: "Mint", swatches: ["#ffffff", "#111111", "#97d6a8"], feels: ["bold", "classic"] },
    { id: "bone", name: "Taupe", swatches: ["#ffffff", "#111111", "#b9aca2"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#111111", accent: "#111111", second: "#efedea", surface: "#efedea", muted: "#5f5c59", border: "#d5d2ce", button: "#111111", buttonText: "#ffffff", hover: "#3d3733", hoverText: "#ffffff", footer: "#b9aca2", footerText: "#111111", footerHeading: "#3a332e", announce: "#b9aca2", announceText: "#111111" }), navLinkActiveColor: "#111111" } },
    { id: "noir", name: "Black", swatches: ["#111111", "#f5f5f5", "#97d6a8"], feels: ["bold"],
      global: { ...palette({ bg: "#111111", text: "#f5f5f5", accent: "#97d6a8", second: "#202020", surface: "#202020", muted: "#b0b0b0", border: "#3c3c3c", button: "#f5f5f5", buttonText: "#111111", hover: "#97d6a8", hoverText: "#111111", footer: "#1f1f1f", footerText: "#f5f5f5", footerHeading: "#b0b0b0", announce: "#97d6a8", announceText: "#111111", overlay: "#000000" }), navLinkActiveColor: "#f5f5f5", headingFont: "Figtree", headingWeight: 600, bodyFont: "Figtree" } },
    { id: "rouge", name: "Red", swatches: ["#ffffff", "#111111", "#c3222b"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#111111", accent: "#b01e27", second: "#f1eeec", surface: "#f1eeec", muted: "#5f5c59", border: "#d5d2ce", button: "#111111", buttonText: "#ffffff", hover: "#b01e27", hoverText: "#ffffff", footer: "#b01e27", footerText: "#ffffff", footerHeading: "#ffd9db", announce: "#b01e27", announceText: "#ffffff" }), navLinkActiveColor: "#111111" } },
  ],
  "starter-toolroom": [
    { id: "amber", name: "Lilac", swatches: ["#ffffff", "#14281c", "#c5b3f2"], feels: ["bold", "classic"] },
    { id: "daylight", name: "Yellow", swatches: ["#ffffff", "#1f2411", "#f3dc5a"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#1f2411", accent: "#5d5e14", second: "#f4f4ec", surface: "#f4f4ec", block: "#f3dc5a", muted: "#5b6149", border: "#d9dbc8", button: "#1f2411", buttonText: "#ffffff", hover: "#5d5e14", hoverText: "#ffffff", footer: "#1f2411", footerText: "#ffffff", footerHeading: "#c9cdb2", announce: "#f3dc5a", announceText: "#1f2411" }), linkColorHover: "#1f2411", navLinkActiveColor: "#1f2411", bandColor1: "#f3dc5a", bandColor2: "#f4f4ec", bandColor3: "#f3dc5a", bandColor4: "#f4f4ec" } },
    { id: "cobalt", name: "Green", swatches: ["#ffffff", "#14281c", "#1f5a37"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#14281c", accent: "#1f5a37", second: "#eef3ee", surface: "#eef3ee", block: "#1f5a37", muted: "#53645a", border: "#d0dad2", button: "#1f5a37", buttonText: "#ffffff", hover: "#14281c", hoverText: "#ffffff", footer: "#1f5a37", footerText: "#ffffff", footerHeading: "#c6dccd", announce: "#1f5a37", announceText: "#ffffff" }), linkColorHover: "#1f5a37", navLinkActiveColor: "#1f5a37", headingFont: "Libre Baskerville", headingWeight: 700, bodyFont: "Figtree", bandColor1: "#1f5a37", bandColor2: "#eef3ee", bandColor3: "#1f5a37", bandColor4: "#eef3ee" } },
    { id: "ember", name: "Black", swatches: ["#141715", "#f3f5f1", "#c5b3f2"], feels: ["bold"],
      global: { ...palette({ bg: "#141715", text: "#f3f5f1", accent: "#c5b3f2", second: "#232825", surface: "#232825", block: "#c5b3f2", muted: "#b1b9b3", border: "#3f4742", button: "#f3f5f1", buttonText: "#141715", hover: "#c5b3f2", hoverText: "#141715", footer: "#232825", footerText: "#f3f5f1", footerHeading: "#b1b9b3", announce: "#c5b3f2", announceText: "#141715", overlay: "#000000", raised: "#2c322e" }), cartDrawerSurface: "#232825", cartDrawerBorder: "#3f4742", linkColorHover: "#f3f5f1", navLinkActiveColor: "#f3f5f1", bandColor1: "#c5b3f2", bandColor2: "#232825", bandColor3: "#c5b3f2", bandColor4: "#232825" } },
  ],
  "starter-mural": [
    { id: "red", name: "Red", swatches: ["#e4e5e4", "#131415", "#a2341d"], feels: ["bold", "classic"] },
    { id: "blue", name: "Blue", swatches: ["#ffffff", "#101a3a", "#1f45c7"], feels: ["bold", "calm"],
      global: { successColor: "#185a3e", warningColor: "#6b5315", dangerColor: "#a2341d", ...palette({ bg: "#ffffff", text: "#101a3a", accent: "#1f45c7", second: "#e9ecf4", surface: "#e9ecf4", muted: "#4c5571", border: "#101a3a", button: "#1f45c7", buttonText: "#ffffff", hover: "#101a3a", hoverText: "#ffffff", footer: "#1f45c7", footerText: "#ffffff", footerHeading: "#dfe3ea", announce: "#101a3a", announceText: "#ffffff" }), navLinkActiveColor: "#101a3a", wallLargeColor: "#1f45c7", wallWordsColor: "#101a3a", headerLineColor: "#101a3a" } },
    { id: "green", name: "Green", swatches: ["#e6eae2", "#14231b", "#1d6040"], feels: ["calm", "classic"],
      global: { successColor: "#185a3e", warningColor: "#6b5315", dangerColor: "#a2341d", ...palette({ bg: "#e6eae2", text: "#14231b", accent: "#1d6040", second: "#d8dfd3", surface: "#d8dfd3", muted: "#48574e", border: "#14231b", button: "#1d6040", buttonText: "#ffffff", hover: "#14231b", hoverText: "#ffffff", footer: "#14231b", footerText: "#ffffff", footerHeading: "#dfe3ea", announce: "#14231b", announceText: "#ffffff" }), navLinkActiveColor: "#14231b", wallLargeColor: "#1d6040", wallWordsColor: "#14231b", headerLineColor: "#14231b" } },
    { id: "pink", name: "Pink", swatches: ["#f6dfe0", "#2a1015", "#a81f3c"], feels: ["bold"],
      global: { successColor: "#185a3e", warningColor: "#6b5315", dangerColor: "#a2341d", ...palette({ bg: "#f6dfe0", text: "#2a1015", accent: "#a81f3c", second: "#efcfd2", surface: "#efcfd2", muted: "#67444a", border: "#2a1015", button: "#a81f3c", buttonText: "#ffffff", hover: "#2a1015", hoverText: "#ffffff", footer: "#a81f3c", footerText: "#ffffff", footerHeading: "#dfe3ea", announce: "#2a1015", announceText: "#ffffff" }), navLinkActiveColor: "#2a1015", headingFont: "Anton", headingWeight: 400, pageTitleWeight: "400", wordmarkWeight: 400, wallLargeColor: "#a81f3c", wallWordsColor: "#2a1015", headerLineColor: "#2a1015" } },
  ],
  "starter-spectrum": [
    { id: "candy", name: "Candy", swatches: ["#fdfcfa", "#1b1a18", "#ffb27a"], feels: ["bold"] },
    { id: "mineral", name: "Mineral", swatches: ["#fbfcfa", "#17231d", "#b9d8c2"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#fbfcfa", text: "#17231d", accent: "#17231d", second: "#eff2ee", surface: "#eff2ee", muted: "#54605a", border: "#d3dad4", button: "#17231d", buttonText: "#fbfcfa", hover: "#33443b", hoverText: "#fbfcfa", footer: "#fbfcfa", footerText: "#17231d", footerHeading: "#54605a" }), badgeBgPrimary: "#17231d", badgeTextPrimary: "#ffffff", badgeBgSecondary: "#eff2ee", badgeTextSecondary: "#17231d", cartDrawerSurface: "#eff2ee", cartDrawerBorder: "#d3dad4", cartDrawerEdgeColor: "#d3dad4", pdpPanelBorderColor: "#d3dad4", navLinkActiveColor: "#17231d", bandColor1: "#b9d8c2", bandColor2: "#e8d3a2", bandColor3: "#b8cbe8", bandColor4: "#e6b9a6", headingFont: "Figtree", headingWeight: 700, bodyFont: "Figtree" } },
    { id: "citrus", name: "Citrus", swatches: ["#ffffff", "#1d1b10", "#ffd84d"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#1d1b10", accent: "#1d1b10", second: "#f4f3ec", surface: "#f4f3ec", muted: "#5f5c4c", border: "#dcd9ca", button: "#1d1b10", buttonText: "#ffffff", hover: "#3a3724", hoverText: "#ffffff", footer: "#ffffff", footerText: "#1d1b10", footerHeading: "#5f5c4c" }), badgeBgPrimary: "#1d1b10", badgeTextPrimary: "#ffffff", badgeBgSecondary: "#f4f3ec", badgeTextSecondary: "#1d1b10", cartDrawerSurface: "#f4f3ec", cartDrawerBorder: "#dcd9ca", cartDrawerEdgeColor: "#dcd9ca", pdpPanelBorderColor: "#dcd9ca", navLinkActiveColor: "#1d1b10", bandColor1: "#ffd84d", bandColor2: "#b7e08a", bandColor3: "#ffab8f", bandColor4: "#9fdcec" } },
    { id: "night", name: "Night", swatches: ["#161513", "#f7f4ee", "#ff9f6b"], feels: ["bold"],
      global: { ...palette({ bg: "#161513", text: "#f7f4ee", accent: "#f7f4ee", second: "#262421", surface: "#262421", muted: "#b8b3a9", border: "#45413b", button: "#f7f4ee", buttonText: "#161513", hover: "#d8d3c8", hoverText: "#161513", footer: "#161513", footerText: "#f7f4ee", footerHeading: "#b8b3a9", overlay: "#000000", raised: "#2f2c28" }), badgeBgPrimary: "#f7f4ee", badgeTextPrimary: "#161513", badgeBgSecondary: "#262421", badgeTextSecondary: "#f7f4ee", cartDrawerSurface: "#262421", cartDrawerBorder: "#45413b", cartDrawerEdgeColor: "#45413b", pdpPanelBorderColor: "#45413b", navLinkActiveColor: "#f7f4ee", bandColor1: "#ff9f6b", bandColor2: "#8fb4ff", bandColor3: "#ffd75e", bandColor4: "#ff9db4" } },
  ],
  "starter-roster": [
    { id: "red", name: "Red", swatches: ["#b3241a", "#fff4e0", "#ffd25e"], feels: ["bold"] },
    { id: "blue", name: "Blue", swatches: ["#17408b", "#eef4ff", "#ffc2cf"], feels: ["bold", "calm"],
      global: { ...palette({ bg: "#17408b", text: "#eef4ff", accent: "#ffc2cf", second: "#123471", surface: "#123471", muted: "#d3e0fb", border: "#5b7dc0", button: "#ffc2cf", buttonText: "#4a0f22", hover: "#ffd6df", hoverText: "#4a0f22", footer: "#17408b", footerText: "#eef4ff", footerHeading: "#d3e0fb", overlay: "#081a3d" }), badgeBgPrimary: "#ffc2cf", badgeTextPrimary: "#4a0f22", badgeBgSecondary: "#123471", badgeTextSecondary: "#eef4ff", cartDrawerSurface: "#123471", cartDrawerBorder: "#5b7dc0", cartDrawerEdgeColor: "#5b7dc0", pdpPanelBorderColor: "#5b7dc0", navLinkActiveColor: "#eef4ff", pdpChipActiveBg: "#4a0f22", pdpChipActiveText: "#ffc2cf", lowInventoryColor: "#ffc2cf", bandColor1: "#dbe6fb", bandColor2: "#ffc2cf", bandColor3: "#ffd98a", bandColor4: "#b4d2f2" },
      sections: { MulticolumnSection: { bgColor: "#ffc2cf", headingColor: "#4a0f22", bodyColor: "#4a0f22" } } },
    { id: "green", name: "Green", swatches: ["#1f5a3c", "#f6f7e6", "#f3c64f"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#1f5a3c", text: "#f6f7e6", accent: "#f3c64f", second: "#184930", surface: "#184930", muted: "#d9e6cf", border: "#5f9076", button: "#f3c64f", buttonText: "#3a2703", hover: "#f7d67c", hoverText: "#3a2703", footer: "#1f5a3c", footerText: "#f6f7e6", footerHeading: "#d9e6cf", overlay: "#0a2316" }), badgeBgPrimary: "#f3c64f", badgeTextPrimary: "#3a2703", badgeBgSecondary: "#184930", badgeTextSecondary: "#f6f7e6", cartDrawerSurface: "#184930", cartDrawerBorder: "#5f9076", cartDrawerEdgeColor: "#5f9076", pdpPanelBorderColor: "#5f9076", navLinkActiveColor: "#f6f7e6", pdpChipActiveBg: "#3a2703", pdpChipActiveText: "#f3c64f", lowInventoryColor: "#f3c64f", bandColor1: "#e9edcf", bandColor2: "#f3c64f", bandColor3: "#e9a25a", bandColor4: "#b7d6a6" },
      sections: { MulticolumnSection: { bgColor: "#f3c64f", headingColor: "#3a2703", bodyColor: "#3a2703" } } },
    { id: "cream", name: "Cream", swatches: ["#fbf3e2", "#2b1a10", "#b3271b"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#fbf3e2", text: "#2b1a10", accent: "#b3271b", second: "#f1e5cc", surface: "#f1e5cc", muted: "#67513f", border: "#2b1a10", button: "#b3271b", buttonText: "#ffffff", hover: "#8f1e14", hoverText: "#ffffff", footer: "#fbf3e2", footerText: "#2b1a10", footerHeading: "#67513f", overlay: "#2b1a10" }), badgeBgPrimary: "#b3271b", badgeTextPrimary: "#ffffff", badgeBgSecondary: "#f1e5cc", badgeTextSecondary: "#2b1a10", cartDrawerSurface: "#f1e5cc", cartDrawerBorder: "#2b1a10", cartDrawerEdgeColor: "#2b1a10", pdpPanelBorderColor: "#2b1a10", navLinkActiveColor: "#2b1a10", pdpChipActiveBg: "#ffffff", pdpChipActiveText: "#b3271b", lowInventoryColor: "#8a2a12", bandColor1: "#f0b7a2", bandColor2: "#f0c36c", bandColor3: "#dccf9d", bandColor4: "#e3a884", headingFont: "DM Serif Display", headingWeight: 400, bodyFont: "DM Sans" },
      sections: { MulticolumnSection: { bgColor: "#b3271b", headingColor: "#ffffff", bodyColor: "#ffffff" } } },
  ],
  "starter-tableau": [
    { id: "pastel", name: "Pastel", swatches: ["#fdfdfb", "#1b2436", "#a9c7e8"], feels: ["calm"] },
    { id: "clay", name: "Clay", swatches: ["#fdfbf8", "#2b1d16", "#e3a587"], feels: ["classic", "calm"],
      global: { ...palette({ bg: "#fdfbf8", text: "#2b1d16", accent: "#2b1d16", second: "#f3ede6", surface: "#f3ede6", muted: "#6b584d", border: "#ddd1c6", button: "#2b1d16", buttonText: "#fdfbf8", hover: "#4a342a", hoverText: "#fdfbf8", footer: "#2b1d16", footerText: "#ffffff", footerHeading: "#dccfc6" }), badgeBgPrimary: "#2b1d16", badgeTextPrimary: "#ffffff", badgeBgSecondary: "#f3ede6", badgeTextSecondary: "#2b1d16", cartDrawerSurface: "#f3ede6", cartDrawerBorder: "#ddd1c6", cartDrawerEdgeColor: "#ddd1c6", pdpPanelBorderColor: "#ddd1c6", navLinkActiveColor: "#2b1d16", bandColor1: "#e3a587", bandColor2: "#d9c3a0", bandColor3: "#cdb6a8", bandColor4: "#b9c1a2", roomFloorColor: "#8d5b3f", headingFont: "Manrope", headingWeight: 600, bodyFont: "Manrope" } },
    { id: "mint", name: "Mint", swatches: ["#fcfefd", "#16302b", "#bfe0d2"], feels: ["calm", "bold"],
      global: { ...palette({ bg: "#fcfefd", text: "#16302b", accent: "#16302b", second: "#ebf2ef", surface: "#ebf2ef", muted: "#4e655f", border: "#cfdcd7", button: "#16302b", buttonText: "#fcfefd", hover: "#2b4c45", hoverText: "#fcfefd", footer: "#16302b", footerText: "#ffffff", footerHeading: "#c5d8d1" }), badgeBgPrimary: "#16302b", badgeTextPrimary: "#ffffff", badgeBgSecondary: "#ebf2ef", badgeTextSecondary: "#16302b", cartDrawerSurface: "#ebf2ef", cartDrawerBorder: "#cfdcd7", cartDrawerEdgeColor: "#cfdcd7", pdpPanelBorderColor: "#cfdcd7", navLinkActiveColor: "#16302b", bandColor1: "#bfe0d2", bandColor2: "#f4d7a6", bandColor3: "#d6c8ea", bandColor4: "#f3bfc4", roomFloorColor: "#b98e62" } },
    { id: "evening", name: "Evening", swatches: ["#14181f", "#f2f4f7", "#3f5a7a"], feels: ["bold"],
      global: { ...palette({ bg: "#14181f", text: "#f2f4f7", accent: "#f2f4f7", second: "#222833", surface: "#222833", muted: "#aeb7c5", border: "#3d4657", button: "#f2f4f7", buttonText: "#14181f", hover: "#cdd4df", hoverText: "#14181f", footer: "#0c0f14", footerText: "#f2f4f7", footerHeading: "#aeb7c5", overlay: "#000000", raised: "#2b3240" }), badgeBgPrimary: "#f2f4f7", badgeTextPrimary: "#14181f", badgeBgSecondary: "#222833", badgeTextSecondary: "#f2f4f7", cartDrawerSurface: "#222833", cartDrawerBorder: "#3d4657", cartDrawerEdgeColor: "#3d4657", pdpPanelBorderColor: "#3d4657", navLinkActiveColor: "#f2f4f7", bandColor1: "#3f5a7a", bandColor2: "#4b6547", bandColor3: "#8a4d39", bandColor4: "#735a1c", roomFloorColor: "#2a2320" } },
  ],
  "starter-duo": [
    { id: "forest", name: "Forest", swatches: ["#fefefe", "#1c2523", "#2a5f55"], feels: ["calm", "classic"] },
    { id: "cobalt", name: "Cobalt", swatches: ["#ffffff", "#101a3a", "#1f45c7"], feels: ["bold"],
      global: { ...palette({ bg: "#ffffff", text: "#101a3a", accent: "#101a3a", second: "#eceff6", surface: "#eceff6", muted: "#4c5571", border: "#101a3a", button: "#101a3a", buttonText: "#ffffff", hover: "#2b3866", hoverText: "#ffffff", footer: "#101a3a", footerText: "#ffffff", footerHeading: "#d5dbea" }), badgeBgPrimary: "#101a3a", badgeTextPrimary: "#ffffff", badgeBgSecondary: "#eceff6", badgeTextSecondary: "#101a3a", cartDrawerSurface: "#eceff6", cartDrawerBorder: "#101a3a", cartDrawerEdgeColor: "#101a3a", pdpPanelBorderColor: "#101a3a", navLinkActiveColor: "#101a3a", bandColor1: "#ffd0b0", bandColor2: "#c9e4c5", bandColor3: "#f7c8d8", bandColor4: "#1f45c7", pdpChipActiveBg: "#ffffff", pdpChipActiveText: "#101a3a" } },
    { id: "plum", name: "Plum", swatches: ["#fffdfd", "#2a1020", "#5a2144"], feels: ["classic", "bold"],
      global: { ...palette({ bg: "#fffdfd", text: "#2a1020", accent: "#2a1020", second: "#f4ecf0", surface: "#f4ecf0", muted: "#67505d", border: "#2a1020", button: "#2a1020", buttonText: "#fffdfd", hover: "#4a2239", hoverText: "#fffdfd", footer: "#2a1020", footerText: "#ffffff", footerHeading: "#e6d5de" }), badgeBgPrimary: "#2a1020", badgeTextPrimary: "#fffdfd", badgeBgSecondary: "#f4ecf0", badgeTextSecondary: "#2a1020", cartDrawerSurface: "#f4ecf0", cartDrawerBorder: "#2a1020", cartDrawerEdgeColor: "#2a1020", pdpPanelBorderColor: "#2a1020", navLinkActiveColor: "#2a1020", bandColor1: "#f4c95d", bandColor2: "#bcd3e6", bandColor3: "#e9b7a5", bandColor4: "#5a2144", pdpChipActiveBg: "#fffdfd", pdpChipActiveText: "#2a1020", headingFont: "Hanken Grotesk", headingWeight: 600, bodyFont: "Hanken Grotesk" } },
    { id: "night", name: "Night", swatches: ["#161a19", "#f1f4f2", "#3d7a6d"], feels: ["bold"],
      global: { ...palette({ bg: "#161a19", text: "#f1f4f2", accent: "#f1f4f2", second: "#252b29", surface: "#252b29", muted: "#aeb8b4", border: "#f1f4f2", button: "#f1f4f2", buttonText: "#161a19", hover: "#cfd6d3", hoverText: "#161a19", footer: "#0c0f0e", footerText: "#ffffff", footerHeading: "#aeb8b4", overlay: "#000000", raised: "#2e3532" }), badgeBgPrimary: "#f1f4f2", badgeTextPrimary: "#161a19", badgeBgSecondary: "#252b29", badgeTextSecondary: "#f1f4f2", cartDrawerSurface: "#252b29", cartDrawerBorder: "#f1f4f2", cartDrawerEdgeColor: "#f1f4f2", pdpPanelBorderColor: "#f1f4f2", navLinkActiveColor: "#f1f4f2", bandColor1: "#8fb0e6", bandColor2: "#e0a68f", bandColor3: "#e5bf45", bandColor4: "#2f6659", pdpChipActiveBg: "#161a19", pdpChipActiveText: "#f1f4f2" } },
  ],
  "starter-photobooks": [
    { id: "orange", name: "Orange", swatches: ["#ffffff", "#1b1a17", "#f0682f"], feels: ["bold", "classic"] },
    { id: "blue", name: "Blue", swatches: ["#ffffff", "#14181f", "#1f47c4"], feels: ["bold", "calm"],
      global: { ...palette({ bg: "#ffffff", text: "#14181f", accent: "#1f47c4", second: "#eaecf0", surface: "#eaecf0", muted: "#5b6270", border: "#d3d7df", button: "#1f47c4", buttonText: "#ffffff", hover: "#14181f", hoverText: "#ffffff", footer: "#1f47c4", footerText: "#ffffff", footerHeading: "#dbe3ff", announce: "#1f47c4", announceText: "#ffffff" }), wordmarkMarkColor: "#1f47c4", navLinkActiveColor: "#14181f", pdpChipBorderColor: "#c3c8d2", pdpChipActiveBg: "#ffffff", pdpChipActiveText: "#14181f", pdpChipTextColor: "#14181f" } },
    { id: "pink", name: "Pink", swatches: ["#fffdfb", "#241519", "#f4a6b8"], feels: ["calm"],
      global: { ...palette({ bg: "#fffdfb", text: "#241519", accent: "#b03a5a", second: "#f2ebe9", surface: "#f2ebe9", muted: "#6d5b5f", border: "#e0d5d3", button: "#241519", buttonText: "#ffffff", hover: "#5b2b38", hoverText: "#ffffff", footer: "#f4a6b8", footerText: "#241519", footerHeading: "#4a2630", announce: "#f4a6b8", announceText: "#241519" }), wordmarkMarkColor: "#d9607c", linkColorHover: "#241519", navLinkActiveColor: "#241519", pdpChipBorderColor: "#cdbfbf", pdpChipActiveBg: "#fffdfb", pdpChipActiveText: "#241519", pdpChipTextColor: "#241519" } },
    { id: "black", name: "Black", swatches: ["#141413", "#f3f1ec", "#f0682f"], feels: ["bold"],
      global: { ...palette({ bg: "#141413", text: "#f3f1ec", accent: "#f0682f", second: "#242321", surface: "#242321", muted: "#b3afa6", border: "#403e3a", button: "#f0682f", buttonText: "#141413", hover: "#ff7f49", hoverText: "#141413", footer: "#f0682f", footerText: "#141413", footerHeading: "#2b1509", announce: "#f0682f", announceText: "#141413", overlay: "#000000", raised: "#2c2a28" }), headingFont: "Libre Franklin", headingWeight: 600, bodyFont: "Libre Franklin", wordmarkMarkColor: "#f0682f", linkColorHover: "#f3f1ec", navLinkActiveColor: "#f3f1ec", pdpChipBorderColor: "#55524c", pdpChipActiveBg: "#141413", pdpChipActiveText: "#f3f1ec", pdpChipTextColor: "#f3f1ec" } },
  ],
  "starter-riso": [
    { id: "black", name: "Black", swatches: ["#000000", "#ffffff", "#e8402a"], feels: ["bold"] },
    { id: "cream", name: "Cream", swatches: ["#faf6ec", "#100f0d", "#e8402a"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#faf6ec", text: "#100f0d", accent: "#b4271a", second: "#f0e9da", surface: "#f0e9da", raised: "#ffffff", muted: "#5f5950", border: "#8f8778", button: "#c62a1b", buttonText: "#ffffff", hover: "#100f0d", hoverText: "#ffffff", footer: "#100f0d", footerText: "#faf6ec", footerHeading: "#cfc8b9", announce: "#100f0d", announceText: "#faf6ec" }), risoOutlineColor: "#100f0d", risoShadowColor: "#1b3fe0", focusRingColor: "#1b3fe0", badgeBgSecondary: "#1b3fe0", badgeTextSecondary: "#ffffff", cartDrawerSurface: "#f0e9da", cartDrawerBorder: "#100f0d", navLinkActiveColor: "#100f0d" } },
    { id: "blue", name: "Blue", swatches: ["#1c37c8", "#ffffff", "#ffc93c"], feels: ["bold"],
      global: { ...palette({ bg: "#1c37c8", text: "#ffffff", accent: "#ffc93c", second: "#142a9e", surface: "#142a9e", raised: "#142a9e", muted: "#d5dbfa", border: "#6f83ea", button: "#ffffff", buttonText: "#100f0d", hover: "#f7a6bd", hoverText: "#100f0d", footer: "#ffc93c", footerText: "#100f0d", footerHeading: "#100f0d", announce: "#ffc93c", announceText: "#100f0d", overlay: "#000000" }), warningColor: "#ffc93c", lowInventoryColor: "#ffc93c", badgeBgPrimary: "#ffc93c", badgeTextPrimary: "#100f0d", risoShadowColor: "#ffc93c", focusRingColor: "#ffffff", cartDrawerSurface: "#142a9e", cartDrawerBorder: "#ffffff", navLinkActiveColor: "#ffffff" },
      sections: { MarqueeSection: { background: "#f7a6bd" } } },
    { id: "pink", name: "Pink", swatches: ["#f9b4c8", "#100f0d", "#1b3fe0"], feels: ["bold"],
      global: { ...palette({ bg: "#f9b4c8", text: "#100f0d", accent: "#1430b8", second: "#fde3ea", surface: "#fde3ea", raised: "#ffffff", muted: "#4d3038", border: "#8f5868", button: "#1b3fe0", buttonText: "#ffffff", hover: "#100f0d", hoverText: "#ffffff", footer: "#1b3fe0", footerText: "#ffffff", footerHeading: "#ffffff", announce: "#1b3fe0", announceText: "#ffffff", overlay: "#ffffff" }), headingFont: "Bebas Neue", navFont: "Bebas Neue", badgeBgPrimary: "#1b3fe0", badgeTextPrimary: "#ffffff", risoOutlineColor: "#100f0d", risoShadowColor: "#1b3fe0", focusRingColor: "#1b3fe0", warningColor: "#5e4508", lowInventoryColor: "#5e4508", cartDrawerSurface: "#fde3ea", cartDrawerBorder: "#100f0d", navLinkActiveColor: "#100f0d" } },
  ],
  "starter-denim": [
    { id: "indigo", name: "Indigo", swatches: ["#f1f2f6", "#14233a", "#d99a4e"], feels: ["calm", "bold"] },
    { id: "leather", name: "Brown", swatches: ["#ffffff", "#211a16", "#6b3a1c"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#211a16", accent: "#6b3a1c", second: "#ebe8e5", surface: "#ebe8e5", muted: "#635852", border: "#d9d3ce", button: "#6b3a1c", buttonText: "#ffffff", hover: "#211a16", hoverText: "#ffffff", footer: "#211a16", footerText: "#ffffff", footerHeading: "#d9cfc8", announce: "#6b3a1c", announceText: "#ffffff" }), headingFont: "Bitter", bodyFont: "Hanken Grotesk", navLinkActiveColor: "#211a16", pdpChipTextColor: "#211a16", pdpChipBorderColor: "#cfc7c1", footerPhotoShade: 84 },
      sections: { ImageWithTextSection: { panelColor: "#6b3a1c" } } },
    { id: "forest", name: "Green", swatches: ["#f0f3f0", "#17271e", "#24523a"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#f0f3f0", text: "#17271e", accent: "#24523a", second: "#dee4df", surface: "#dee4df", muted: "#4f6056", border: "#cbd4cd", button: "#17271e", buttonText: "#ffffff", hover: "#24523a", hoverText: "#ffffff", footer: "#12241a", footerText: "#ffffff", footerHeading: "#cddbd2", announce: "#17271e", announceText: "#ffffff" }), navLinkActiveColor: "#17271e", pdpChipTextColor: "#17271e", pdpChipBorderColor: "#c1ccc4", footerPhotoShade: 84 },
      sections: { ImageWithTextSection: { panelColor: "#17271e" } } },
    { id: "black", name: "Black", swatches: ["#111317", "#f0f2f6", "#e0a55b"], feels: ["bold"],
      global: { ...palette({ bg: "#111317", text: "#f7f8fb", accent: "#e0a55b", second: "#23262c", surface: "#23262c", muted: "#aeb4bf", border: "#3e434c", button: "#f0f2f6", buttonText: "#15171b", hover: "#e0a55b", hoverText: "#15171b", footer: "#0b0c0f", footerText: "#f0f2f6", footerHeading: "#b9bfca", announce: "#e0a55b", announceText: "#15171b", overlay: "#000000", raised: "#2c3037" }), navLinkActiveColor: "#f0f2f6", pdpChipBg: "#23262c", pdpChipTextColor: "#f0f2f6", pdpChipBorderColor: "#4b515c", footerPhotoShade: 74, transparentHeader: false },
      sections: { ImageWithTextSection: { panelColor: "#23262c" }, ContactFormSection: { fieldColor: "#23262c" } } },
  ],
  "starter-homeware": [
    { id: "wine", name: "Wine", swatches: ["#ffffff", "#1f1613", "#4d1812"], feels: ["calm", "classic"] },
    { id: "olive", name: "Olive", swatches: ["#ffffff", "#1a1d14", "#39401f"], feels: ["calm"],
      global: { ...palette({ bg: "#ffffff", text: "#1a1d14", accent: "#39401f", second: "#eae9e0", surface: "#eae9e0", muted: "#5f6253", border: "#d8d8cb", button: "#39401f", buttonText: "#ffffff", hover: "#1a1d14", hoverText: "#ffffff", footer: "#39401f", footerText: "#f3f2e6", footerHeading: "#cfd0b8", announce: "#39401f", announceText: "#ffffff" }), navLinkActiveColor: "#1a1d14", headingFont: "Newsreader", headingWeight: 400, bodyFont: "Albert Sans" } },
    { id: "harbour", name: "Blue", swatches: ["#ffffff", "#141a22", "#1b3550"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#141a22", accent: "#1b3550", second: "#e8eaec", surface: "#e8eaec", muted: "#56606b", border: "#d3d8dd", button: "#1b3550", buttonText: "#ffffff", hover: "#141a22", hoverText: "#ffffff", footer: "#1b3550", footerText: "#eef3f7", footerHeading: "#bccbd8", announce: "#1b3550", announceText: "#ffffff" }), navLinkActiveColor: "#141a22" } },
    { id: "night", name: "Dark", swatches: ["#191412", "#f4eee9", "#d9a08f"], feels: ["bold"],
      global: { ...palette({ bg: "#191412", text: "#f4eee9", accent: "#d9a08f", second: "#28211e", surface: "#28211e", muted: "#b9aca4", border: "#463c37", button: "#d9a08f", buttonText: "#191412", hover: "#f4eee9", hoverText: "#191412", footer: "#3a1611", footerText: "#f4eee9", footerHeading: "#c9b8ad", announce: "#d9a08f", announceText: "#191412", overlay: "#000000", raised: "#302824" }), navLinkActiveColor: "#f4eee9" } },
  ],
  "starter-commission": [
    { id: "walnut", name: "Green", swatches: ["#eeeef0", "#1d1b19", "#23523f"], feels: ["classic", "calm"] },
    { id: "espresso", name: "Charcoal", swatches: ["#1c1b1a", "#f1f0ee", "#e0b27a"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#1c1b1a", text: "#f1f0ee", accent: "#e0b27a", second: "#2a2927", surface: "#2a2927", muted: "#b7b4af", border: "#454340", button: "#e0b27a", buttonText: "#1c1b1a", hover: "#f1f0ee", hoverText: "#1c1b1a", footer: "#111010", footerText: "#f1f0ee", footerHeading: "#b7b4af", announce: "#e0b27a", announceText: "#1c1b1a", overlay: "#000000" }), navLinkActiveColor: "#e0b27a" } },
    { id: "chalk", name: "White", swatches: ["#ffffff", "#191b1e", "#2d4a63"], feels: ["calm"],
      global: { ...palette({ bg: "#ffffff", text: "#191b1e", accent: "#2d4a63", second: "#f0f1f3", surface: "#f0f1f3", muted: "#565b61", border: "#d3d6da", button: "#191b1e", buttonText: "#ffffff", hover: "#2d4a63", hoverText: "#ffffff", footer: "#f0f1f3", footerText: "#191b1e", footerHeading: "#565b61", announce: "#191b1e", announceText: "#ffffff" }), navLinkActiveColor: "#2d4a63", headingFont: "Playfair Display", headingWeight: 500, bodyFont: "Manrope" } },
    { id: "cedar", name: "Rust", swatches: ["#eeeef0", "#1f1916", "#8f3b1f"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#eeeef0", text: "#1f1916", accent: "#8f3b1f", second: "#e2e2e5", surface: "#e2e2e5", muted: "#5c5552", border: "#cbcbd0", button: "#8f3b1f", buttonText: "#ffffff", hover: "#1f1916", hoverText: "#ffffff", footer: "#8f3b1f", footerText: "#ffffff", footerHeading: "#f8d8cc", announce: "#8f3b1f", announceText: "#ffffff" }), navLinkActiveColor: "#8f3b1f" } },
  ],
};

/** The made websites' colour versions: their "saved" and "something went wrong" words follow the paper too. */
for (const id of ["juniper-slow-season", "juniper-catalogue", "starter-larder", "aurel-editorial", "starter-gallery", "starter-warehouse", "starter-expedition", "starter-ritual", "starter-residence", "starter-wardrobe", "starter-toolroom", "starter-salon", "starter-workshop", "starter-commission", "starter-homeware", "starter-denim", "starter-riso", "starter-mural", "starter-spectrum", "starter-roster", "starter-tableau", "starter-duo"]) {
  for (const style of STARTER_STYLES[id]) if (style.global) style.global = { ...statusColours(style.global.backgroundColor), ...style.global };
}

/** Spectrum's small pages each stand on one of the four colours, so in another style they take that style's. */
for (const style of STARTER_STYLES["starter-spectrum"].slice(1)) {
  const g: any = style.global, own = (THEME_LIBRARY as any[]).find((t) => t.id === "starter-spectrum").global;
  for (const page of ["accountPage", "trackingPage", "wishlistPage", "page404"]) {
    const n = [1, 2, 3, 4].find((i) => own[`bandColor${i}`] === own[page].pageOwnColours.background) || 1;
    g[page] = { ...own[page], pageOwnColours: { ...own[page].pageOwnColours, background: g[`bandColor${n}`] } };
  }
}

/** Every starter also comes in the shared colour themes, after its own styles. */
for (const [id, styles] of Object.entries(STARTER_STYLES)) {
  const starter = (THEME_LIBRARY as any[]).find((t) => t.id === id);
  if (starter) styles.push(...COLOUR_THEMES.map((c) => themeStyle(starter, c)));
}

/** A starter's styles, its own first; empty for a look that has none. */
export const stylesFor = (id: string | undefined): StarterStyle[] => (id && STARTER_STYLES[id]) || [];

/**
 * The starter in one of its styles: the style's keys over its look, its section patches over its sections. The first
 * style (or an unknown one) gives the starter unchanged. The result keeps the starter's id and remembers `styleId`, so
 * Studio can tell an update to the starter from the style's own colours (themeSwitch `updatedTheme`).
 */
export function withStyle<T>(theme: T, styleId?: string | null): T {
  const t = theme as any;
  const styles = stylesFor(t?.id);
  const style = styles.find((s) => s.id === styleId);
  if (!style || style === styles[0]) return theme;
  const patch = style.sections || {};
  const recoloured = (pages: Record<string, any[]>) => Object.fromEntries(Object.entries(pages).map(([page, list]) => [page, Array.isArray(list)
    ? (style.recolour ? recolourSections(list, style.recolour) : list).map((s: any) => (patch[s?.type] ? { ...s, settings: { ...(s.settings || {}), ...patch[s.type] } } : s))
    : list]));
  const sections = recoloured(t.content?.sections || {});
  const bookings = t.content?.bookings ? { bookings: { ...t.content.bookings, sections: recoloured(t.content.bookings.sections) } } : {};
  // The look's Website font (`font`) wins over Body font on the shop, so a style that brings its own body font moves
  // the Website font with it; otherwise the style's body font never shows.
  const bodyFont = (style.global as any)?.bodyFont;
  return {
    ...t,
    ...(bodyFont ? { font: bodyFont } : {}),
    styleId: style.id,
    styleName: style.name,
    global: { ...(t.global || {}), ...(style.global || {}) },
    content: t.content ? { ...t.content, sections, ...bookings } : t.content,
  } as T;
}

/** Every starter in every style but its own, for the theme checks (id `starter/style`). */
export const STYLED_LOOKS: any[] = Object.keys(STARTER_STYLES).flatMap((id) => {
  const theme = (THEME_LIBRARY as any[]).find((t) => t.id === id);
  return theme ? stylesFor(id).slice(1).map((s) => ({ ...withStyle(theme, s.id), name: `${theme.name} ${s.name}`, checkId: `${id}/${s.id}` })) : [];
});

/** "Aurel Pink" for a starter in one of its styles, else the starter's own name. */
export const styledName = (theme: any): string => (theme?.styleName ? `${theme.name} ${theme.styleName}` : String(theme?.name || ""));
