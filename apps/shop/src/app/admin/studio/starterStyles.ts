// Named styles for starters (24 November 2026, next starters plan phase 2). Every starter comes in three styles: the
// same layout with its own colours and fonts, for example Aurel Cobalt, Aurel Sand and Aurel Night. The first style is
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
  announce?: string; announceText?: string; checkout?: string; raised?: string; overlay?: string;
}) => ({
  backgroundColor: p.bg, textColor: p.text, primaryColor: p.accent, secondaryColor: p.second, surfaceColor: p.surface,
  mutedTextColor: p.muted, borderColor: p.border, buttonColor: p.button, buttonTextColor: p.buttonText,
  buttonHoverBgColor: p.hover, buttonHoverTextColor: p.hoverText, headerBg: p.bg, headerColor: p.text,
  footerBg: p.footer, footerTextColor: p.footerText, footerHeadingColor: p.footerHeading || p.footerText,
  ...(p.announce ? { announcementBg: p.announce, announcementColor: p.announceText } : {}),
  cartDrawerBg: p.bg, cartDrawerText: p.text, checkoutAccentColor: p.checkout || p.accent, checkoutBgColor: p.bg,
  linkColorHover: p.accent, surfaceRaisedColor: p.raised || p.surface, logoColor: p.text, cartDrawerMuted: p.muted,
  ...(p.overlay ? { overlayColor: p.overlay } : {}),
});

