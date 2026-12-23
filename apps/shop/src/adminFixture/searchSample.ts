// A made-up shop for Marketing › Search and the Helper's search review (?page=search-check, with &helper=on): one of
// every kind of page Google can list, with the usual gaps. `ready` is the same shop with none. Nothing leaves the page.
const p = (words: string) => `<p>${words}</p>`;
const photo = (name: string, altText: string, id = name) => ({ id, url: `/samples/${name}.webp`, altText });

export function searchSample(ready: boolean) {
  const seo = (metaTitle: string, metaDescription: string) => (ready ? { metaTitle, metaDescription } : {});
  const books: any[] = [
    { id: "s1", slug: "moss-mug", title: "Moss mug", status: "published", price: 32, photos: [photo("home/mug", ready ? "Moss green stoneware mug on a table" : "IMG_2041.jpg")],
      description: p("A stoneware mug that holds a proper cup of tea. Thrown by hand in our studio, glazed in moss green and fired twice, so it stands up to every day."), ...seo("Moss green stoneware mug, made by hand", "A hand-thrown stoneware mug in moss green, fired twice for everyday use. It holds a proper cup of tea.") },
    { id: "s2", slug: "nesting-bowls", title: "Nesting bowls, set of three", status: "published", price: 96, photos: [photo("home/bowls", "Three stoneware bowls stacked inside each other")],
      description: p("Three stoneware bowls that stack inside each other. The largest serves a salad for four and the smallest holds olives. Safe in the dishwasher."), ...seo("Stoneware nesting bowls, set of three", "Three stoneware bowls that stack away inside each other, from salad for four to a handful of olives. Dishwasher safe.") },
    { id: "s3", slug: "linen-napkins", title: "Linen napkins", status: "published", price: 38, photos: [photo("home/napkins", ready ? "Folded linen napkins" : "")], description: p(ready ? "Four washed linen napkins that get softer with every wash. Woven in small batches and hemmed by hand." : "Washed linen napkins in warm earth colours, set of four."), ...seo("Washed linen napkins, set of four", "Four washed linen napkins that get softer with every wash. Woven in small batches and hemmed by hand.") },
    { id: "s4", slug: "pillar-candle", title: "Pillar candle", status: "published", price: 24, photos: [photo("home/pillar-candle", "A cream pillar candle on a plate")], ...(ready ? {} : { seoNoindex: true }),
      description: p("A slow burning beeswax pillar candle, poured in the studio. It burns for around sixty hours and smells faintly of honey."), metaTitle: "Beeswax pillar candle, poured by hand", metaDescription: "A slow burning beeswax pillar candle, poured in our Halifax studio. Around sixty hours of light and a faint smell of honey." },
    { id: "s5", slug: "speckled-plates", title: "Speckled plates", status: "published", price: 44, photos: [photo("home/plates", "Speckled cream dinner plates")],
      description: p("Speckled dinner plates with a soft raised edge, made one at a time on the wheel."), metaTitle: "Speckled stoneware dinner plates", metaDescription: "Speckled dinner plates with a soft raised edge, made one at a time on the wheel in our studio." },
    { id: "s6", slug: "new-glaze-cups", title: "New glaze cups", status: "draft", description: "" },
  ];
  const pages: any[] = [
    { id: "pg1", title: "About the studio", slug: "about", status: "published", order: 1, ...(ready ? { seoTitle: "Our pottery studio in Halifax", metaDescription: "Two potters and a kiln by the harbour in Halifax. We make every mug, bowl and plate by hand, a small batch at a time." } : {}),
      body: p("We are two potters and a kiln by the harbour in Halifax. Everything in the shop is thrown, glazed and fired here, a small batch at a time.") },
    { id: "pg2", title: "Stockists", slug: "stockists", status: "published", order: 2, body: ready ? p("Find our pots at independent shops across Nova Scotia, from Lunenburg to Wolfville, and at the Saturday market.") : "", ...(ready ? { metaDescription: "Independent shops across Nova Scotia that carry our pots, from Lunenburg to Wolfville." } : {}) },
    { id: "pg3", title: "How a mug is made", slug: "how-a-mug-is-made", kind: "post", status: "published", order: 3, publishedOn: "2026-11-20", body: p("From a lump of clay to your kitchen table takes about three weeks. Here is what happens in between."), metaDescription: "From a lump of clay to your kitchen table in three weeks: throwing, drying, glazing and two trips through the kiln." },
  ];
  const collections = [
    { id: "table", name: "For the table", productIds: ["s1", "s2", "s5"], description: ready ? "Mugs, bowls and plates in stoneware that all belong together, so you can add one piece at a time." : "", ...(ready ? { seoTitle: "Stoneware mugs, bowls and plates", seoDescription: "Stoneware mugs, bowls and plates that belong together, made by hand so you can add one piece at a time." } : {}) },
    { id: "candlelight", name: "Candlelight", productIds: ["s4"], description: "Beeswax candles poured in the studio.", seoTitle: "Beeswax candles, poured by hand", seoDescription: "Beeswax candles poured by hand in our Halifax studio, for long evenings and slow dinners." },
  ];
  const services = [
    { id: "wheel", name: "Wheel lesson", active: true, minutes: 90, places: 1, priceMinor: 8500, payment: "full", location: "12 Harbour Street, Halifax", description: "Your first time at the wheel, one to one. We centre the clay together and you make two pots to keep, glazed and ready to collect in three weeks.", ...(!ready ? { searchTitle: "Wheel lesson, one to one, 90 minutes at our studio in Halifax, Nova Scotia" } : {}), ...(ready ? { searchTitle: "Pottery wheel lesson in Halifax", searchDescription: "Your first time at the wheel, one to one. Make two pots to keep, glazed and ready to collect in three weeks." } : {}) },
  ];
  const events = [
    { id: "kiln", title: "Kiln opening night", status: "live", start: "2099-01-16T23:00:00Z", end: "", venue: "The studio", photo: "/samples/studio/opening.webp", tickets: [], description: ready ? "See the winter firing come out of the kiln, with mulled cider and first pick of the shelves." : "" },
  ];
  const settings: any = {
    info: { name: "Harbour Clay", ...(ready ? { description: "Stoneware mugs, bowls and plates made by hand in our Halifax studio, and wheel lessons for beginners." } : {}) },
    design: { copy: { siteName: "Harbour Clay", ...(ready ? { siteDefaultTitle: "{name}: handmade stoneware in Halifax" } : {}) } },
    location: { street: "12 Harbour Street", city: "Halifax", country: "CA" }, bookingsLive: true, eventsLive: true, collections,
  };
  return { books, pages, services, events, settings };
}

