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
  if (!ready) {
    books.push({ id: "s7", slug: "beeswax-tapers", title: "Beeswax tapers, pair", status: "published", price: 18, photos: [photo("home/candle", "Two beeswax tapers in brass holders")], description: p("A pair of dipped beeswax tapers that burn for eight hours each, with a small brass snuffer in the box."), metaTitle: "Beeswax taper candles, a dipped pair", metaDescription: "A pair of dipped beeswax tapers that burn for eight hours each, with a small brass snuffer in the box." });
    pages.push({ id: "pg4", title: "Glaze care guide", slug: "glaze-care", status: "published", order: 4, body: p("How to wash, stack and store glazed stoneware so it lasts, and what to do about the marks a spoon leaves."), metaDescription: "How to wash, stack and store glazed stoneware so it lasts for years, and what to do about the marks a spoon leaves behind." });
  }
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

/** Google's own figures for this shop (`&searched=`): each day of both periods, and which words led to which page. */
export function searchFigures(range: { startDate: string; endDate: string; prevStartDate: string }) {
  const row = (key: string, impressions: number, clicks: number, position = 8) => ({ key, clicks, impressions, ctr: (clicks / impressions) * 100, position });
  const DAY = 86_400_000, start = Date.parse(`${range.prevStartDate}T12:00:00Z`), end = Date.parse(`${range.endDate}T12:00:00Z`), half = Date.parse(`${range.startDate}T12:00:00Z`);
  const days: { key: string; clicks: number; impressions: number }[] = [];
  for (let at = start, i = 0; at <= end; at += DAY, i++) {
    const weekend = [0, 6].includes(new Date(at).getUTCDay()), now = at >= half, wave = [0, 1, -1, 2, 0, 1, -2][i % 7];
    const clicks = Math.max(0, Math.round((now ? 3.6 + ((at - half) / Math.max(DAY, end - half)) * 3.2 : 3.9) + wave + (weekend ? 1.5 : 0)));
    days.push({ key: new Date(at).toISOString().slice(0, 10), clicks, impressions: Math.round((now ? 138 : 116) + wave * 14 + (weekend ? 22 : 0)) });
  }
  const total = (from: number, to: number) => days.filter((d) => { const at = Date.parse(`${d.key}T12:00:00Z`); return at >= from && at < to; }).reduce((t, d) => ({ clicks: t.clicks + d.clicks, impressions: t.impressions + d.impressions, ctr: 0, position: 8.2 }), { clicks: 0, impressions: 0, ctr: 0, position: 8.2 });
  const shop = (path: string) => `https://shop.example/${path}`;
  const said = (page: string, words: string, impressions: number, clicks: number) => ({ page: shop(page), words, impressions, clicks });
  return {
    totals: { current: total(half, end + 1), previous: total(start, half) }, days,
    queries: [row("handmade stoneware mug", 540, 38, 4), row("harbour clay", 88, 61, 1), row("pottery halifax", 410, 31, 3), row("pottery class halifax", 290, 22, 5), row("linen napkins canada", 210, 14, 7), row("beeswax pillar candle", 150, 11, 6), row("moss green mug", 96, 9, 2), row("nesting bowls", 180, 6, 11),
      row("speckled dinner plates", 140, 5, 12), row("pottery shop near me", 120, 4, 9), row("gift for a tea drinker", 80, 2, 14), row("stoneware bowls canada", 71, 1, 16), row("how is a mug made", 66, 0, 18)],
    inAnswers: { totals: { clicks: 9, impressions: 210 }, pages: [] },
    pages: [row(shop(""), 900, 60, 4), row(shop("books/nesting-bowls"), 620, 4), row(shop("books/linen-napkins"), 410, 3), row(shop("page/stockists"), 180, 1), row(shop("books/moss-mug"), 400, 30), row(shop("books/speckled-plates"), 330, 5), row(shop("collections/for-the-table"), 260, 12), row(shop("book/wheel-lesson"), 310, 24), row(shop("page/how-a-mug-is-made"), 96, 6), row(shop("page/about"), 88, 7)],
    pageWords: [said("books/nesting-bowls", "nesting bowls", 180, 2), said("books/nesting-bowls", "stoneware bowls canada", 71, 1), said("books/nesting-bowls", "stacking serving bowls", 64, 0), said("books/nesting-bowls", "salad bowl set", 52, 1), said("books/nesting-bowls", "handmade bowls", 41, 0),
      said("books/linen-napkins", "linen napkins canada", 210, 2), said("books/linen-napkins", "washed linen napkins", 60, 1), said("books/moss-mug", "handmade stoneware mug", 240, 18), said("journal/how-a-mug-is-made", "handmade stoneware mug", 190, 9), said("books/moss-mug", "moss green mug", 96, 9),
      said("books/speckled-plates", "speckled dinner plates", 140, 5), said("page/how-a-mug-is-made", "how is a mug made", 66, 0), said("book/wheel-lesson", "pottery class halifax", 290, 22), said("books/pillar-candle", "beeswax pillar candle", 150, 11), said("", "pottery shop near me", 120, 4), said("", "pottery halifax", 410, 31)],
    queriesBefore: [row("harbour clay", 80, 55, 1), row("handmade stoneware mug", 410, 20, 6), row("pottery halifax", 390, 27, 3), row("pottery class halifax", 250, 14, 8), row("linen napkins canada", 200, 15, 6), row("beeswax pillar candle", 140, 9, 6), row("moss green mug", 70, 5, 5), row("nesting bowls", 150, 2, 15), row("speckled dinner plates", 90, 1, 17)],
  };
}
/** Paid orders from people who landed on a page from Google. */
export function searchSalesSample(now = Date.now()) {
  const order = (id: string, landingPage: string, total: number, back: number, medium = "organic") => ({ id, total, paymentStatus: "paid", createdAt: new Date(now - back * 86_400_000).toISOString(), acquisition: JSON.stringify({ source: "google", medium, landingPage, firstSeenAt: "2026-12-01T12:00:00Z" }) });
  return [...[2, 4, 5, 9, 11, 14, 17, 20, 23].map((d, i) => order(`m${i}`, "/books/moss-mug", 48, d)), ...[3, 8, 15, 22].map((d, i) => order(`p${i}`, "/products/speckled-plates", 97, d)), ...[6, 12, 19].map((d, i) => order(`b${i}`, "/books/nesting-bowls", 95, d)),
    order("h1", "/", 64, 7), order("h2", "/", 32, 16), order("c1", "/collections/for-the-table", 58, 10), order("n1", "/books/linen-napkins", 36, 13), order("x1", "/books/gone", 21, 18), order("ad", "/books/moss-mug", 48, 2, "cpc"), order("old", "/books/moss-mug", 48, 40)];
}
/** Pages whose words were changed, and what each change brought. */
export function searchFixesSample(now = Date.now()) {
  const day = (back: number) => new Date(now - back * 86_400_000).toISOString().slice(0, 10);
  const one = (key: string, name: string, back: number, before: number | null, after: number | null) => ({ key, name, day: day(back), ready: day(back - 31), before, after });
  return [one("product:s1", "Moss mug", 44, 11, 30), one("service:wheel", "Wheel lesson", 38, 9, 24), one("page:pg3", "How a mug is made", 34, 7, 6), one("product:s5", "Speckled plates", 12, null, null)];
}
/** What Google said about each page last night, and the addresses that lead nowhere. */
export function findingSample(clean: boolean, unasked: boolean) {
  const at = (path: string, state = "") => ({ url: `https://shop.example/${path}`, verdict: state ? "NEUTRAL" : "PASS", state: state || "Submitted and indexed", as: "" });
  const pages = [at(""), at("products/moss-mug"), at("products/nesting-bowls"), at("products/speckled-plates"), at("page/about"), at("page/stockists"), at("journal/how-a-mug-is-made"), at("collections/for-the-table"), at("collections/candlelight"), at("book/wheel-lesson"), at("events?event=kiln"),
    ...(clean ? [at("products/linen-napkins"), at("products/pillar-candle")] : [{ ...at("products/linen-napkins", "Duplicate, Google chose different canonical than user"), as: "https://shop.example/collections/for-the-table" }, at("products/beeswax-tapers", "Discovered - currently not indexed"), at("page/glaze-care", "Crawled - currently not indexed")])];
  return { checkedAt: new Date(Date.now() - 8 * 3600000).toISOString(), pages: unasked ? [] : pages, missed: clean ? [] : [
    { path: "/products/nesting-bowl", times: 14, last: "2026-12-28T15:00:00Z", from: "potterynotes.example" }, { path: "/page/workshops", times: 6, last: "2026-12-27T15:00:00Z" }, { path: "/products/mug-moss", times: 4, last: "2026-12-26T15:00:00Z", from: "google.com" }] };
}
