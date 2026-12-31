// The looks offered under Look (designer step 3, 23 December 2026; whole looks 24 December 2026): one click changes the
// colours, the lettering and the shape of the buttons on every page. A website built on a starter offers that starter's
// own colour versions; any other website offers these eight, each a palette with a font pairing and a button that suit
// it. A shop with a logo is also offered colours read from it. Pure; StudioLook.tsx shows them.
import { applyThemeKeysToSurfaces } from "../themeScope";
import { mixColors, parseColor, readableOn } from "../../features/site/colorSchemes";
import { libraryLook } from "../lookGallery";
import { brandAccent, palettesFromColours, withContrast } from "./brandKit";
import { applyPairing, applyPalette, SITE_FONTS, SITE_PALETTES } from "./siteStyles";
import { withStyle, type StarterStyle } from "./starterStyles";
import { themeLookKeys } from "./themeLook";
import { applyLook } from "./themeSwitch";

export type ButtonShape = { style: "solid" | "outline" | "soft"; radius: number; capitals: boolean };
export type Look = {
  id: string; name: string; colors: { paper: string; second: string; ink: string; accent: string }; font: string; weight?: number | string;
  button?: Partial<ButtonShape>;
  /** Puts it on every page; missing on the look the owner made, which is already on. */
  apply?: (design: any) => any;
  /** A colour theme every starter comes in: under "More colours". */
  shared?: boolean;
};

const PAIRED: Record<string, [font: string, button: ButtonShape]> = {
  light: ["modern-serif", { style: "solid", radius: 0, capitals: false }],
  cotton: ["soft-serif", { style: "solid", radius: 999, capitals: false }],
  newsprint: ["bookish", { style: "outline", radius: 0, capitals: false }],
  bookcloth: ["editorial", { style: "outline", radius: 3, capitals: false }],
  sage: ["journal", { style: "solid", radius: 10, capitals: false }],
  cobalt: ["clean", { style: "solid", radius: 6, capitals: false }],
  lantern: ["studio", { style: "solid", radius: 999, capitals: false }],
  ink: ["poster", { style: "solid", radius: 0, capitals: true }],
};

/** The four corners offered one by one; any other number stays under Every setting. */
export const BUTTON_CORNERS = [["Square", 0], ["Slight", 4], ["Round", 12], ["Pill", 999]] as const;
export const BUTTON_STYLES = [["Filled", "solid"], ["Outline", "outline"], ["Soft", "soft"]] as const;

/** Outline and soft buttons draw their words in the button's colour on the page, so that colour has to read there. */
function readableButtons(design: any): any {
  const { buttonColor, backgroundColor } = design;
  if ((design.buttonStyle || "solid") === "solid" || !buttonColor || !backgroundColor) return design;
  const next = withContrast(buttonColor, backgroundColor, 4.5);
  return next === buttonColor ? design : applyThemeKeysToSurfaces(design, { buttonColor: next, buttonTextColor: readableOn(next) });
}

/** The same button on every page. */
export const applyButton = (design: any, b: Partial<ButtonShape>): any => readableButtons(applyThemeKeysToSurfaces(design, {
  ...(b.style ? { buttonStyle: b.style, buttonStyleEverywhere: true } : {}), ...(b.radius !== undefined ? { buttonRadius: b.radius } : {}), ...(b.capitals !== undefined ? { buttonUppercase: b.capitals, buttonUppercaseEverywhere: true } : {}),
}));

const buttonOf = (k: any): Partial<ButtonShape> => ({ style: k?.buttonStyle || undefined, radius: k?.buttonRadius ?? undefined, capitals: k?.buttonUppercase ?? undefined });
const fromKeys = (id: string, name: string, k: any, apply?: Look["apply"]): Look => ({
  id, name, font: String(k?.headingFont || ""), weight: k?.headingWeight, button: buttonOf(k), apply,
  colors: { paper: k?.backgroundColor || "", second: k?.surfaceColor || k?.secondaryColor || k?.backgroundColor || "", ink: k?.textColor || "", accent: k?.primaryColor || "" },
});
/** Something the shop never set can't make its look a different one. */
const same = (offered: Look, now: Look) => offered.font === now.font
  && (["paper", "ink", "accent"] as const).every(k => String(offered.colors[k]).toLowerCase() === String(now.colors[k]).toLowerCase())
  && (["style", "radius", "capitals"] as const).every(k => now.button?.[k] === undefined || offered.button?.[k] === undefined || now.button[k] === offered.button[k]);

/** What to offer, and which one the shop wears. A look the owner changed since is shown first, as their own. */
export function looksFor(design: any, starterStyles: StarterStyle[] = [], surfaceIds?: string[]): { looks: Look[]; current: string } {
  const starter = starterStyles.length > 1 ? libraryLook(design?.themeBase?.id) : null;
  const offered = starter
    ? starterStyles.map(s => { const theme = withStyle(starter, s.id); return { ...fromKeys(s.id, s.name, themeLookKeys(theme, {}), d => applyLook(d, theme, surfaceIds)), shared: s.shared }; })
    : SITE_PALETTES.map((p): Look => {
      const [font, button] = PAIRED[p.id], pair = SITE_FONTS.find(f => f.id === font)!;
      return { id: p.id, name: p.label, colors: { paper: p.bg, second: p.band, ink: p.text, accent: p.accent }, font: pair.heading, weight: pair.headingWeight, button,
        apply: d => applyButton(applyPairing(applyPalette(d, p), pair), button) };
    });
  const now = fromKeys("yours", "Yours", design), on = offered.find(l => same(l, now));
  return on || !now.colors.paper ? { looks: offered, current: on?.id || "" } : { looks: [now, ...offered], current: "yours" };
}

const FROM_LOGO: Record<string, string> = { "logo-light": "On a light page", "logo-dark": "On a dark page", "logo-bold": "All over" };

/** The shop's own letters and buttons in its logo's colours. Empty when the logo is only black, white or grey. */
export function logoLooks(design: any, colours: string[]): { looks: Look[]; current: string } {
  const [r, g, b] = parseColor(brandAccent(colours) || "") || [0, 0, 0];
  if (Math.max(r, g, b) - Math.min(r, g, b) < 24) return { looks: [], current: "" };
  const looks = palettesFromColours(colours).filter(p => p.id in FROM_LOGO).map((p): Look => {
    const band = mixColors(p.accent, p.bg, 0.16);
    return { id: p.id, name: FROM_LOGO[p.id], colors: { paper: p.bg, second: band, ink: p.text, accent: p.accent }, font: design?.headingFont || "", weight: design?.headingWeight,
      apply: d => readableButtons(applyPalette(d, { ...p, band })) };
  });
  return { looks, current: looks.find(l => same(l, fromKeys("yours", "", design)))?.id || "" };
}
