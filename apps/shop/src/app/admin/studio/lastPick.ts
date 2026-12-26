// What you pick last always shows (26 December 2026). Some things on a website can be coloured in two places: a colour set
// for the whole part, or one colour of its own. One of the two has to win on the page, so without this the other one looked
// broken: a checkout background stayed hidden under the page's colours, and header colours under a see-through header.
// Picking a value now clears the other choice for the same thing, in the same step, so one Undo brings both back. Pure.
import { writeDesignValue } from "../../features/site/designModel";

type Rule = { match: RegExp; /** Set back on the whole website. */ clear?: Record<string, any>; /** Set back on one page. */ page?: { surface: string; keys: string[] } };
const RULES: Rule[] = [
  { match: /^(headerBg|headerColor)$/, clear: { "elementSchemes.header": undefined } },
  { match: /^(headerBg|elementSchemes\.header)$/, clear: { transparentHeader: false, headerOnPhoto: "" } },
  { match: /^footer(Bg|TextColor|HeadingColor|LinkHoverColor|DividerColor)$/, clear: { "elementSchemes.footer": undefined } },
  { match: /^cartDrawer(Bg|Text|Border|Muted)$/, clear: { "elementSchemes.cartDrawer": undefined } },
  { match: /^pdpCard(Bg|DividerColor)$/, clear: { "elementSchemes.buyCard": undefined } },
  { match: /^product(TitleColor|PriceColor)$/, clear: { "elementSchemes.cards": undefined } },
  { match: /^checkout(BgColor|AccentColor)$/, page: { surface: "cartPage", keys: ["pageSchemeId"] } },
];
const EVERYWHERE = /^button(Style|Uppercase|Shadow)$/;
const isSet = (v: any) => v !== undefined && v !== null && v !== "";
const read = (design: any, path: string) => path.split(".").reduce((n: any, k) => n?.[k], design);

/** `design`, where `key` was just given `value`, without the other choices that would hide it. */
export function lastPickShows(design: any, key: string, value: any): any {
  if (!isSet(value)) return design;
  // The buttons' style, capitals and shadow reach every section from the first time each is picked (buttonStyleEverywhere.ts).
  const everywhere = EVERYWHERE.test(key) ? `${key}Everywhere` : "";
  let next = everywhere && !design?.[everywhere] ? writeDesignValue(design, everywhere, true, "all") : design;
  for (const rule of RULES) {
    if (!rule.match.test(key)) continue;
    // Only what is really there is put back, so an untouched website gains no settings.
    for (const [other, off] of Object.entries(rule.clear || {})) if (read(next, other)) next = writeDesignValue(next, other, off, "all");
    for (const other of rule.page?.keys || []) if (next?.[rule.page!.surface]?.[other]) next = writeDesignValue(next, other, undefined, { surface: rule.page!.surface });
  }
  return next;
}
