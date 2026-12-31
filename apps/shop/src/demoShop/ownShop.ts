// The visitor's own shop in a starter (see-your-shop/, item 30, 22 December 2026): the name, prices and photos read from
// the shop they have, drawn by the shop's own pages. It is made the way a real shop with products is (the starter without
// its sample brand's words), and every sample picture in it is swapped for one of theirs, so nothing on the page is a
// photo or a promise their shop didn't make. /demo/?own=1&starter=<id>&style=<id>&embed=1 (main.ts).
import { defaultSettings } from "../app/admin/defaultSettings";
import { getSectionMeta } from "../app/admin/ThemeEditorExtensions";
import { withOwnBanner, withStarterWords } from "../app/admin/sells";
import { applyStarter, starterForShop } from "../app/admin/studio/starterDesign";
import { menuFromShop } from "../app/admin/studio/shopMenu";
import { starterPhotos } from "../app/admin/studio/starterPhotos";
import { libraryLook } from "../app/admin/lookGallery";
import { withStyle } from "../app/admin/studio/starterStyles";
import { halfOpening } from "../app/features/site/halfLayout";
import { wordsFor } from "../shared/shopSells";

/** The same key as see-your-shop/look.js. */
export const LOOK_KEY = "colophon-shop-look";

export type OwnProduct = { title: string; price: number | null; was: number | null; photos: string[]; type: string; text: string; soldOut: boolean };
export type OwnLook = { name: string; about: string; host: string; catalogue: string; products: OwnProduct[]; photos: string[] };

export function readOwnLook(storage: Pick<Storage, "getItem">): OwnLook | null {
  try {
    const raw = JSON.parse(storage.getItem(LOOK_KEY) || "null");
    return raw && typeof raw.name === "string" && raw.name && Array.isArray(raw.products) && Array.isArray(raw.photos) ? raw : null;
  } catch { return null; }
}

const slugOf = (text: string, i: number) => `${text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "item"}-${i + 1}`;

/** Their products as the shop's own pages read them. With only photos (no address to read), each photo is one product. */
export function ownBooks(look: OwnLook, french = false): any[] {
  // A product whose price couldn't be read is left out when others have one: it would read as free.
  const priced = look.products.filter((p) => p.price !== null);
  const list: OwnProduct[] = look.products.length ? (priced.length ? priced : look.products)
    : look.photos.map((url, i) => ({ title: french ? `Votre produit ${i + 1}` : `Your product ${i + 1}`, price: null, was: null, photos: [url], type: "", text: "", soldOut: false }));
  return list.map((p, i) => ({
    id: `own-${i + 1}`, slug: slugOf(p.title, i), title: p.title, authorName: "", author: "",
    retailPrice: p.was ?? p.price ?? 0, ...(p.was && p.price !== null ? { salePrice: p.price, isOnSale: true } : {}),
    stockLevel: p.soldOut ? 0 : 8, ...(p.soldOut ? { trackInventory: true } : {}), status: "published", isFeatured: i < 4, featured: i < 4,
    categories: p.type ? [p.type] : [], photos: p.photos.map((url, n) => ({ id: `o${i + 1}-${n + 1}`, url, alt: p.title })),
    description: p.text, createdAt: new Date(Date.UTC(2026, 10, 20) - i * 86_400_000).toISOString(),
  }));
}

