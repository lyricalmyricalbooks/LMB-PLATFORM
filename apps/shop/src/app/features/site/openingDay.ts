// A new shop's website before its first products (30 December 2026, docs/agent-notes/studio/2026-12-30-opening-day.md).
// Until a shop has four products of its own, the empty places show wrapped things in the starter's own colours and the parts
// that still carry the starter's sample words say when the shop opens. Everything here happens as the page is drawn: nothing is
// saved, no wrapped thing is a product (no name, price or address), and a part the owner edited is left as they made it.
import { shopName } from "../../../shared/shopIdentity";
import { selectBooks, sectionBookQuery } from "./merchandising";
import { getCopy } from "./storeCopy";
import { siteHref } from "./siteHref";

/** What scripts/build-wrapped.mjs drew for each starter beside its twelve things (checked by openingDay.test.ts). */
type Pictures = { opening?: number; phone?: true; wide?: true; pair?: true; steps?: true };
export const OPENING_PICTURES: Record<string, Pictures> = {
  "starter-ritual": {},
  "starter-wardrobe": { opening: 2, wide: true },
  "aurel-editorial": { opening: 2, wide: true },
  "starter-warehouse": { opening: 1, phone: true, wide: true },
  "starter-commission": { opening: 4, wide: true },
  "starter-toolroom": { opening: 1, phone: true },
  "starter-expedition": { opening: 1, phone: true, wide: true },
  "starter-gallery": { opening: 1 },
  "starter-residence": { opening: 1 },
  "starter-larder": { opening: 4, wide: true },
  "juniper-catalogue": { opening: 1, phone: true, wide: true },
  "juniper-slow-season": { opening: 2, wide: true },
  "starter-homeware": { opening: 1, phone: true, pair: true },
  "starter-denim": { opening: 1, phone: true, pair: true },
  "starter-photobooks": { opening: 1, phone: true },
  "starter-riso": { opening: 1, phone: true },
  "starter-mural": {},
  "starter-spectrum": {},
  "starter-roster": { steps: true },
  "starter-tableau": { opening: 3 },
  "starter-duo": { opening: 3 },
};

/** The websites that sell time: a clock sign stands where the price list goes until the shop first takes bookings. `tint`: in the
 *  colours of the page's own big tile, so it follows the colours the owner picks. */
export const SIGNS: Record<string, { tint?: boolean }> = { "starter-salon": {}, "starter-workshop": { tint: true } };

/** From this many products of its own a shop looks as its starter does. */
export const FULL_FROM = 4;
/** Where "Tell me when" leads: TellMeWhen.tsx opens on it, so every starter's own button and link can carry it. */
export const TELL_ME_WHEN = "#tell-me-when";

/** `sign`: the shop waits for its first bookings, not its first products. */
export type Opening = { starter: string; own: number; signUp: boolean; sign?: true };

/** Whether the shop still has empty places to fill, and what for. Null: the page is drawn as it always was. */
export function openingState(design: any, books: any[] | null | undefined, shop: { signUp: boolean; services?: boolean; unopened?: boolean }): Opening | null {
  const starter = String(design?.themeBase?.id || "");
  if (Object.hasOwn(SIGNS, starter)) return shop.unopened && design?.openingDay !== false ? { starter, own: selectBooks(books || []).length, signUp: shop.signUp, sign: true } : null;
  if (!Object.hasOwn(OPENING_PICTURES, starter) || design?.openingDay === false || shop.services) return null;
  if ((books || []).some((b) => b?.sample)) return null;
  const own = selectBooks(books || []).length;
  return own < FULL_FROM ? { starter, own, signUp: shop.signUp } : null;
}

const linesOf = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
/** "We open very soon" over four places: a word each, the last taking whatever is left. */
export function spreadWords(text: string, places: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= places) return Array.from({ length: places }, (_, i) => words[i] || "");
  const each = Math.floor(words.length / places), more = words.length % places;
  let at = 0;
  return Array.from({ length: places }, (_, i) => words.slice(at, (at += each + (i >= places - more ? 1 : 0))).join(" "));
}

const BASE = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
const picture = (starter: string, name: string | number) => `${BASE}starters/wrapped/${starter}/${name}.svg`;
export const isWrapped = (product: any): boolean => product?.wrapped === true;
/** Marks a wrapped thing's card: it can't be pressed, reached with the keyboard or read as a product. */
export const wrappedAttrs = (product: any): Record<string, any> => (isWrapped(product) ? { inert: true, "data-wrapped": "" } : {});

