// Named styles for starters (24 November 2026, next starters plan phase 2). Every starter comes in three styles: the
// same layout with its own colours and fonts, for example Aurel Amber, Aurel Pink and Aurel Black. The first style is
// the starter as it ships; the others lay their `global` keys over the starter's look and their `sections` patches over
// the settings of every section of that type the starter brings (bands with their own colour, like Slow Season's).
//
// A style only sets keys Studio can change, so the owner can edit every part afterwards; the theme checks run on every
// style (`STYLED_LOOKS`). Picking a style is the same one-undo step as trying a starter. The control room can hide a
// style from shops (`platform/starters`, `hiddenStyles`).
import { statusColours } from "./starterMaker/starterMaker";
import { THEME_LIBRARY } from "./themeLibrary";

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
  linkColorHover: p.accent, surfaceRaisedColor: p.raised || p.surface, logoColor: p.text, cartDrawerMuted: p.muted,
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
    { id: "terracotta", name: "Terracotta", swatches: ["#f9f7f0", "#151613", "#b84e35"], feels: ["classic"] },
    { id: "sage", name: "Sage", swatches: ["#f7f6ef", "#1a1d17", "#4f6b4a"], feels: ["calm"],
      global: { ...palette({ bg: "#f7f6ef", text: "#1a1d17", accent: "#4f6b4a", second: "#e9ecdf", surface: "#e3e6d6", muted: "#545a4e",
        border: "#d3d6c8", button: "#1a1d17", buttonText: "#f7f6ef", hover: "#4f6b4a", hoverText: "#ffffff", footer: "#1a1d17",
        footerText: "#f7f6ef", footerHeading: "#a7aa9e", announce: "#1a1d17", announceText: "#f7f6ef" }),
        headingFont: "Space Grotesk", headingWeight: 600, bodyFont: "Inter" },
      sections: {
        BigIntroSection: { bgColor: "#e9ecdf" },
        FeatureDuoSection: { leftBgColor: "#7d9474", rightBgColor: "#d9c7a7" },
        StoryOrbitSection: { bgColor: "#2b2f26", accentColor: "#e9d8a6" },
        NewsletterSection: { bgColor: "#f1e7c6" },
      } },
    { id: "night", name: "Night", swatches: ["#15140f", "#efe9dc", "#e07a52"], feels: ["bold"],
      global: { ...palette({ bg: "#15140f", text: "#efe9dc", accent: "#e07a52", second: "#23211b", surface: "#23211b", muted: "#b3ac9d",
        border: "#3a372f", button: "#efe9dc", buttonText: "#15140f", hover: "#e07a52", hoverText: "#15140f", footer: "#0d0c09",
        footerText: "#efe9dc", footerHeading: "#a19c90", announce: "#e07a52", announceText: "#15140f" , overlay: "#000000" }) },
      sections: {
        BigIntroSection: { bgColor: "#1f1d17" },
        FeatureDuoSection: { leftBgColor: "#9c4a2c", rightBgColor: "#3d4636" },
        StoryOrbitSection: { colorSchemeId: "scheme-default", bgColor: "#22291f", accentColor: "#e9d870" },
        NewsletterSection: { bgColor: "#23211b" },
      } },
    { id: "ochre", name: "Ochre", swatches: ["#f6f1e4", "#1c1812", "#9e6612"], feels: ["classic", "calm"],
      global: { ...palette({ bg: "#f6f1e4", text: "#1c1812", accent: "#9e6612", second: "#ebe1c7", surface: "#e4d8ba", muted: "#574f40",
        border: "#cfc3a7", button: "#1c1812", buttonText: "#f6f1e4", hover: "#9e6612", hoverText: "#ffffff", footer: "#1c1812",
        footerText: "#f6f1e4", footerHeading: "#a8a093", announce: "#9e6612", announceText: "#ffffff" }),
        headingFont: "DM Serif Display", headingWeight: 400, bodyFont: "DM Sans" },
      sections: {
        BigIntroSection: { bgColor: "#ebe1c7" },
        FeatureDuoSection: { leftBgColor: "#9e6612", rightBgColor: "#d6c8a5" },
        StoryOrbitSection: { bgColor: "#242119", accentColor: "#ecc874" },
        NewsletterSection: { bgColor: "#ebe1c7" },
      } },
  ],
  "juniper-catalogue": [
    { id: "acid", name: "Acid", swatches: ["#e7e8e2", "#161815", "#d8ff43"], feels: ["bold"] },
    { id: "blueprint", name: "Blueprint", swatches: ["#eef1f6", "#10182b", "#2a4fd6"], feels: ["classic", "calm"],
      global: { ...palette({ bg: "#eef1f6", text: "#10182b", accent: "#2a4fd6", second: "#9fe3ff", surface: "#dde3ee", muted: "#4d566a",
        border: "#b3bccc", button: "#10182b", buttonText: "#eef1f6", hover: "#9fe3ff", hoverText: "#10182b", footer: "#10182b",
        footerText: "#eef1f6", footerHeading: "#9fe3ff", checkout: "#10182b" }),
        navLinkActiveColor: "#10182b", headingFont: "Libre Baskerville" } },
    { id: "night", name: "Night", swatches: ["#121411", "#ecebe3", "#d8ff43"], feels: ["bold"],
      global: { ...palette({ bg: "#121411", text: "#ecebe3", accent: "#ff7a4d", second: "#d8ff43", surface: "#1d201b", muted: "#a4a49a",
        border: "#34372f", button: "#ecebe3", buttonText: "#121411", hover: "#d8ff43", hoverText: "#121411", footer: "#0b0c0a",
        footerText: "#ecebe3", footerHeading: "#d8ff43", checkout: "#ecebe3" , overlay: "#000000" }),
        navLinkActiveColor: "#ecebe3" },
      sections: { NewsletterSection: { colorSchemeId: "scheme-default" } } },
    { id: "crimson", name: "Crimson", swatches: ["#eceae4", "#161414", "#b52122"], feels: ["bold"],
      global: { ...palette({ bg: "#eceae4", text: "#161414", accent: "#b52122", second: "#ffd4c2", surface: "#dfdcd3", muted: "#524c4c",
        border: "#bfbab0", button: "#161414", buttonText: "#eceae4", hover: "#b52122", hoverText: "#ffffff", footer: "#161414",
        footerText: "#eceae4", footerHeading: "#ffd4c2", checkout: "#b52122" }),
        navLinkActiveColor: "#b52122", headingFont: "Syne", headingWeight: 700, bodyFont: "Inter" } },
  ],
  "starter-gallery": [
    { id: "linen", name: "White", swatches: ["#ffffff", "#151515", "#f0eeeb"], feels: ["calm", "classic"] },
    { id: "stone", name: "Grey", swatches: ["#e6e7e8", "#17191b", "#3f4a52"], feels: ["calm"],
      global: { ...palette({ bg: "#e6e7e8", text: "#17191b", accent: "#3f4a52", second: "#d9dbdd", surface: "#d9dbdd", muted: "#4f555a", border: "#c2c6c9", button: "#17191b", buttonText: "#ffffff", hover: "#3f4a52", hoverText: "#ffffff", footer: "#d9dbdd", footerText: "#17191b", footerHeading: "#4f555a", announce: "#17191b", announceText: "#ffffff" }), navLinkActiveColor: "#17191b" } },
    { id: "night", name: "Black", swatches: ["#131313", "#f2f1ef", "#d8c9a8"], feels: ["bold"],
      global: { ...palette({ bg: "#131313", text: "#f2f1ef", accent: "#d8c9a8", second: "#222221", surface: "#222221", muted: "#b3b0ab", border: "#3f3e3c", button: "#f2f1ef", buttonText: "#131313", hover: "#d8c9a8", hoverText: "#131313", footer: "#0a0a0a", footerText: "#f2f1ef", footerHeading: "#b3b0ab", announce: "#222221", announceText: "#f2f1ef", overlay: "#000000" }), navLinkActiveColor: "#f2f1ef" } },
    { id: "slate", name: "Moss", swatches: ["#ffffff", "#1c2416", "#4b5f2c"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#1c2416", accent: "#4b5f2c", second: "#eef1e8", surface: "#eef1e8", muted: "#565f4c", border: "#d3d9c9", button: "#4b5f2c", buttonText: "#ffffff", hover: "#1c2416", hoverText: "#ffffff", footer: "#2f3d1c", footerText: "#ffffff", footerHeading: "#cdd9b8", announce: "#4b5f2c", announceText: "#ffffff" }), navLinkActiveColor: "#4b5f2c", headingFont: "Newsreader", headingWeight: 400, bodyFont: "Work Sans" } },
  ],
  "starter-warehouse": [
    { id: "signal", name: "Brick", swatches: ["#e4e5e4", "#131415", "#a2341d"], feels: ["bold", "classic"] },
    { id: "cobalt", name: "Blue", swatches: ["#ffffff", "#0c1017", "#1f4fd6"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#0c1017", accent: "#1f4fd6", second: "#eceef1", surface: "#eceef1", muted: "#535a66", border: "#ccd1d9", button: "#0c1017", buttonText: "#ffffff", hover: "#1f4fd6", hoverText: "#ffffff", footer: "#1f4fd6", footerText: "#ffffff", footerHeading: "#d6e0ff", announce: "#1f4fd6", announceText: "#ffffff" }), navLinkActiveColor: "#0c1017" } },
    { id: "night", name: "Black", swatches: ["#121314", "#f1f1f0", "#d9e021"], feels: ["bold"],
      global: { ...palette({ bg: "#121314", text: "#f1f1f0", accent: "#d9e021", second: "#232527", surface: "#232527", muted: "#afb2b3", border: "#3c4042", button: "#f1f1f0", buttonText: "#121314", hover: "#d9e021", hoverText: "#121314", footer: "#080909", footerText: "#f1f1f0", footerHeading: "#afb2b3", announce: "#d9e021", announceText: "#121314", overlay: "#000000" }), navLinkActiveColor: "#f1f1f0" } },
    { id: "olive", name: "Olive", swatches: ["#eceae3", "#171a12", "#4c5a33"], feels: ["calm"],
      global: { ...palette({ bg: "#eceae3", text: "#171a12", accent: "#4c5a33", second: "#dcd9ce", surface: "#dcd9ce", muted: "#555848", border: "#c2bfb0", button: "#171a12", buttonText: "#eceae3", hover: "#4c5a33", hoverText: "#ffffff", footer: "#4c5a33", footerText: "#ffffff", footerHeading: "#dfe6cd", announce: "#4c5a33", announceText: "#ffffff" }), navLinkActiveColor: "#171a12", headingFont: "Oswald", headingWeight: 600, bodyFont: "Inter" } },
  ],
  "starter-larder": [
    // Berry Market (Figma "Larder C", 30 November 2026): Berry is the base look; the others share its layout, and Olive pairs it with a book serif.
    { id: "berry", name: "Berry", swatches: ["#fff8f4", "#2a1620", "#8e2b4e"], feels: ["classic", "bold"] },
    { id: "harvest", name: "Harvest", swatches: ["#fbf4e4", "#1c2d22", "#b83c1c"], feels: ["classic"],
      global: { ...palette({ bg: "#fbf4e4", text: "#1c2d22", accent: "#b83c1c", second: "#f7e2a8", surface: "#fffdf7", muted: "#4b5a4e", border: "#e6d8b8", button: "#b83c1c", buttonText: "#ffffff", hover: "#1c2d22", hoverText: "#fbf4e4", footer: "#b83c1c", footerText: "#ffffff", footerHeading: "#f7e2a8", announce: "#b83c1c", announceText: "#ffffff", checkout: "#b83c1c" }),
        navLinkActiveColor: "#b83c1c" } },
    { id: "olive", name: "Olive", swatches: ["#f5f3e7", "#1f2617", "#4f5e24"], feels: ["calm"],
      global: { ...palette({ bg: "#f5f3e7", text: "#1f2617", accent: "#4f5e24", second: "#e4e6bf", surface: "#ffffff", muted: "#4d5442", border: "#d9d6be", button: "#4f5e24", buttonText: "#ffffff", hover: "#1f2617", hoverText: "#f5f3e7", footer: "#4f5e24", footerText: "#ffffff", footerHeading: "#e4e6bf", announce: "#4f5e24", announceText: "#ffffff", checkout: "#4f5e24" }),
        navLinkActiveColor: "#4f5e24", headingFont: "Libre Baskerville", headingWeight: 400, bodyFont: "Nunito" } },
    { id: "night", name: "Night", swatches: ["#1b1410", "#f6ecdd", "#f0a35e"], feels: ["bold"],
      global: { ...palette({ bg: "#1b1410", text: "#f6ecdd", accent: "#f0a35e", second: "#3a2a20", surface: "#271e18", muted: "#b9ab9a", border: "#3d3129", button: "#f0a35e", buttonText: "#1b1410", hover: "#f6ecdd", hoverText: "#1b1410", footer: "#f0a35e", footerText: "#1b1410", footerHeading: "#3a2a20", announce: "#f0a35e", announceText: "#1b1410", checkout: "#f0a35e", overlay: "#000000" }),
        navLinkActiveColor: "#f0a35e" } },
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
      global: { ...palette({ bg: "#ffffff", text: "#14213a", accent: "#1f4fa3", second: "#eaf0f9", surface: "#eaf0f9", muted: "#51607a", border: "#cdd7e6", button: "#1f4fa3", buttonText: "#ffffff", hover: "#14213a", hoverText: "#ffffff", footer: "#1c3f82", footerText: "#ffffff", footerHeading: "#c3d3ef", announce: "#f5cf4f", announceText: "#14213a" }), navLinkActiveColor: "#1f4fa3" } },
    { id: "night", name: "Blackboard", swatches: ["#1f2a27", "#f6f5ee", "#f5cf4f"], feels: ["bold"],
      global: { ...palette({ bg: "#1f2a27", text: "#f6f5ee", accent: "#f5cf4f", second: "#2c3935", surface: "#2c3935", muted: "#b9c2bd", border: "#46544f", button: "#f5cf4f", buttonText: "#1f2a27", hover: "#f6f5ee", hoverText: "#1f2a27", footer: "#141d1a", footerText: "#f6f5ee", footerHeading: "#b9c2bd", announce: "#f5cf4f", announceText: "#1f2a27", overlay: "#000000" }), navLinkActiveColor: "#f5cf4f" } },
    { id: "cobalt", name: "Red clay", swatches: ["#ffffff", "#2a1a14", "#a03d22"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#2a1a14", accent: "#a03d22", second: "#f5eeeb", surface: "#f5eeeb", muted: "#6b5750", border: "#dfd1cb", button: "#a03d22", buttonText: "#ffffff", hover: "#2a1a14", hoverText: "#ffffff", footer: "#a03d22", footerText: "#ffffff", footerHeading: "#fbdcd1", announce: "#2a1a14", announceText: "#ffffff" }), navLinkActiveColor: "#a03d22", headingFont: "Space Grotesk", headingWeight: 700, bodyFont: "Work Sans" } },
  ],
  "starter-expedition": [
    { id: "ridge", name: "Green and yellow", swatches: ["#15211c", "#f3f4ef", "#f7ab26"], feels: ["bold"] },
    { id: "harbour", name: "White and yellow", swatches: ["#ffffff", "#15211c", "#f7ab26"], feels: ["classic"],
      global: { ...palette({ bg: "#ffffff", text: "#15211c", accent: "#8f5600", second: "#eff1ee", surface: "#eff1ee", block: "#f7ab26", muted: "#54625b", border: "#d0d7d2", button: "#15211c", buttonText: "#ffffff", hover: "#8f5600", hoverText: "#ffffff", footer: "#f7ab26", footerText: "#15211c", footerHeading: "#46330a", announce: "#15211c", announceText: "#ffffff" }), surfaceRaisedColor: "#ffffff", logoColor: "#15211c", cartDrawerMuted: "#54625b", cartDrawerSurface: "#eff1ee", cartDrawerBorder: "#d0d7d2", overlayColor: "#15211c", linkColorHover: "#15211c", navLinkActiveColor: "#15211c" } },
    { id: "summit", name: "Black and orange", swatches: ["#121314", "#f4f4f2", "#ff7a3d"], feels: ["bold"],
      global: { ...palette({ bg: "#121314", text: "#f4f4f2", accent: "#ff7a3d", second: "#232527", surface: "#232527", block: "#ff7a3d", muted: "#b2b4b4", border: "#404345", button: "#ff7a3d", buttonText: "#121314", hover: "#f4f4f2", hoverText: "#121314", footer: "#ff7a3d", footerText: "#121314", footerHeading: "#421703", announce: "#ff7a3d", announceText: "#121314", overlay: "#000000" }), surfaceRaisedColor: "#2c2f31", logoColor: "#f4f4f2", cartDrawerMuted: "#b2b4b4", cartDrawerSurface: "#232527", cartDrawerBorder: "#404345", navLinkActiveColor: "#ff7a3d" } },
    { id: "studio", name: "Navy and sky", swatches: ["#ffffff", "#0f2036", "#9ccbea"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#0f2036", accent: "#1d5f8f", second: "#edf2f7", surface: "#edf2f7", block: "#9ccbea", muted: "#4f6077", border: "#cfd9e4", button: "#0f2036", buttonText: "#ffffff", hover: "#1d5f8f", hoverText: "#ffffff", footer: "#0f2036", footerText: "#ffffff", footerHeading: "#b8cbe0", announce: "#9ccbea", announceText: "#0f2036" }), surfaceRaisedColor: "#ffffff", logoColor: "#0f2036", cartDrawerMuted: "#4f6077", cartDrawerSurface: "#edf2f7", cartDrawerBorder: "#cfd9e4", overlayColor: "#0f2036", linkColorHover: "#0f2036", navLinkActiveColor: "#0f2036", headingFont: "Archivo", headingWeight: 800, bodyFont: "Inter" } },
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
    { id: "fern", name: "Fern", swatches: ["#f5f6f3", "#1d221c", "#44603a"], feels: ["calm", "classic"] },
    { id: "clay", name: "Clay", swatches: ["#f8f2eb", "#2b1c14", "#9c4524"], feels: ["calm"],
      global: { ...palette({ bg: "#f8f2eb", text: "#2b1c14", accent: "#9c4524", second: "#eddfd1", surface: "#eddfd1", muted: "#69544a", border: "#d9c4b2", button: "#2b1c14", buttonText: "#f8f2eb", hover: "#9c4524", hoverText: "#ffffff", footer: "#eddfd1", footerText: "#2b1c14", footerHeading: "#69544a", announce: "#2b1c14", announceText: "#f8f2eb" }), navLinkActiveColor: "#9c4524" } },
    { id: "slate", name: "Slate", swatches: ["#f3f5f7", "#161d25", "#2b5778"], feels: ["classic"],
      global: { ...palette({ bg: "#f3f5f7", text: "#161d25", accent: "#2b5778", second: "#e2e7ec", surface: "#e2e7ec", muted: "#505c69", border: "#c8d0d9", button: "#161d25", buttonText: "#f3f5f7", hover: "#2b5778", hoverText: "#ffffff", footer: "#161d25", footerText: "#f3f5f7", footerHeading: "#aab7c4", announce: "#161d25", announceText: "#f3f5f7" }), navLinkActiveColor: "#2b5778", headingFont: "Manrope", headingWeight: 600, bodyFont: "Manrope" } },
    { id: "evening", name: "Evening", swatches: ["#171a17", "#eef0ea", "#bccf9f"], feels: ["bold"],
      global: { ...palette({ bg: "#171a17", text: "#eef0ea", accent: "#bccf9f", second: "#232823", surface: "#232823", muted: "#abb3a6", border: "#3a413a", button: "#bccf9f", buttonText: "#171a17", hover: "#eef0ea", hoverText: "#171a17", footer: "#0e100e", footerText: "#eef0ea", footerHeading: "#abb3a6", announce: "#bccf9f", announceText: "#171a17", overlay: "#000000" }), navLinkActiveColor: "#bccf9f" } },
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
      global: { ...palette({ bg: "#ffffff", text: "#1f2411", accent: "#5d5e14", second: "#f4f4ec", surface: "#f4f4ec", block: "#f3dc5a", muted: "#5b6149", border: "#d9dbc8", button: "#1f2411", buttonText: "#ffffff", hover: "#5d5e14", hoverText: "#ffffff", footer: "#1f2411", footerText: "#ffffff", footerHeading: "#c9cdb2", announce: "#f3dc5a", announceText: "#1f2411" }), linkColorHover: "#1f2411", navLinkActiveColor: "#1f2411" } },
    { id: "cobalt", name: "Green", swatches: ["#ffffff", "#14281c", "#1f5a37"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#ffffff", text: "#14281c", accent: "#1f5a37", second: "#eef3ee", surface: "#eef3ee", block: "#1f5a37", muted: "#53645a", border: "#d0dad2", button: "#1f5a37", buttonText: "#ffffff", hover: "#14281c", hoverText: "#ffffff", footer: "#1f5a37", footerText: "#ffffff", footerHeading: "#c6dccd", announce: "#1f5a37", announceText: "#ffffff" }), linkColorHover: "#1f5a37", navLinkActiveColor: "#1f5a37", headingFont: "Libre Baskerville", headingWeight: 700, bodyFont: "Figtree" } },
    { id: "ember", name: "Black", swatches: ["#141715", "#f3f5f1", "#c5b3f2"], feels: ["bold"],
      global: { ...palette({ bg: "#141715", text: "#f3f5f1", accent: "#c5b3f2", second: "#232825", surface: "#232825", block: "#c5b3f2", muted: "#b1b9b3", border: "#3f4742", button: "#f3f5f1", buttonText: "#141715", hover: "#c5b3f2", hoverText: "#141715", footer: "#232825", footerText: "#f3f5f1", footerHeading: "#b1b9b3", announce: "#c5b3f2", announceText: "#141715", overlay: "#000000", raised: "#2c322e" }), cartDrawerSurface: "#232825", cartDrawerBorder: "#3f4742", linkColorHover: "#f3f5f1", navLinkActiveColor: "#f3f5f1" } },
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
for (const id of ["aurel-editorial", "starter-gallery", "starter-warehouse", "starter-expedition", "starter-ritual", "starter-residence", "starter-wardrobe", "starter-toolroom", "starter-salon", "starter-workshop", "starter-commission"]) {
  for (const style of STARTER_STYLES[id]) if (style.global) style.global = { ...statusColours(style.global.backgroundColor), ...style.global };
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
  const sections: Record<string, any[]> = {};
  for (const [page, list] of Object.entries((t.content?.sections || {}) as Record<string, any[]>)) {
    sections[page] = Array.isArray(list)
      ? list.map((s: any) => (patch[s?.type] ? { ...s, settings: { ...(s.settings || {}), ...patch[s.type] } } : s))
      : list;
  }
  // The look's Website font (`font`) wins over Body font on the shop, so a style that brings its own body font moves
  // the Website font with it; otherwise the style's body font never shows.
  const bodyFont = (style.global as any)?.bodyFont;
  return {
    ...t,
    ...(bodyFont ? { font: bodyFont } : {}),
    styleId: style.id,
    styleName: style.name,
    global: { ...(t.global || {}), ...(style.global || {}) },
    content: t.content ? { ...t.content, sections } : t.content,
  } as T;
}

/** Every starter in every style but its own, for the theme checks (id `starter/style`). */
export const STYLED_LOOKS: any[] = Object.keys(STARTER_STYLES).flatMap((id) => {
  const theme = (THEME_LIBRARY as any[]).find((t) => t.id === id);
  return theme ? stylesFor(id).slice(1).map((s) => ({ ...withStyle(theme, s.id), name: `${theme.name} ${s.name}`, checkId: `${id}/${s.id}` })) : [];
});

/** "Aurel Pink" for a starter in one of its styles, else the starter's own name. */
export const styledName = (theme: any): string => (theme?.styleName ? `${theme.name} ${theme.styleName}` : String(theme?.name || ""));