const SAMPLE_PICTURE = /^\/(samples|starters)\/[^"]+\.(webp|jpe?g|png|avif)$/i;

/** Every sample picture in a design, in the order met, becomes the next of `photos` (the same picture always the same one). */
export function withOwnPhotos<T>(value: T, photos: string[]): T {
  const given = new Map<string, string>();
  const walk = (v: any): any => {
    if (typeof v === "string") {
      if (!SAMPLE_PICTURE.test(v)) return v;
      if (!given.has(v)) given.set(v, photos.length ? photos[given.size % photos.length] : "");
      return given.get(v);
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value);
}

type Section = { type: string; settings?: Record<string, any>; [key: string]: any };

/** "Chairs, tables and benches": what they sell, from their own shelves. Empty with fewer than two. */
export function shelfWords(shelves: string[], french = false): string {
  const list = shelves.slice(0, 4).map((s, i) => (i ? s.toLowerCase() : s));
  return list.length < 2 ? "" : `${list.slice(0, -1).join(", ")} ${french ? "et" : "and"} ${list[list.length - 1]}`;
}

/**
 * The starter's page rewritten from the shop's own facts. A starter's sections carry its sample brand's story, promises
 * ("Free returns") and questions, which this shop never made: openings say the shop's name and its own line, pictures
 * with words become its products, shelves become its shelves, and everything that can only be a claim is left out.
 */
export function ownSections(sections: Section[], look: OwnLook, books: any[], french = false): Section[] {
  const t = (en: string, fr: string) => (french ? fr : en);
  const shelves = [...new Set(books.map((b) => b.categories[0]).filter(Boolean))] as string[];
  const shortLine = Boolean(look.about) && look.about.length <= 48;
  const title = shortLine ? look.about : look.name;
  const opening = { eyebrow: shortLine ? look.name : "", title, accentWord: "", body: shortLine ? shelfWords(shelves, french) : look.about, ctaText: t("Shop all", "Tout voir"), ctaUrl: "/collections/all",
    secondaryCtaText: "", secondaryCtaUrl: "", badgeText: "", badgeSubtext: "", captionLeft: "", captionRight: "", captionNumber: "", captionText: "", plusUrl: "", plusLabel: "", imageAlt: look.name, secondImageAlt: "", photo2Alt: "", photo3Alt: "", photo4Alt: "" };
  // The starters set their big words for a short line of their own: a longer word is drawn smaller, never cut off.
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length));
  const smaller = (size: unknown, letters: number) => (Number(size) && longest > letters ? { size: Math.round((Number(size) * letters) / longest) } : null);
  // Each picture with words shows another product, from the second on: the opening has the first.
  const withPhoto = books.filter((b) => b.photos.length && b.stockLevel > 0);
  let next = Math.min(4, Math.max(0, withPhoto.length - 2));
  const take = () => (withPhoto.length > 2 ? withPhoto[next++ % withPhoto.length] : null);
  const money = (b: any) => (b.isOnSale ? b.salePrice : b.retailPrice);
  let grids = 0, scenes = 0;
  const named = new Set<string>();
  const one = (s: Section): Section | null => {
    const set = s.settings || {};
    const put = (settings: Record<string, any>) => ({ ...s, settings: { ...set, ...settings } });
    switch (s.type) {
      case "SplitOpeningSection": {
        const wide = set.layout === "image-top" ? null : smaller(set.titleSizePx, 6.5), phone = smaller(set.titleSizePxMobile, 10);
        return put({ ...opening, ...(wide ? { titleSizePx: wide.size } : {}), ...(phone ? { titleSizePxMobile: phone.size } : {}) });
      }
      // Words at an exact spot fit the starter's own photo only: over another photo they go at its foot. A starter's plain
      // picture needs no shade behind its words; theirs may be busy there, so it always gets one.
      case "PhotoOpeningSection": return put({ ...opening, ...(set.layout !== "clear" ? {} : set.wordsWidth > 0 ? { layout: "bottom", wordsWidth: 0, textColor: "", shadeOpacity: .9 } : { shadeOpacity: 1 }) });
      case "ImageBannerSection": return put(opening);
      case "ImageCollageSection": return set.layout === "opening" ? put({ ...opening, items: (set.items || []).map((i: any) => ({ ...i, alt: "" })) }) : put({ items: (set.items || []).map((i: any) => ({ ...i, alt: "", caption: "", ...(set.layout === "joined" ? { title: "", linkText: "", linkUrl: "/collections/all" } : {}), ...(set.layout === "tiles" ? { title: i.imageUrl ? "" : t("Shop all", "Tout voir"), linkUrl: "/collections/all" } : {}) })) });
      case "CollectionListSection": {
        const items = shelves.map((name) => ({ title: name, linkUrl: `/collections/${slugOf(name, 0).replace(/-1$/, "")}`, imageUrl: withPhoto.find((b) => b.categories[0] === name)?.photos[0].url || "" })).filter((i) => i.imageUrl).slice(0, 4);
        return items.length >= 2 ? put({ title: t("Shop by category", "Par catégorie"), eyebrow: "", items, columns: items.length }) : null;
      }
      case "ProductShowcaseGridSection":
        grids += 1;
        // A wall of products is the whole opening: its big words are the shop's own line, as in any other opening.
        if (grids === 1 && set.gridStyle === "wall") return put({ title, note: opening.body, eyebrow: "", linkText: opening.ctaText, linkUrl: "/collections/all", productSource: "all", productCategory: "", ...(books.some((b) => money(b) > 0) ? {} : { showPrices: false }) });
        // So is a colour band (its large word is their name), a big list, and two halves; a band more for each shelf, and one more pair of halves.
        if (["band", "rows", "halves"].includes(set.gridStyle)) {
          const band = set.gridStyle === "band", shelf = shelves[grids - 1]; // The opening has the first shelf's products already.
          if (grids > 1 && (set.gridStyle === "rows" || !shelf || !withPhoto.some((b) => b.categories[0] === shelf))) return null;
          const photo = set.leadImageUrl !== undefined ? take() : null;
          return put({ title: grids > 1 ? shelf : band ? look.name : title, note: grids > 1 || band ? "" : opening.body, eyebrow: "", linkText: grids > 1 || band ? "" : opening.ctaText, linkUrl: "/collections/all", ...(set.leadImageUrl !== undefined ? { leadImageUrl: photo?.photos[0].url || "", leadImageAlt: photo?.title || "" } : {}),
            productSource: grids > 1 ? "category" : "all", productCategory: grids > 1 ? shelf : "", ...(books.some((b) => money(b) > 0) ? {} : { showPrices: false }) });
        }
        return grids > 1 ? null : put({ title: t("In the shop", "À la boutique"), eyebrow: "", note: "", productSource: "all", productCategory: "", ...(books.some((b) => money(b) > 0) ? {} : { showPrices: false }), linkText: set.linkText ? t("Shop all →", "Tout voir →") : "", linkUrl: "/collections/all" });
      case "ShoppablePhotoSection": {
        // Whole pictures of the shop's own, each with its one dot on the product; the starter's dots fit its own drawings only.
        if (set.layout !== "scene") return null;
        const b = take(), first = scenes++ === 0;
        // The product is named under its picture: over it, its shelf, once each.
        const shelf = String(b?.categories[0] || ""), over = first ? title : shelf && !named.has(shelf) ? shelf : "";
        if (over === shelf) named.add(shelf);
        return b ? put({ title: over, body: "", sceneWords: "under", imageUrl: b.photos[0].url, imageUrl__focalX: 50, imageUrl__focalY: 50, imageAlt: b.title, items: [{ id: `own-${scenes}`, productSlug: b.slug, x: 50, y: 60 }] }) : null;
      }
      case "GallerySection": {
        const items = withPhoto.slice(0, 6).map((b) => ({ imageUrl: b.photos[0].url, alt: b.title, caption: b.title, meta: "", group: b.categories[0] || "" }));
        return items.length >= 3 ? put({ title: "", items }) : null;
      }
      case "ImageWithTextSection": {
        if (set.design === "cta" || set.design === "quote") return null;
        const b = take();
        return b ? put({ eyebrow: b.categories[0] || "", title: b.title, body: b.description, ctaText: money(b) ? t("See it", "Voir") : "", ctaUrl: `/books/${b.slug}`, imageUrl: b.photos[0].url, imageAlt: b.title,
          subtitle: "", note: "", fact1Title: "", fact1Text: "", fact2Title: "", fact2Text: "", fact3Title: "", fact3Text: "" }) : null;
      }
      default: return null;
    }
  };
  return sections.map(one).filter((s): s is Section => s !== null);
}

