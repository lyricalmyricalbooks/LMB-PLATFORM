// The looks offered under Look (designer step 3, 23 December 2026): one click changes the colours and the lettering of
// every page. A website built on a starter offers that starter's own colour versions; any other website offers these
// eight, each a palette with a font pairing that suits it. Pure; StudioLook.tsx shows them.
import { libraryLook } from "../lookGallery";
import { applyPairing, applyPalette, SITE_FONTS, SITE_PALETTES } from "./siteStyles";
import { withStyle, type StarterStyle } from "./starterStyles";
import { themeLookKeys } from "./themeLook";
import { applyLook } from "./themeSwitch";

export type Look = {
  id: string; name: string; colors: { paper: string; second: string; ink: string; accent: string }; font: string; weight?: number | string;
  /** Puts it on every page; missing on the look the owner made, which is already on. */
  apply?: (design: any) => any;
};

const PAIRED: Record<string, string> = {
  light: "modern-serif", cotton: "soft-serif", newsprint: "bookish", bookcloth: "editorial", sage: "journal", cobalt: "clean", lantern: "studio", ink: "poster",
};

const fromKeys = (id: string, name: string, k: any, apply?: Look["apply"]): Look => ({
  id, name, font: String(k?.headingFont || ""), weight: k?.headingWeight, apply,
  colors: { paper: k?.backgroundColor || "", second: k?.surfaceColor || k?.secondaryColor || k?.backgroundColor || "", ink: k?.textColor || "", accent: k?.primaryColor || "" },
});
const same = (a: Look, b: Look) => a.font === b.font && (["paper", "ink", "accent"] as const).every(k => String(a.colors[k]).toLowerCase() === String(b.colors[k]).toLowerCase());

/** What to offer, and which one the shop wears. A look the owner changed since is shown first, as their own. */
export function looksFor(design: any, starterStyles: StarterStyle[] = [], surfaceIds?: string[]): { looks: Look[]; current: string } {
  const starter = starterStyles.length > 1 ? libraryLook(design?.themeBase?.id) : null;
  const offered = starter
    ? starterStyles.map(s => { const theme = withStyle(starter, s.id); return fromKeys(s.id, s.name, themeLookKeys(theme, {}), d => applyLook(d, theme, surfaceIds)); })
    : SITE_PALETTES.map(p => {
      const pair = SITE_FONTS.find(f => f.id === PAIRED[p.id])!;
      return { id: p.id, name: p.label, colors: { paper: p.bg, second: p.band, ink: p.text, accent: p.accent }, font: pair.heading, weight: pair.headingWeight, apply: (d: any) => applyPairing(applyPalette(d, p), pair) };
    });
  const now = fromKeys("yours", "Yours", design), on = offered.find(l => same(l, now));
  return on || !now.colors.paper ? { looks: offered, current: on?.id || "" } : { looks: [now, ...offered], current: "yours" };
}
