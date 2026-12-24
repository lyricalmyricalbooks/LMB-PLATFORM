// Channels › eBay on made-up data (`?page=channels/ebay&busy=1`). `?ebay=off` isn't connected yet, `?ebay=policies` has one
// thing to set up there, `?ebay=empty` lists nothing yet. Listing, taking off and prices stay in memory.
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
