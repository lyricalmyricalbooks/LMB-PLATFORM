// Channels › eBay on made-up data (`?page=channels/ebay&busy=1`). `?ebay=off` isn't connected yet, `?ebay=policies` has one
// thing to set up there, `?ebay=empty` lists nothing yet; `?amazon=…` does the same for `channels/amazon`. Listing, taking off and prices stay in memory.
const LISTED = ["mug", "plates", "jumper", "bowls", "tote"];

export function sampleMarket(state: string, booksNow: () => Promise<any[]>) {
  let markup = 12;
  const priceOf = (b: any) => Number(b?.salePrice && b.isOnSale ? b.salePrice : b?.retailPrice) || 20;
  const linesOf = (b: any) => (b.variants?.length ? b.variants : [null]).map((v: any) => ({ variantId: v?.id || "", name: v?.name || "", price: Math.round((Number(v?.price) || priceOf(b)) * (100 + markup)) / 100, quantity: Number(v ? v.stock ?? 4 : b.stockLevel ?? 6) || 0 }));
  const listing = (b: any, more: any = {}) => ({ productId: b.id, place: "ebay", title: b.title, state: "on", url: "https://www.ebay.example/itm/1", problem: null, condition: "new", categoryId: "20696", categoryName: "Mugs", details: { Brand: ["Example Press"], Type: ["Mug"] }, lines: linesOf(b), listedAt: new Date().toISOString(), changedAt: new Date().toISOString(), ...more });
  let listings: any[] | null = null;
  const all = async () => {
    if (listings) return listings;
    const books = await booksNow();
    const some = books.filter((b) => LISTED.includes(b.id));
    return (listings = state === "empty" ? [] : (some.length ? some : books.slice(0, 5)).map((b, i) => listing(b, i === 1 ? { problem: "eBay said: This category needs a size. Open its details to add one." } : {})));
  };
  return async (step: string, args: any = {}) => {
    const books = await booksNow();
    const book = books.find((b) => b.id === args.productId);
    if (step === "status") return { enabled: true, places: [{ place: "ebay", name: "eBay", markup, problem: null, checkedAt: new Date().toISOString(), untold: 0 }], listings: await all() };
    if (step === "ready") return state === "policies"
      ? { state: "policies", words: "eBay needs to know how you post, how you take returns and how you're paid. Set that up there once.", link: "https://www.ebay.example/policies" }
      : { state: "ready", link: "https://www.ebay.example/policies", currency: "CAD", policies: { shipping: [{ id: "1", name: "Small parcels" }, { id: "2", name: "Large parcels" }], returns: [{ id: "3", name: "30 days" }], payment: [{ id: "4", name: "eBay pays you" }] } };
    await new Promise((r) => setTimeout(r, 250));
    if (step === "prepare") return {
      categories: [{ id: "20696", name: "Mugs", path: "Home & Garden › Kitchen & Dining › Dinnerware" }, { id: "870", name: "Studio pottery", path: "Pottery & Glass › Pottery & China" }],
      categoryId: args.categoryId || "20696", title: book?.title || "", photos: (book?.photos || []).length || (book?.photoUrl ? 1 : 0), lines: linesOf(book || {}),
      asks: [{ name: "Brand", own: true, values: [], value: "Example Press" }, { name: "Type", own: false, values: ["Mug", "Travel mug", "Teacup"], value: "" }, { name: "Material", own: true, values: ["Ceramic", "Glass", "Stoneware"], value: "Stoneware" }],
    };
    if (step === "list") { const made = listing(book, { condition: args.condition, categoryId: args.categoryId, categoryName: args.categoryName, details: Object.fromEntries(Object.entries(args.details).map(([k, v]) => [k, [v]])) }); listings = [...(await all()).filter((l) => l.productId !== book.id), made]; return { listing: made }; }
    if (step === "end") { listings = (await all()).filter((l) => !args.productIds.includes(l.productId)); return { ended: args.productIds }; }
    if (step === "markup") { markup = args.percent; listings = (await all()).map((l) => ({ ...l, lines: linesOf(books.find((b) => b.id === l.productId) || {}) })); return { markup }; }
    return {};
  };
}