export const STARTER_STYLES: Record<string, StarterStyle[]> = {
  "aurel-editorial": [
    { id: "cobalt", name: "Cobalt", swatches: ["#f2eee6", "#0f1826", "#183dce"], feels: ["classic"] },
    { id: "sand", name: "Sand", swatches: ["#efe7da", "#2a2119", "#9a4f24"], feels: ["calm"],
      global: { ...palette({ bg: "#efe7da", text: "#2a2119", accent: "#9a4f24", second: "#e3d6c3", surface: "#e3d6c3", muted: "#5f5348",
        border: "#cdbfa9", button: "#2a2119", buttonText: "#efe7da", hover: "#9a4f24", hoverText: "#ffffff", footer: "#efe7da",
        footerText: "#2a2119", announce: "#9a4f24", announceText: "#ffffff" }),
        footerDividerColor: "#cdbfa9", navLinkActiveColor: "#9a4f24", headingFont: "Playfair Display", bodyFont: "DM Sans", headingWeight: 500 } },
    { id: "night", name: "Night", swatches: ["#121722", "#ece6da", "#8fa8ff"], feels: ["bold"],
      global: { ...palette({ bg: "#121722", text: "#ece6da", accent: "#8fa8ff", second: "#1c2331", surface: "#1c2331", muted: "#a9b0bd",
        border: "#2c3445", button: "#ece6da", buttonText: "#121722", hover: "#8fa8ff", hoverText: "#121722", footer: "#121722",
        footerText: "#ece6da", announce: "#8fa8ff", announceText: "#121722" , overlay: "#000000" }),
        footerDividerColor: "#2c3445", navLinkActiveColor: "#8fa8ff" },
      sections: { NewsletterSection: { colorSchemeId: "scheme-default" } } },
    { id: "oxblood", name: "Oxblood", swatches: ["#f5efe9", "#301319", "#8c1d32"], feels: ["classic"],
      global: { ...palette({ bg: "#f5efe9", text: "#301319", accent: "#8c1d32", second: "#e7dcd3", surface: "#e7dcd3", muted: "#5f494c",
        border: "#cfbeba", button: "#301319", buttonText: "#f5efe9", hover: "#8c1d32", hoverText: "#ffffff", footer: "#f5efe9",
        footerText: "#301319", announce: "#8c1d32", announceText: "#ffffff" }),
        footerDividerColor: "#cfbeba", navLinkActiveColor: "#8c1d32", headingFont: "Newsreader", bodyFont: "Manrope", headingWeight: 500 } },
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
    { id: "linen", name: "Linen", swatches: ["#f7f5f0", "#111111", "#8a6642"], feels: ["calm", "classic"] },
    { id: "stone", name: "Stone", swatches: ["#e9e6df", "#23211d", "#5b6b5a"], feels: ["calm"],
      global: { ...palette({ bg: "#e9e6df", text: "#23211d", accent: "#5b6b5a", second: "#dcd8cf", surface: "#dcd8cf", muted: "#57534b", border: "#c7c2b7", button: "#23211d", buttonText: "#e9e6df", hover: "#5b6b5a", hoverText: "#ffffff", footer: "#2f3a2e", footerText: "#e9e6df", footerHeading: "#e9e6df", checkout: "#23211d" }),
        navLinkActiveColor: "#23211d", headingFont: "Familjen Grotesk", headingWeight: 500, bodyFont: "Inter" } },
    { id: "night", name: "Night", swatches: ["#141414", "#ecebe6", "#c9a27a"], feels: ["bold"],
      global: { ...palette({ bg: "#141414", text: "#ecebe6", accent: "#c9a27a", second: "#262624", surface: "#1f1f1e", muted: "#a5a39d", border: "#363634", button: "#ecebe6", buttonText: "#141414", hover: "#c9a27a", hoverText: "#141414", footer: "#0c0c0c", footerText: "#ecebe6", footerHeading: "#262624", checkout: "#ecebe6", overlay: "#000000" }),
        navLinkActiveColor: "#ecebe6" } },
    { id: "slate", name: "Slate", swatches: ["#edf0f3", "#182028", "#3d5e78"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#edf0f3", text: "#182028", accent: "#3d5e78", second: "#dde3e8", surface: "#e1e6eb", muted: "#4c5661", border: "#c4ccd4", button: "#182028", buttonText: "#edf0f3", hover: "#3d5e78", hoverText: "#ffffff", footer: "#182028", footerText: "#edf0f3", footerHeading: "#edf0f3", checkout: "#182028" }),
        navLinkActiveColor: "#3d5e78", headingFont: "Cormorant Garamond", headingWeight: 500, bodyFont: "Inter" } },
  ],
  "starter-warehouse": [
    { id: "signal", name: "Signal", swatches: ["#ffffff", "#111111", "#c8401f"], feels: ["bold"] },
    { id: "cobalt", name: "Cobalt", swatches: ["#f1f3f7", "#0d1526", "#1f4fd6"], feels: ["classic", "calm"],
      global: { ...palette({ bg: "#f1f3f7", text: "#0d1526", accent: "#1f4fd6", second: "#c8f169", surface: "#e2e6ee", muted: "#4a5366", border: "#c2c8d4", button: "#0d1526", buttonText: "#f1f3f7", hover: "#1f4fd6", hoverText: "#ffffff", footer: "#0d1526", footerText: "#f1f3f7", footerHeading: "#c8f169", announce: "#c8f169", announceText: "#0d1526", checkout: "#0d1526" }),
        navLinkActiveColor: "#1f4fd6", headingFont: "Big Shoulders Display", headingWeight: 800, bodyFont: "Archivo" } },
    { id: "night", name: "Night", swatches: ["#101010", "#efefea", "#ffe14a"], feels: ["bold"],
      global: { ...palette({ bg: "#101010", text: "#efefea", accent: "#ff6a3d", second: "#ffe14a", surface: "#1c1c1b", muted: "#a8a8a1", border: "#333331", button: "#efefea", buttonText: "#101010", hover: "#ff6a3d", hoverText: "#101010", footer: "#080808", footerText: "#efefea", footerHeading: "#ffe14a", checkout: "#efefea", overlay: "#000000" }),
        navLinkActiveColor: "#efefea", announcementBg: "#ffe14a", announcementColor: "#101010" } },
    { id: "olive", name: "Olive", swatches: ["#f2f1ea", "#1a2015", "#486122"], feels: ["classic"],
      global: { ...palette({ bg: "#f2f1ea", text: "#1a2015", accent: "#486122", second: "#e2e69c", surface: "#e5e4d8", muted: "#4c5344", border: "#c4c5b5", button: "#1a2015", buttonText: "#f2f1ea", hover: "#486122", hoverText: "#ffffff", footer: "#1a2015", footerText: "#f2f1ea", footerHeading: "#e2e69c", announce: "#e2e69c", announceText: "#1a2015", checkout: "#1a2015" }),
        navLinkActiveColor: "#486122", headingFont: "Space Grotesk", headingWeight: 700, bodyFont: "Archivo" } },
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
    { id: "sage", name: "Sage", swatches: ["#eef0e8", "#1f2a22", "#5e7360"], feels: ["calm"] },
    { id: "blush", name: "Blush", swatches: ["#f7e8e3", "#2a2422", "#874a3e"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#f7e8e3", text: "#2a2422", accent: "#874a3e", second: "#eadcd3", surface: "#ece2da", muted: "#5e5450", border: "#d8cbc2", button: "#2a2422", buttonText: "#f7e8e3", hover: "#874a3e", hoverText: "#ffffff", footer: "#2a2422", footerText: "#f7e8e3", footerHeading: "#eadcd3", checkout: "#874a3e", overlay: "#ffffff" }),
        navLinkActiveColor: "#874a3e", headingFont: "Libre Baskerville", headingWeight: 400, bodyFont: "Nunito" } },
    { id: "night", name: "Night", swatches: ["#17131a", "#f1eaf0", "#d8a1b4"], feels: ["bold"],
      global: { ...palette({ bg: "#17131a", text: "#f1eaf0", accent: "#d8a1b4", second: "#3a2f3d", surface: "#221c25", muted: "#b2a7b0", border: "#3a323d", button: "#f1eaf0", buttonText: "#17131a", hover: "#d8a1b4", hoverText: "#17131a", footer: "#0e0b10", footerText: "#f1eaf0", footerHeading: "#3a2f3d", checkout: "#f1eaf0", overlay: "#000000" }),
        navLinkActiveColor: "#f1eaf0" } },
    { id: "dusk", name: "Dusk", swatches: ["#efecf2", "#1d1824", "#6b3865"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#efecf2", text: "#1d1824", accent: "#6b3865", second: "#e0d9e6", surface: "#e4deea", muted: "#524b59", border: "#cabfd4", button: "#1d1824", buttonText: "#efecf2", hover: "#6b3865", hoverText: "#ffffff", footer: "#1d1824", footerText: "#efecf2", footerHeading: "#e0d9e6", checkout: "#6b3865", overlay: "#ffffff" }),
        navLinkActiveColor: "#6b3865", headingFont: "Cormorant Garamond", headingWeight: 500, bodyFont: "Nunito" } },
  ],
  "starter-workshop": [
    { id: "sunny", name: "Sunny", swatches: ["#fff1c7", "#1d1b2e", "#d2471c"], feels: ["bold"] },
    { id: "mint", name: "Mint", swatches: ["#f0f7f2", "#13241c", "#1f7a52"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#f0f7f2", text: "#13241c", accent: "#1f7a52", second: "#ffd166", surface: "#e0eee5", muted: "#44564c", border: "#c6dccd", button: "#13241c", buttonText: "#f0f7f2", hover: "#1f7a52", hoverText: "#ffffff", footer: "#13241c", footerText: "#f0f7f2", footerHeading: "#ffd166", checkout: "#1f7a52" }),
        navLinkActiveColor: "#1f7a52", headingFont: "Archivo", headingWeight: 800, bodyFont: "Nunito" } },
    { id: "night", name: "Night", swatches: ["#14131f", "#f4f1ff", "#ffd166"], feels: ["bold"],
      global: { ...palette({ bg: "#14131f", text: "#f4f1ff", accent: "#ff8a5c", second: "#ffd166", surface: "#1f1d2e", muted: "#aeaac2", border: "#35324a", button: "#f4f1ff", buttonText: "#14131f", hover: "#ff8a5c", hoverText: "#14131f", footer: "#0b0a13", footerText: "#f4f1ff", footerHeading: "#ffd166", checkout: "#f4f1ff", overlay: "#000000" }),
        navLinkActiveColor: "#f4f1ff" },
      sections: { NewsletterSection: { colorSchemeId: "scheme-default" } } },
    { id: "cobalt", name: "Cobalt", swatches: ["#eff3fa", "#101b33", "#1e4ed8"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#eff3fa", text: "#101b33", accent: "#1e4ed8", second: "#ffe066", surface: "#e1e8f5", muted: "#44506b", border: "#c0cde3", button: "#101b33", buttonText: "#eff3fa", hover: "#1e4ed8", hoverText: "#ffffff", footer: "#101b33", footerText: "#eff3fa", footerHeading: "#ffe066", checkout: "#1e4ed8" }),
        navLinkActiveColor: "#1e4ed8", headingFont: "Space Grotesk", headingWeight: 700, bodyFont: "Nunito" } },
  ],
  "starter-expedition": [
    { id: "ridge", name: "Ridge", swatches: ["#fbfcfc", "#14191b", "#b5441c"], feels: ["bold", "calm"] },
    { id: "harbour", name: "Harbour", swatches: ["#ffffff", "#0f1d33", "#1f5fa8"], feels: ["calm"],
      global: { ...palette({ bg: "#ffffff", text: "#0f1d33", accent: "#1f5fa8", second: "#e9eef4", surface: "#e9eef4", muted: "#50607a", border: "#d0d9e4", button: "#0f1d33", buttonText: "#ffffff", hover: "#1f5fa8", hoverText: "#ffffff", footer: "#0f1d33", footerText: "#ffffff", footerHeading: "#aebfd6", announce: "#0f1d33", announceText: "#ffffff" }), navLinkActiveColor: "#0f1d33", headingFont: "Archivo" } },
    { id: "summit", name: "Summit", swatches: ["#121516", "#f1f4f3", "#f0b429"], feels: ["bold"],
      global: { ...palette({ bg: "#121516", text: "#f1f4f3", accent: "#f0b429", second: "#1e2325", surface: "#1e2325", muted: "#a7b0b2", border: "#343b3d", button: "#f0b429", buttonText: "#121516", hover: "#f1f4f3", hoverText: "#121516", footer: "#0a0c0d", footerText: "#f1f4f3", footerHeading: "#a7b0b2", announce: "#f0b429", announceText: "#121516", overlay: "#000000" }), navLinkActiveColor: "#f0b429" } },
    { id: "studio", name: "Studio", swatches: ["#f4f4f2", "#161616", "#5a4fcf"], feels: ["classic", "calm"],
      global: { ...palette({ bg: "#f4f4f2", text: "#161616", accent: "#5a4fcf", second: "#e6e6e2", surface: "#e6e6e2", muted: "#55554f", border: "#d2d2cc", button: "#161616", buttonText: "#f4f4f2", hover: "#5a4fcf", hoverText: "#ffffff", footer: "#161616", footerText: "#f4f4f2", footerHeading: "#b5b5ae", announce: "#161616", announceText: "#f4f4f2" }), navLinkActiveColor: "#161616", headingFont: "Outfit", headingWeight: 500, bodyFont: "Work Sans" } },
  ],
  "starter-ritual": [
    { id: "plum", name: "Plum", swatches: ["#f8f6f9", "#231a26", "#8a2f5c"], feels: ["calm", "classic"] },
    { id: "moss", name: "Moss", swatches: ["#f4f6f0", "#1f281f", "#46683f"], feels: ["calm"],
      global: { ...palette({ bg: "#f4f6f0", text: "#1f281f", accent: "#46683f", second: "#e4e9dd", surface: "#e4e9dd", muted: "#556052", border: "#cbd4c2", button: "#1f281f", buttonText: "#f4f6f0", hover: "#46683f", hoverText: "#ffffff", footer: "#1f281f", footerText: "#f4f6f0", footerHeading: "#b4c2ab", announce: "#1f281f", announceText: "#f4f6f0" }), navLinkActiveColor: "#46683f" } },
    { id: "midnight", name: "Midnight", swatches: ["#18131d", "#f3edf5", "#dd9fc4"], feels: ["bold"],
      global: { ...palette({ bg: "#18131d", text: "#f3edf5", accent: "#dd9fc4", second: "#251d2c", surface: "#251d2c", muted: "#b7aabd", border: "#3c3044", button: "#dd9fc4", buttonText: "#18131d", hover: "#f3edf5", hoverText: "#18131d", footer: "#0f0b13", footerText: "#f3edf5", footerHeading: "#b7aabd", announce: "#dd9fc4", announceText: "#18131d", overlay: "#000000" }), navLinkActiveColor: "#dd9fc4" } },
    { id: "apricot", name: "Apricot", swatches: ["#fdf5ed", "#2f1d14", "#a8481f"], feels: ["bold", "calm"],
      global: { ...palette({ bg: "#fdf5ed", text: "#2f1d14", accent: "#a8481f", second: "#f7e4d3", surface: "#f7e4d3", muted: "#6e5546", border: "#e6ccb8", button: "#2f1d14", buttonText: "#fdf5ed", hover: "#a8481f", hoverText: "#ffffff", footer: "#2f1d14", footerText: "#fdf5ed", footerHeading: "#d9b9a3", announce: "#2f1d14", announceText: "#fdf5ed" }), navLinkActiveColor: "#a8481f", headingFont: "Newsreader", headingWeight: 500, bodyFont: "DM Sans" } },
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
    { id: "mono", name: "Mono", swatches: ["#ffffff", "#101012", "#101012"], feels: ["bold", "classic"] },
    { id: "bone", name: "Bone", swatches: ["#f3efe7", "#1f1a15", "#7a4f2c"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#f3efe7", text: "#1f1a15", accent: "#7a4f2c", second: "#e6dfd2", surface: "#e6dfd2", muted: "#625648", border: "#cfc5b4", button: "#1f1a15", buttonText: "#f3efe7", hover: "#7a4f2c", hoverText: "#ffffff", footer: "#1f1a15", footerText: "#f3efe7", footerHeading: "#bcae99", announce: "#1f1a15", announceText: "#f3efe7" }), navLinkActiveColor: "#7a4f2c" } },
    { id: "noir", name: "Noir", swatches: ["#101011", "#f4f3f0", "#dccba6"], feels: ["bold"],
      global: { ...palette({ bg: "#101011", text: "#f4f3f0", accent: "#dccba6", second: "#1d1d1f", surface: "#1d1d1f", muted: "#aeaca7", border: "#363638", button: "#dccba6", buttonText: "#101011", hover: "#f4f3f0", hoverText: "#101011", footer: "#08080a", footerText: "#f4f3f0", footerHeading: "#aeaca7", announce: "#dccba6", announceText: "#101011", overlay: "#000000" }), navLinkActiveColor: "#dccba6" } },
    { id: "rouge", name: "Rouge", swatches: ["#fdfbfb", "#1d0f12", "#a1172d"], feels: ["bold"],
      global: { ...palette({ bg: "#fdfbfb", text: "#1d0f12", accent: "#a1172d", second: "#f3e8e8", surface: "#f3e8e8", muted: "#63494e", border: "#dccaca", button: "#1d0f12", buttonText: "#fdfbfb", hover: "#a1172d", hoverText: "#ffffff", footer: "#a1172d", footerText: "#ffffff", footerHeading: "#f6cdd2", announce: "#1d0f12", announceText: "#fdfbfb" }), navLinkActiveColor: "#a1172d", headingFont: "Playfair Display", headingWeight: 500, bodyFont: "Inter" } },
  ],
  "starter-toolroom": [
    { id: "amber", name: "Amber", swatches: ["#16181b", "#f3f4f2", "#ffc51f"], feels: ["bold"] },
    { id: "daylight", name: "Daylight", swatches: ["#f6f7f7", "#15181b", "#a63c00"], feels: ["classic", "calm"],
      global: { ...palette({ bg: "#f6f7f7", text: "#15181b", accent: "#a63c00", second: "#e7eaeb", surface: "#e7eaeb", muted: "#50585c", border: "#ccd2d4", button: "#15181b", buttonText: "#f6f7f7", hover: "#a63c00", hoverText: "#ffffff", footer: "#15181b", footerText: "#f6f7f7", footerHeading: "#aab2b6", announce: "#15181b", announceText: "#f6f7f7", overlay: "#ffffff" }), cartDrawerSurface: "#e7eaeb", cartDrawerBorder: "#ccd2d4", navLinkActiveColor: "#a63c00" } },
    { id: "cobalt", name: "Cobalt", swatches: ["#f1f4fb", "#0d1830", "#1c4cc4"], feels: ["calm", "classic"],
      global: { ...palette({ bg: "#f1f4fb", text: "#0d1830", accent: "#1c4cc4", second: "#dfe6f4", surface: "#dfe6f4", muted: "#4b5872", border: "#c2cde2", button: "#0d1830", buttonText: "#f1f4fb", hover: "#1c4cc4", hoverText: "#ffffff", footer: "#0d1830", footerText: "#f1f4fb", footerHeading: "#aab9d8", announce: "#0d1830", announceText: "#f1f4fb", overlay: "#ffffff" }), cartDrawerSurface: "#dfe6f4", cartDrawerBorder: "#c2cde2", navLinkActiveColor: "#1c4cc4", headingFont: "Space Grotesk", headingWeight: 600 } },
    { id: "ember", name: "Ember", swatches: ["#1a1716", "#f6f2ef", "#ff8152"], feels: ["bold"],
      global: { ...palette({ bg: "#1a1716", text: "#f6f2ef", accent: "#ff8152", second: "#292422", surface: "#292422", muted: "#bab0aa", border: "#453c38", button: "#ff8152", buttonText: "#1a1716", hover: "#f6f2ef", hoverText: "#1a1716", footer: "#100d0c", footerText: "#f6f2ef", footerHeading: "#bab0aa", announce: "#ff8152", announceText: "#1a1716", overlay: "#000000", raised: "#332c29" }), cartDrawerSurface: "#292422", cartDrawerBorder: "#453c38", navLinkActiveColor: "#ff8152" } },
  ],
  "starter-commission": [
    { id: "walnut", name: "Walnut", swatches: ["#ede4d8", "#2a1d14", "#7a4a2b"], feels: ["classic", "calm"] },
    { id: "espresso", name: "Espresso", swatches: ["#16130f", "#efe8dc", "#c99a6b"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#16130f", text: "#efe8dc", accent: "#c99a6b", second: "#3b3128", surface: "#221d17", muted: "#ada392", border: "#3a3229", button: "#c99a6b", buttonText: "#16130f", hover: "#efe8dc", hoverText: "#16130f", footer: "#16130f", footerText: "#efe8dc", footerHeading: "#c99a6b", checkout: "#c99a6b", overlay: "#000000" }),
        navLinkActiveColor: "#c99a6b" } },
    { id: "chalk", name: "Chalk", swatches: ["#f6f6f4", "#1a1a1a", "#3d5a73"], feels: ["calm"],
      global: { ...palette({ bg: "#f6f6f4", text: "#1a1a1a", accent: "#3d5a73", second: "#d8dde2", surface: "#e8e9e6", muted: "#53524f", border: "#cfd0cc", button: "#1a1a1a", buttonText: "#f6f6f4", hover: "#3d5a73", hoverText: "#ffffff", footer: "#1a1a1a", footerText: "#f6f6f4", footerHeading: "#d8dde2", checkout: "#3d5a73", overlay: "#ffffff" }),
        navLinkActiveColor: "#3d5a73", headingFont: "Playfair Display", headingWeight: 500, bodyFont: "Familjen Grotesk" },
      sections: { NewsletterSection: { colorSchemeId: "scheme-default" } } },
    { id: "cedar", name: "Cedar", swatches: ["#1c1512", "#f2e8dc", "#c86d44"], feels: ["bold", "classic"],
      global: { ...palette({ bg: "#1c1512", text: "#f2e8dc", accent: "#c86d44", second: "#382820", surface: "#261c18", muted: "#b5a69b", border: "#42322b", button: "#f2e8dc", buttonText: "#1c1512", hover: "#c86d44", hoverText: "#1c1512", footer: "#120d0b", footerText: "#f2e8dc", footerHeading: "#c86d44", checkout: "#c86d44", overlay: "#000000" }),
        navLinkActiveColor: "#c86d44", headingFont: "Instrument Serif", headingWeight: 400, bodyFont: "Inter" } },
  ],
};

/** The made websites' colour versions: their "saved" and "something went wrong" words follow the paper too. */
for (const id of ["starter-expedition", "starter-ritual", "starter-residence", "starter-wardrobe", "starter-toolroom"]) {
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

/** "Aurel Sand" for a starter in one of its styles, else the starter's own name. */
export const styledName = (theme: any): string => (theme?.styleName ? `${theme.name} ${theme.styleName}` : String(theme?.name || ""));
