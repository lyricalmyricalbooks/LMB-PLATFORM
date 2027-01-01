// @vitest-environment jsdom
// Draws every part the designer can add, in every layout it has, and changes each of its settings one at a time. A setting the
// designer shows has to change the page, and one `partSettings.ts` keeps waiting must not. Both ways, so a new layout or a new
// setting is checked with nothing to add here. Then the same for each part of every starter website, as the starter sets it.
import { createElement as h } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

const site = vi.hoisted(() => ({ data: {} as any }));
vi.mock("../../features/site/useSiteData", () => ({ useSiteData: () => site.data, useLiveDesign: () => site.data.settings?.design || {} }));
vi.mock("../../../lib/firebase", () => ({ firestore: {}, db: {}, auth: {} }));
(globalThis as any).fetch = () => Promise.reject(new Error("offline"));
history.replaceState(null, "", "/?preview=true");
(window as any).__studioPreviewState = { settings: {} };

const { SectionList } = await import("../../components/sectionRender");
const { CurrentPageContext } = await import("../../components/SectionComponents");
const { CurrencyProvider } = await import("../../CurrencyContext");
const { CartProvider } = await import("../../CartContext");
const { shopDrawingUrl } = await import("../../features/site/shopDrawing");
const X = await import("../ThemeEditorExtensions");
const { STARTER_SITES, libraryLook } = await import("../lookGallery");
const { applyStarter, starterForShop } = await import("./starterDesign");
const { starterSampleBooks } = await import("./presetContent");
const { normalizeDesign } = await import("./studioModel");
const { appliesNow } = await import("./inspectorState");
const { layoutUses } = await import("./partSettings");
const { defaultSettings } = await import("../defaultSettings");
const { shareSitePages } = await import("../../features/site/sitePages");
const { setShopSocial } = await import("../../features/site/shopSocial");
const { sitePageStyle } = await import("../../features/site/PageView");
const { isPagePart } = await import("../../features/site/pageParts");

const theme: any = libraryLook("starter-denim");
const design: any = normalizeDesign(applyStarter({}, theme, X.getSectionMeta as any, undefined, undefined, { sample: true }), defaultSettings().design);
const books = starterSampleBooks(theme).map((b: any, i: number) => ({ ...b, format: i % 2 ? "Paperback" : "Hardcover", ...(i === 5 && { comingSoon: true, launchAt: "2099-01-01T12:00:00Z" }) }));
books.splice(1, 0, { id: "sale", slug: "sale", title: "On sale", status: "published", retailPrice: 40, isOnSale: true, salePrice: 20, categories: books[0].categories, photos: books[0].photos } as any);
const categories = [...new Set(books.flatMap((b: any) => b.categories || []))] as string[];
const post = { title: "Our story", body: "<p>One.</p><h2>Two</h2><p>Three.</p>", postDate: "2026-11-02", postAuthor: "Mara", postTags: ["News"], postCover: "/cover.jpg" };
const named = (list: any[]) => [...new Set(list.flatMap((b: any) => b.categories || []))].map((name) => ({ name }));
design.categories = named(books);
site.data = { books, settings: { design }, pages: [1, 2, 3, 4].map((n) => ({ id: `p${n}`, slug: `p${n}`, published: true, status: "published", kind: "post", ...post, tags: [n % 2 ? "News" : "Notes"], title: `Post ${n}`, excerpt: `About ${n}` })) };

shareSitePages(site.data.pages);
setShopSocial({ social: { instagram: "https://instagram.com/example" } });

/** Bookings and reviews arrive after the page has drawn, so those parts are drawn as a browser does. */
const ARRIVES_LATER = new Set(["BookTimeSection", "ServiceMenuSection", "BookingTeamSection", "BookingHoursSection", "BookCallSection", "ClientReviewsSection", "FollowUsSection", "LaunchSection"]);
let shop = { design, books };
const tree = (section: any) => h(StaticRouter, { location: "/" }, h(CurrencyProvider, null, h(CartProvider, null, h(CurrentPageContext.Provider, { value: { ...post, pageStyle: sitePageStyle(shop.design, "") } } as any,
  h(SectionList, { sections: [section], books: shop.books, design: shop.design, enableAnimations: false, colorSchemes: shop.design.colorSchemes, dataSection: "x" } as any)))));