const WRITTEN: Record<string, [string, string]> = {
  home: ["Harbour Clay: handmade stoneware in Halifax", "Stoneware mugs, bowls and plates thrown by hand in our Halifax studio, and one-to-one wheel lessons for beginners."],
  s1: ["Moss green stoneware mug, thrown by hand", "A stoneware mug in moss green that holds a proper cup of tea. Thrown by hand and fired twice, so it stands up to every day."],
  s2: ["Stoneware nesting bowls, set of three", "Three stoneware bowls that stack away inside each other, from a salad for four to a handful of olives. Safe in the dishwasher."],
  s3: ["Washed linen napkins, set of four", "Four washed linen napkins in warm earth colours, soft from the first dinner and easy to mix across the table."],
  s5: ["Speckled stoneware dinner plates", "Speckled dinner plates with a soft raised edge, each one made on the wheel in our studio."],
  pg1: ["Our pottery studio in Halifax", "Two potters and a kiln by the harbour in Halifax. Every mug, bowl and plate is thrown, glazed and fired here in small batches."],
  table: ["Stoneware mugs, bowls and plates", "Stoneware mugs, bowls and plates that belong together, made by hand so you can build your table one piece at a time."],
  wheel: ["One-to-one pottery wheel lesson in Halifax", "Your first time at the wheel, one to one. Make two pots to keep, glazed and ready to collect in three weeks."],
};
/** What the AI would write, by the page's name. */
export function searchWordsFor(shop: ReturnType<typeof searchSample>, body: any) {
  const name = String(body?.input?.title || "");
  const id = body?.input?.what === "home" ? "home" : [...shop.books, ...shop.pages].find((x) => x.title === name)?.id || shop.settings.collections.find((c: any) => c.name === name)?.id || shop.services.find((s) => s.name === name)?.id;
  const [title, words] = WRITTEN[id] || [`${name}, made by hand`, `${name} from our Halifax studio, made by hand in small batches and packed with care.`];
  return { metaTitle: title, seoTitle: title, metaDescription: words };
}