/** Amazon's side of the same: one page there for each product, picked choice by choice. The jumper's barcode matches, the mug is found by name. */
export function sampleAmazon(state: string, booksNow: () => Promise<any[]>) {
  let markup = 0;
  const base = "https://www.amazon.example";
  const linesOf = (b: any) => (b.variants?.length ? b.variants.filter((v: any) => v.notMade !== true) : /cardigan/i.test(b.title) ? ["Small", "Medium", "Large"].map((name, i) => ({ id: name, name, stock: 3 - i })) : [null]).map((v: any) => ({ variantId: v?.id || "", name: v?.name || "", price: Math.round((Number(v?.price) || Number(b?.retailPrice) || 20) * (100 + markup)) / 100, quantity: Number(v ? v.stock ?? 4 : b.stockLevel ?? 6) || 0 }));
  const photoOf = (b: any) => b?.photos?.[0]?.url || b?.photoUrl || "";
  const pagesOf = (b: any, i: number, name = "") => [
    { page: `B0SAMPLE${i}1`, title: `${b.title}${name ? `, ${name}` : ""}`, by: "Example Press", photo: photoOf(b), link: `${base}/dp/B0SAMPLE${i}1` },
    { page: `B0SAMPLE${i}2`, title: `${b.title}, set of two in a gift box`, by: "Harbour Home, White", photo: photoOf(b), link: `${base}/dp/B0SAMPLE${i}2` },
  ];
  const listing = (b: any, i: number, more: any = {}) => ({ productId: b.id, place: "amazon", title: b.title, state: "on", url: `${base}/dp/B0SAMPLE01`, problem: null, condition: "new", categoryId: "", categoryName: "", details: {}, lines: linesOf(b).map((l: any, n: number) => ({ ...l, page: `B0SAMPLE${n}1` })), listedAt: new Date().toISOString(), changedAt: new Date().toISOString(), ...more });
  let listings: any[] | null = null;
  const all = async () => (listings ??= state === "empty" ? [] : (await booksNow()).filter((b) => ["plates", "candle", "tote"].includes(b.id)).map((b, i) => listing(b, i, i === 1 ? { problem: "Amazon said: This page has been removed. Pick another one." } : {})));
  return async (step: string, args: any = {}) => {
    const books = await booksNow();
    const book = books.find((b) => b.id === args.productId);
    if (step === "status") return { place: { place: "amazon", name: "Amazon", markup, problem: null, checkedAt: new Date().toISOString(), untold: 0 }, listings: await all() };
    if (step === "ready") return state === "account"
      ? { state: "account", words: "Amazon needs a Professional seller account that is open in your shop's country. Finish that there once.", link: `${base}/central` }
      : { state: "ready", link: `${base}/central`, addLink: `${base}/add`, currency: "CAD" };
    await new Promise((r) => setTimeout(r, 250));
    if (step === "prepare") {
      const lines = linesOf(book || {}).filter((l: any) => typeof args.variantId !== "string" || l.variantId === args.variantId);
      const sure = !args.words && args.variantId === undefined && (/cardigan/i.test(book?.title || "") || !!args.pages?.[lines[0]?.variantId]);
      return { byPage: true, title: book?.title || "", addLink: `${base}/add`, closed: {}, choices: lines.map((l: any, i: number) => ({ ...l, sure: sure && i < 2, page: sure && i < 2 ? `B0SAMPLE${i}1` : "", pages: args.words === "nothing" ? [] : pagesOf(book || {}, i, l.name) })) };
    }
    if (step === "list") { const made = listing(book, 0, { condition: args.condition, lines: linesOf(book).filter((l: any) => args.pages[l.variantId]).map((l: any) => ({ ...l, page: args.pages[l.variantId] })) }); listings = [...(await all()).filter((l) => l.productId !== book.id), made]; return { listing: made }; }
    if (step === "end") { listings = (await all()).filter((l) => !args.productIds.includes(l.productId)); return { ended: args.productIds }; }
    if (step === "markup") { markup = args.percent; listings = (await all()).map((l) => { const now = linesOf(books.find((b) => b.id === l.productId) || {}); return { ...l, lines: l.lines.map((x: any) => ({ ...x, price: now.find((n: any) => n.variantId === x.variantId)?.price ?? x.price })) }; }); return { markup }; }
    return {};
  };
}