async function draw(section: any): Promise<string> {
  if (!ARRIVES_LATER.has(section.type)) return renderToStaticMarkup(tree(section));
  const host = document.createElement("div"), root = createRoot(host);
  flushSync(() => root.render(tree(section)));
  for (let i = 0; i < 3; i++) await new Promise((done) => setTimeout(done, 0));
  const html = host.innerHTML;
  root.unmount();
  return html.replace(/_r_\w+_/g, "id"); // React numbers these anew at every drawing
}

// The same "random" choices on every run.
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (list: any[]) => list[Math.floor(rnd() * list.length)];
let n = 0;
/** Something an owner could put in this setting; undefined for the kinds that have a board of their own. */
function fill(f: any): any {
  n++;
  switch (f.kind) {
    case "toggle": return rnd() < 0.6;
    case "select": return pick(f.options.map((o: any) => o.value));
    case "color": return pick(["#13a37f", "#a31357", "#224488"]);
    case "range": case "number": { const lo = f.min ?? 0, hi = f.max ?? 40, step = f.step || 1; if (rnd() < 0.4) return pick([lo, hi]); return Number((lo + Math.round((rnd() * (hi - lo)) / step) * step).toFixed(3)); }
    case "image": return `/photo-${n}.jpg`;
    case "video": return `https://example.com/${n}.mp4`;
    case "link": return rnd() < 0.3 ? `/collections/${pick(categories).toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : `/page/p${n}`;
    case "html": return `<p>Words ${n}</p>`;
    case "text": case "richtext": return `Words ${n}`;
    case "textarea": return `Words ${n}\nMore ${n}`;
    case "font": return pick(["Oswald", "Lora"]);
    case "book": return pick(shop.books).slug;
    case "books": return shop.books.slice(Math.floor(rnd() * 3), 6).map((b: any) => b.slug).join(",");
    case "category": return pick([...new Set(shop.books.flatMap((b: any) => b.categories || []))]);
    case "date": return pick(["2027-05-01", "2028-06-02"]);
    default: return undefined;
  }
}
const LOOKS = new Set(["design", "layout", "gridStyle", "cardStyle", "look", "wordsLook"]);

/** Settings a still drawing can't show: they wait for a shopper to do something. Each with what brings it out. */
const SHOWS_LATER: Record<string, [when: string, keys: string]> = {
  ImageBannerSection: ["a button is pressed", "ctaUrl secondaryCtaUrl"],
  FAQSection: ["a search finds nothing", "noMatchText"],
  NewsletterSection: ["the form is sent", "successMessage errorMessage"],
  NewsletterPopupSection: ["the form is sent", "successMessage errorMessage"],
  ContactFormSection: ["the form is sent", "sendingLabel successMessage errorMessage"],
  FormSection: ["the form is filled in and sent", "formName otherPlaceholder missingMessage sendingLabel successMessage errorMessage"],
  SlideshowSection: ["time passes", "autoplay autoplaySpeed"],
  ProductCoverCarouselSection: ["time passes, or the button is pressed", "autoplayMs ctaUrl"],
  ShoppablePhotoSection: ["a dot is pressed", "addText addedText soldOutText viewText closeText showPrices"],
  LookbookSection: ["a dot is pressed", "addText addedText soldOutText viewText closeText showPrices"],
  HeroSection: ["a button is pressed", "ctaUrl secondaryCtaUrl"],
  BlogPostsSection: ["the shop has no posts", "emptyText"],
  BuildBoxSection: ["something is put in the box", "soFarText addText removeText inBoxText soldOutText failedText showFreeDelivery freeAwayText freeDoneText"],
  StickyAddToBagSection: ["the page is scrolled", "ctaText optionsText soldOutText addedText showPrice showOnPhonesOnly"],
  ProductShowcaseGridSection: ["it is the name of a choice the products have, or every product says how tall it is", "pickName lineScale"],
  PricingTableSection: ["it is the name of one of the plans", "highlightPlan"],
};
/** Settings that wait because nothing would look different, although the page's code notes them. */
const LOOKS_THE_SAME: Record<string, string> = {
  PageContentSection: "titleSizePx titleSizePxMobile photoSide", // no title; no photo
  ContactFormSection: "fieldColor", // lines, not filled boxes
  ProductShowcaseGridSection: "leadSide columnsDesktop", // no photo beside the names; no products at all
};

describe("each setting the designer shows for a part", () => {
  const parts = (X.SECTION_REGISTRY as any[]).filter((r) => !isPagePart(r.type));
  it.each(parts.map((r) => [r.type, r] as const))("%s: changes the page, and the ones left out wouldn't", async (type, meta) => {
    seed = 1;
    const all: any[] = X.getSectionFields(type) as any, key = X.getBlocksKey(type), cards: any[] = X.getBlockFields(type) as any;
    const looks = all.filter((f) => LOOKS.has(f.key) && f.kind === "select"), rest = all.filter((f) => !LOOKS.has(f.key));
    let combos: any[] = [{}];
    for (const look of looks) combos = combos.flatMap((c) => look.options.map((o: any) => ({ ...c, [look.key]: o.value })));
    const wrong = new Set<string>(), later = new Set(SHOWS_LATER[type]?.[1].split(" "));
    for (const combo of combos) {
      const seen = new Set<string>(), alive = new Set<string>();
      for (let round = 0; round < 40; round++) {
        if (round >= 6 && [...seen].every((k) => alive.has(k))) break;
        const s: any = { ...(meta.defaults || {}) };
        for (const f of rest) { const v = fill(f); if (v !== undefined && rnd() < 0.85) s[f.key] = v; }
        Object.assign(s, combo);
        if (cards.length) s[key] = round % 5 === 4 ? [] : [0, 1, 2, 3].map((i) => ({ id: `b${i}`, ...Object.fromEntries(cards.filter((f) => f.kind !== "list").map((f) => [f.key, rnd() < 0.8 ? fill(f) : undefined]).filter(([, v]) => v !== undefined)) }));
        const base = await draw({ id: "s", type, settings: s });
        const changes = async (f: any, make: (v: any) => any) => {
          for (let k = 0; k < 3; k++) { const v = fill(f); if (v === undefined) return true; if (await draw({ id: "s", type, settings: make(v) }) !== base) return true; }
          return false;
        };
        for (const f of rest) {
          const shown = layoutUses(type, f.key, s) && appliesNow(f, all, s);
          if (shown && !later.has(f.key)) seen.add(f.key);
          if ((shown ? alive.has(f.key) : round >= 6) || !(await changes(f, (v) => ({ ...s, [f.key]: v })))) continue;
          if (shown) alive.add(f.key); else if (!LOOKS_THE_SAME[type]?.split(" ").includes(f.key)) wrong.add(`"${f.label}" (${f.key}) is left out but changes the page ${JSON.stringify(combo)}`);
        }
        for (const f of cards) {
          if (f.kind === "list" || !s[key].length) continue;
          const id = `card.${f.key}`, i = Math.floor(rnd() * s[key].length), shown = layoutUses(type, f.key, s, s[key][i]);
          if (shown) seen.add(id);
          if ((shown ? alive.has(id) : round >= 6) || !(await changes(f, (v) => ({ ...s, [key]: s[key].map((b: any, x: number) => (x === i ? { ...b, [f.key]: v } : b)) })))) continue;
          if (shown) alive.add(id); else wrong.add(`Card "${f.label}" (${f.key}) is left out but changes the page ${JSON.stringify(combo)}`);
        }
      }
      for (const k of seen) if (!alive.has(k)) wrong.add(`${k} shows but changes nothing ${JSON.stringify(combo)}`);
    }
    expect([...wrong]).toEqual([]);
  }, 120_000);
});

/** What a starter's part can show that depends on more than the part: each with what the shop needs for it. */
const WAITS_FOR_THE_SHOP: Record<string, [when: string, keys: string]> = {
  ProductShowcaseGridSection: ["a product with a format or a size", "showFormatLine showSizes"],
  PageContentSection: ["a style that differs from the site's own", "ownStyle"],
};

describe("every starter website, part by part", () => {
  it.each(STARTER_SITES)("%s: each part shows, and each setting it shows works", async (id) => {
    const wrong = new Set<string>();
    for (const kind of ["products", "services", "both"] as const) {
      const look: any = starterForShop(libraryLook(id) as any, kind);
      const d: any = normalizeDesign(applyStarter({}, look, X.getSectionMeta as any, undefined, undefined, { sample: true }), defaultSettings().design);
      shop = { design: d, books: starterSampleBooks(look) as any };
      d.categories = named(shop.books);
      site.data = { ...site.data, books: shop.books, settings: { design: d } };
      for (const [page, holder] of Object.entries(d)) for (const section of Array.isArray((holder as any)?.sections) ? (holder as any).sections : []) {
        if (isPagePart(section.type)) continue;
        const { type, settings: s } = section, at = `${page}: ${section.label || type} (${kind})`, key = X.getBlocksKey(type);
        const base = await draw(section);
        if (!base.replace(/<style[\s\S]*?<\/style>|<(?!img|iframe|video)[^>]+>/g, "").trim()) wrong.add(`${at} shows nothing`);
        const known = new Set([...(SHOWS_LATER[type]?.[1].split(" ") || []), ...(WAITS_FOR_THE_SHOP[type]?.[1].split(" ") || [])]);
        if (!shopDrawingUrl(d)) known.add("showDrawing"); // The corner drawing is the shop's own, once it has one.
        const works = async (f: any, now: any, make: (v: any) => any) => {
          const values = f.kind === "select" ? f.options.map((o: any) => o.value) : f.kind === "toggle" ? [!now, !!now]
            : f.kind === "range" || f.kind === "number" ? [f.min ?? 0, f.max ?? 40, ((f.min ?? 0) + (f.max ?? 40)) / 2]
            : f.kind === "category" ? [...new Set(shop.books.flatMap((b: any) => b.categories || []))] : [1, 2, 3, 4].map(() => fill(f)); // every category, so chance never picks only the one already set
          if (values[0] === undefined) return true;
          for (const v of values) if (await draw({ ...section, settings: make(v) }) !== base) return true;
          return false;
        };
        const fields: any[] = X.getSectionFields(type) as any, cards: any[] = X.getBlockFields(type) as any;
        for (const f of fields) {
          // Where a link goes shows on its words, and those have their own box above it.
          if (f.kind === "link" || known.has(f.key) || !layoutUses(type, f.key, s) || !appliesNow(f, fields, s)) continue;
          if (!(await works(f, s[f.key], (v) => ({ ...s, [f.key]: v })))) wrong.add(`${at}: "${f.label}" (${f.key}) does nothing`);
        }
        for (const f of cards) {
          if (f.kind === "link" || f.kind === "list") continue;
          const using = (s[key] || []).findIndex((card: any) => layoutUses(type, f.key, s, card));
          if (using >= 0 && !(await works(f, s[key][using][f.key], (v) => ({ ...s, [key]: s[key].map((card: any, i: number) => (i === using ? { ...card, [f.key]: v } : card)) })))) wrong.add(`${at}: a card's "${f.label}" (${f.key}) does nothing`);
        }
      }
    }
    expect([...wrong]).toEqual([]);
  }, 60_000);
});