/** What the shop's pages are handed: their name, products and photos in this starter and style. */
export function ownShopState(look: OwnLook, starter: string, style: string, { french = false, currency = "CAD" } = {}) {
  const sells = look.catalogue || "other";
  const theme = starterForShop(withStyle(libraryLook(starter), style), "products");
  const books = ownBooks(look, french);
  const photos = [...new Set([...look.photos, ...books.filter((b) => b.stockLevel > 0).flatMap((b) => b.photos.slice(0, 1).map((p: any) => p.url)), ...look.products.flatMap((p) => p.photos)])];
  const started = withStarterWords(applyStarter(defaultSettings().design, theme, getSectionMeta, wordsFor(sells), starterPhotos(sells)), sells);
  // The starter's other pages (about, contact, a box builder), its newsletter and its pop-ups are all its sample brand's.
  const kept = Object.fromEntries(Object.entries(menuFromShop(withOwnBanner(started, theme, sells), books) as Record<string, any>)
    .filter(([key]) => !key.startsWith("page:") && key !== "globalSections" && key !== "overlaySections"));
  const home = Array.isArray(kept.heroPage) ? ownSections(kept.heroPage, look, books, french) : { ...kept.heroPage, sections: ownSections(kept.heroPage?.sections || [], look, books, french) };
  const design = withOwnPhotos({ ...kept, heroPage: home, copy: { ...(kept.copy || {}), siteName: look.name, ...(photos.length ? {} : { sectionNoImage: "\u200b" }), footerAbout: look.about || look.name,
      newsletterHeading: french ? "Restez au courant" : "Keep in touch", newsletterText: french ? `Des nouvelles de ${look.name}, par courriel.` : `News from ${look.name}, by email.`, coSlipFooter: "" },
    // How light or dark their photo is isn't known: on two halves the header keeps its own place above it.
    ...(halfOpening({ ...kept, heroPage: home }) ? { headerOnPhoto: "" } : {}),
    ...(look.name.length <= 14 ? { phoneLogoFirstWord: false } : {}), announcementEnabled: false, announcementText: "", showUnderConstruction: false }, photos);
  return { design, state: { demoCurrency: currency, settings: { design, sells, collections: [], info: { name: look.name } }, books, pages: [], starterServices: [], starterTeam: [], shippingProfiles: [] } };
}