/** The `n`th wrapped thing, in the shape of a product so every kind of card can draw it. */
export function wrappedThing(starter: string, n: number, design: any): any {
  const says = linesOf(getCopy(design, "openingCards")), id = `wrapped-${n + 1}`;
  // On a page of colours the first three are drawn for the first colour, the next three for the second.
  return { id, slug: id, wrapped: true, band: Math.floor((n % 12) / 3), title: says.length ? says[n % says.length] : "", photos: [{ url: picture(starter, (n % 12) + 1) }] };
}

/** The shop page in bands takes one thing of each colour in turn. */
export const eachColour = (n: number): number => (n % 4) * 3 + (Math.floor(n / 4) % 3);

/** A row's or a page's products with wrapped things after them, up to `places`. */
export const filled = (own: any[], places: number, opening: Opening, design: any, from = 0, order = (n: number) => n): any[] =>
  [...own, ...Array.from({ length: Math.max(0, places - own.length) }, (_, i) => wrappedThing(opening.starter, order(from + i), design))];

const ROW_LIMITS: Record<string, [usual: number, most: number]> = { wall: [12, 24], band: [3, 4], line: [6, 12], halves: [5, 12] };
/** How many places a product row has. An owner's row fills its last line only. */
function placesIn(settings: any, own?: number): number {
  const [usual, most] = ROW_LIMITS[settings?.gridStyle] ?? [12, 24], limit = Math.max(1, Math.min(most, Number(settings?.productLimit) || usual));
  if (own === undefined || ROW_LIMITS[settings?.gridStyle]) return limit;
  const across = Math.max(1, Math.min(6, Number(settings?.columnsDesktop) || 3));
  return Math.max(own, Math.min(limit, Math.max(1, Math.ceil(own / across)) * across));
}

/** A picture swapped for a drawn one: the old one's crop, size and description go with it. */
function withPicture(settings: any, field: string, url: string): any {
  const next = Object.fromEntries(Object.entries(settings).filter(([key]) => !key.startsWith(`${field}__`)));
  return { ...next, [field]: url };
}

/**
 * The Home page of a website that sells time, before the shop first takes bookings: the opening says so over its own picture, the
 * clock sign stands in the price list's place, and the parts about the sample shop wait. A row of products stays once it has some.
 */
function signSections(sections: any[], { starter, own, signUp }: Opening, design: any): any[] {
  const say = (key: string) => getCopy(design, key, { shop: shopName(design) });
  const button = signUp ? { text: say("openingButton"), url: TELL_ME_WHEN } : { text: "", url: "" };
  const tile = SIGNS[starter].tint ? sections.flatMap((s) => s.settings?.items || []).find((item: any) => item?.size === "big" && item.tileColor) : null;
  const tint = tile ? { bgColor: tile.tileColor, headingColor: tile.tileTextColor, bodyColor: tile.tileTextColor } : {};
  let signs = 0;
  return sections.map((s, i) => {
    if (s.sample !== true || (own > 0 && s.type === "ProductShowcaseGridSection")) return s;
    if (i === 0) return { ...s, settings: { ...s.settings, eyebrow: "", title: say("openingTitle"), body: say(signUp ? "openingSignLine" : "openingSignLineOnly"), ctaText: button.text, ctaUrl: button.url, secondaryCtaText: "", secondaryCtaUrl: "" } };
    if ((s.type !== "ServiceMenuSection" && s.type !== "BookTimeSection") || signs++) return null;
    return { ...s, type: "MulticolumnSection", settings: {
      cardStyle: "halves", textTransform: "none", customClass: "fm-sign", ...tint, imageUrl: picture(starter, "sign"), imageAlt: "",
      title: say("openingSignTitle"), items: stepsOf(say("openingSignSteps")), __button: button.text ? button : undefined,
    } };
  }).filter(Boolean);
}

/** "Now: We wrap the first things." on each line, as a short word and what happens. */
const stepsOf = (text: string) => linesOf(text).map((line) => { const cut = line.indexOf(":"); return cut > 0 ? { title: line.slice(0, cut).trim(), body: line.slice(cut + 1).trim() } : { title: line, body: "" }; });

/**
 * The Home page's parts while the shop is opening. Parts still marked `sample` say the opening's words over drawn pictures; the
 * ones only about the sample shop (its questions, its team, its other collages) wait. Every product row shares one run of
 * products: the shop's own first, then wrapped things, so each product added takes the place of the next wrapped one.
 */