/** The change the shop's own server answers with (functions/shopDo/search.js). */
export function searchWordsChange(shop: ReturnType<typeof searchSample>, items: any[]) {
  const find = (it: any): { name: string; title?: string; description?: string } => {
    if (it.kind === "home") return { name: "Home page", title: shop.settings.design.copy.siteDefaultTitle, description: shop.settings.info.description };
    const b = shop.books.find((x) => x.id === it.id) || shop.pages.find((x) => x.id === it.id);
    if (b) return { name: b.title, title: b.metaTitle || b.seoTitle, description: b.metaDescription };
    const c = shop.settings.collections.find((x: any) => x.id === it.id);
    if (c) return { name: c.name, title: c.seoTitle, description: c.seoDescription };
    const s: any = shop.services.find((x) => x.id === it.id);
    return { name: s?.name || "", title: s?.searchTitle, description: s?.searchDescription };
  };
  const changes = items.flatMap((it) => { const now = find(it); return (["title", "description"] as const).filter((part) => it[part]).map((part) => ({
    product: now.name, productId: it.id, variantId: "", field: part, label: part === "title" ? "Google title" : "Google description", from: now[part] || "", to: it[part], key: `${it.kind}:${it.id}:${part}`, kind: it.kind, max: part === "title" ? 120 : 320,
  })); });
  return { id: "csearch", action: "search.words", summary: `Change what Google shows for ${items.length} pages`, status: "proposed", createdAt: "2026-12-23T15:00:00Z", appliedAt: "", undoneAt: "", changes, make: null, skipped: [] };
}

/** The change for photos with no description (functions/shopDo/products.js), with a banner and a post's photo beside the products'. */
export function photoWordsChange(shop: ReturnType<typeof searchSample>, items: any[]) {
  const said: Record<string, string> = { s1: "Two stoneware mugs with a moss green glaze on a wooden table by a window", s3: "A stack of folded linen napkins in clay, sand and rose colours" };
  const at = (i: number, product: string, label: string, photo: string, from: string, to: string) => ({ product, productId: "", variantId: "", field: `alt${i}`, label, from, to, key: `photo:${i}`, max: 250, photo });
  const changes = [
    ...items.map((it, i) => { const b = shop.books.find((x) => x.id === it.productId); return at(i, b?.title || "", "Main photo", b?.photos[0]?.url || "", b?.photos[0]?.altText || "", said[it.productId] || it.alt); }),
    at(20, "Learn to throw", "Banner photo", "/samples/studio/wheel-lesson.webp", "", "Hands shaping a bowl from wet clay on a spinning pottery wheel"),
    at(21, "How a mug is made", "Photo", "/samples/studio/glazing.webp", "", "A potter brushing pale glaze onto a row of unfired pots at a workbench"),
  ];
  return { id: "cphotos", action: "photo.describe", summary: `Describe ${changes.length} photos`, status: "proposed", createdAt: "2026-12-23T15:00:00Z", appliedAt: "", undoneAt: "", changes, make: null, skipped: [] };
}