export function openingSections(sections: any[], books: any[] | null | undefined, opening: Opening, design: any): any[] {
  if (opening.sign) return signSections(sections, opening, design);
  const { starter, own: count, signUp } = opening, has = OPENING_PICTURES[starter], started = count > 0;
  const say = (key: string) => getCopy(design, key, { shop: shopName(design) });
  const title = say(started ? "openingStartedTitle" : "openingTitle");
  const line = say(started ? "openingStartedLine" : signUp ? "openingLine" : "openingLineOnly");
  const button = started ? { text: say("openingStartedButton"), url: "/collections/all" } : signUp ? { text: say("openingButton"), url: TELL_ME_WHEN } : { text: "", url: "" };
  // For a part with no button of its own.
  const action = button.text ? { text: button.text, url: started ? siteHref(button.url) : button.url } : undefined;
  const both = `${title}${/[.!?…]$/.test(title) ? "" : "."} ${line}`;
  const opens = { eyebrow: "", title, body: line, ctaText: button.text, ctaUrl: button.url, secondaryCtaText: "", secondaryCtaUrl: "", captionLeft: "", captionRight: "" };
  const draw = (name: string | number) => picture(starter, name);
  const openingPicture = (i: number) => draw(i ? `opening-${i + 1}` : "opening");

  const own = selectBooks(books || []);
  let used = 0, wrapped = 0;
  // `from`: a band's own three, drawn in its colour; every other row takes the next ones along.
  const next = (places: number, from?: number): any[] => {
    const real = own.slice(used, used + places), row = filled(real, places, opening, design, from === undefined ? wrapped : from + real.length);
    used += real.length; wrapped += row.length - real.length;
    return row;
  };

  const rows = sections.filter((s) => s.type === "ProductShowcaseGridSection");
  // An owner's own row keeps the products they chose. When no row would show any of the shop's, the first one starts with them.
  const chosen = new Map(rows.filter((s) => s.sample !== true).map((s) => [s, selectBooks(books || [], sectionBookQuery(s.settings, design?.categories))] as const));
  const lost = own.length > 0 && !rows.some((s) => s.sample === true) && ![...chosen.values()].some((list) => list.length);

  let plainRows = 0, bands = 0, scenes = 0, halves = 0, between = 0;
  const change = (s: any, first: boolean): any | null => {
    const set = s.settings || {}, as = (settings: any) => ({ ...s, settings: { ...set, ...settings } });
    if (s.type === "ProductShowcaseGridSection") {
      const style = String(set.gridStyle || "");
      const row = (settings: any, from?: number) => {
        const things = next(placesIn({ ...set, ...settings }), from);
        return as({ eyebrow: "", note: "", linkText: "", showBar: false, showPick: false, showLabels: false, ...settings, __row: things, __standIn: undefined });
      };
      const more = started ? { linkText: say("headerButtonLabel"), linkUrl: "/collections/all" } : {};
      if (style === "band") {
        const at = bands++;
        return row({ title: spreadWords(say("openingBands"), 4)[at % 4], ...(set.bgColor ? {} : { __turn: at }), ...(at ? {} : { note: both, linkText: button.text, linkUrl: button.url }) }, at * 3);
      }
      if (style === "rows") return row({ note: first ? both : "", title: first ? "" : say("openingRowOne"), ...(first ? { linkText: button.text, linkUrl: button.url } : {}) });
      if (style === "wall" && first) return row({ title, note: line, linkText: button.text, linkUrl: button.url });
      if (style === "halves") {
        const at = halves++;
        const pictured = withPicture(set, "leadImageUrl", openingPicture(at ? 2 : 0));
        return { ...s, settings: { ...pictured, ...row({ title: at ? say("openingRowTwo") : title, note: at ? "" : line, linkText: at ? "" : button.text, linkUrl: at ? "" : button.url }).settings, leadImageUrl: pictured.leadImageUrl, leadImageAlt: "" } };
      }
      if (style === "line") return row({ title: say(started ? "openingRowStarted" : "openingRowOne"), productLimit: 5 });
      const at = plainRows++;
      if (at > 1) return null;
      const named = { title: say(at ? "openingRowTwo" : started ? "openingRowStarted" : "openingRowOne"), leadImageUrl: "", ...(at ? {} : more) };
      // A list of names has nothing to name yet: the same row as cards.
      return row(style === "names" ? { ...named, gridStyle: "plain", productLimit: 4, columnsDesktop: 4, columnsMobile: 2 } : named);
    }
    if (s.type === "ShoppablePhotoSection" && set.layout === "scene") {
      const at = scenes++;
      const words = at === 0 ? { title, body: line, __button: action } : { title: say(at === 1 ? "openingPicture" : "openingPictureTwo"), body: "" };
      return { ...s, settings: { ...withPicture(set, "imageUrl", openingPicture(at)), ...words, eyebrow: "", imageAlt: "", items: [], blocks: [] } };
    }
    if (s.type === "MulticolumnSection" && (set.cardStyle === "notes" || set.cardStyle === "halves") && (has.steps || starter === "starter-duo") && !started && !between++) {
      const steps = stepsOf(say("openingSteps"));
      return steps.length ? { ...s, settings: { ...withPicture(set, "imageUrl", has.steps ? draw("steps") : openingPicture(1)), title: say("openingStepsTitle"), subtitle: "", imageAlt: "", items: steps, blocks: undefined } } : null;
    }
    if (first) return openingPart(s, set);
    // One picture between the rows: the starter's own two joined ones, else its wide one.
    if (!between && has.pair && s.type === "ImageCollageSection" && set.layout === "joined") {
      between++;
      return as({ title: "", items: [["pair", "openingPicture"], ["pair-2", "openingPictureTwo"]].map(([file, words]) => ({ imageUrl: draw(file), alt: "", title: say(words), caption: "", linkText: "", linkUrl: "" })), blocks: undefined });
    }
    if (!between && has.wide && s.type === "CollectionListSection" && set.design === "wide" && (set.items || []).length === 1) {
      between++;
      return as({ title: "", subtitle: "", items: [{ imageUrl: draw("wide"), title: say("openingPicture"), subtitle: "", linkUrl: "" }], blocks: undefined });
    }
    return null;
  };

  const openingPart = (s: any, set: any): any | null => {
    if (s.type === "PhotoOpeningSection" || s.type === "SplitOpeningSection") {
      let settings = withPicture(set, "imageUrl", openingPicture(0));
      settings = withPicture(settings, "secondImageUrl", (has.opening || 0) > 1 ? openingPicture(1) : "");
      settings = withPicture(settings, "phoneImageUrl", has.phone ? draw("opening-phone") : "");
      return { ...s, settings: { ...settings, ...opens, imageAlt: "", secondImageAlt: "" } };
    }
    if (s.type === "ImageCollageSection" && set.layout === "tiles") {
      let shown = 0, said = 0;
      const items = (set.items || []).map((item: any) => item.imageUrl
        ? { ...withPicture(item, "imageUrl", draw(12 - shown++)), alt: "", title: "", linkUrl: "" }
        : said++ ? { ...item, title: line, caption: "", linkUrl: "" } : { ...item, title, caption: button.text, linkUrl: button.url });
      return { ...s, settings: { ...set, items, blocks: undefined } };
    }
    if (s.type === "ImageCollageSection") {
      const items = (set.items || []).map((item: any, i: number) => ({ ...withPicture(item, "imageUrl", openingPicture(i % (has.opening || 1))), alt: "", title: "", caption: "" }));
      return { ...s, settings: { ...set, ...opens, items, blocks: undefined } };
    }
    if (s.type === "CollectionListSection") {
      const names = set.design === "names" ? spreadWords(say(started ? "openingBands" : "openingNames"), 4) : [say("openingPicture"), say("openingPictureTwo")];
      const items = names.map((name, i) => ({ imageUrl: openingPicture(i), title: name, subtitle: "", linkUrl: button.url })).filter((item) => item.title);
      return { ...s, settings: { ...set, title, subtitle: line, items, blocks: undefined } };
    }
    if (s.type === "ShoppablePhotoSection") return { ...s, settings: { ...withPicture(set, "imageUrl", openingPicture(0)), title, body: line, __button: action, imageAlt: "", items: [], blocks: [] } };
    return null;
  };

  const page = sections.map((s, i) => {
    if (s.sample === true) return change(s, i === 0);
    if (!chosen.has(s)) return s;
    const list = lost && s === rows[0] ? own : chosen.get(s)!, places = placesIn(s.settings, list.length), row = filled(list.slice(0, places), places, opening, design, wrapped);
    wrapped += row.filter(isWrapped).length;
    return { ...s, settings: { ...s.settings, __row: row } };
  }).filter(Boolean);
  // The questions that closed the page are gone: a row of cards or a picture with words under it now ends it, clear of the footer.
  const last = page.at(-1);
  if (last?.sample === true && (last.type === "CollectionListSection" || (last.type === "ProductShowcaseGridSection" && ["", "plain"].includes(last.settings.gridStyle || "")))) page[page.length - 1] = { ...last, settings: { paddingBottom: 72, ...last.settings } };
  return page;
}
