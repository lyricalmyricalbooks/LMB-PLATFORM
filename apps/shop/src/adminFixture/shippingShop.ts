// A made-up shop for Settings › Shipping's redesigned pages (`?page=settings/shipping&on=newshipping&delivery=several`):
// new (prices filled in by Get started, not open yet), one, several, stop (something stops sales), many, or none. Saved
// only in this page. `&savefail=1` fails the first save, as a lost connection would.
const pic = (path: string) => [{ url: `/samples/${path}.webp` }];
const PRODUCTS: [string, string, number, string, string][] = [
  ["mug", "Stoneware mug", 28, "420 g", "home/mug"], ["napkins", "Linen napkins", 36, "260 g", "home/napkins"], ["tins", "Candle tin set", 32, "640 g", "home/candle-tins"], ["print", "Botanical print", 24, "90 g", "books/botanical-print"],
  ["cardigan", "Crochet cardigan", 148, "720 g", "clothing/cardigan"], ["oil", "Olive oil", 22, "980 g", "food/olive-oil"], ["jam", "Strawberry jam", 11, "460 g", "food/jam"], ["tea", "Loose leaf tea", 16, "150 g", "food/loose-tea"],
  ["plates", "Dinner plates", 84, "3.1 kg", "home/plates"], ["bowls", "Serving bowls", 56, "1.85 kg", "home/bowls"], ["notebook", "Lined notebook", 14, "180 g", "books/notebook"], ["candle", "Pillar candle", 18, "510 g", "home/pillar-candle"],
  ["towels", "Bath towels", 48, "1.3 kg", "home/towels"], ["tee", "Striped tee", 44, "210 g", "clothing/striped-tee"], ["stool", "Oak stool", 220, "5.4 kg", "made/stool"], ["shelf", "Wall shelf", 96, "", "made/wall-shelf"],
];
let ids = 0;
const rate = (name: string, base: number, additional: number, deliveryDays: string, more: any = {}) => ({ id: `r${++ids}`, name, type: "flat", enabled: true, base, additional, deliveryDays, minPrice: null, maxPrice: null, ...more });
const zone = (name: string, where: any, rates: any[]) => ({ id: `z${++ids}`, name, countries: [], continents: [], regions: [], restOfWorld: false, ...where, rates });
const zones = ([a, b, c, d]: number[], [e, f, g, h]: number[], fast = false) => [
  zone("Canada", { countries: ["CA"] }, [rate("Standard", a, e, "3–7"), ...(fast ? [rate("Express", a + 10, e + 2, "1–2")] : [])]),
  zone("The territories", { regions: ["CA-NT", "CA-NU", "CA-YT"] }, [rate("Standard", b, f, "")]),
  zone("United States", { countries: ["US"] }, [rate("Standard", c, g, "6–10")]),
  zone("Everywhere else", { restOfWorld: true }, [rate("Standard", d, h, "10–20")]),
];

export function installShippingShop(api: any, kind: string, fails: boolean) {
  const on: Record<string, string> = {}, put = (id: string, list: string[]) => list.forEach((p) => { on[p] = id; });
  const at = "2026-12-20T10:00:00.000Z";
  const usual: any = { id: "general-profile", name: "Usual prices", zones: zones([9, 16, 13, 22], [4, 6, 5, 8], true), createdAt: at, updatedAt: "2026-12-22T10:00:00.000Z" };
  let profiles: any[] = kind === "none" ? [] : [usual], shown = PRODUCTS;
  if (kind === "new") { profiles = [{ ...usual, id: "k3x9", name: "Standard shipping", zones: zones([9, 16, 13, 22], [4, 6, 5, 8]), updatedAt: at }]; shown = [PRODUCTS[0], PRODUCTS[11]]; }
  if (["several", "stop", "many"].includes(kind)) {
    usual.freeShippingOver = 100;
    profiles.push({ id: "fragile", name: "Fragile", handlingFee: 2, onlyThese: true, zones: zones([15, 26, 22, 0], [6, 9, 8, 0]).slice(0, 3) }, { id: "flat", name: "Flat and light", zones: zones([6, 10, 8, 14], [1, 2, 1, 2]) });
    put("fragile", ["mug", "plates", "bowls"]); put("flat", ["print", "notebook", "tea"]);
  }
  if (kind === "stop") { profiles[1].zones[2].rates = []; profiles[1].onlyThese = false; profiles[2].zones[0].rates[0].enabled = false; on.tee = "gone"; }
  if (kind === "many") [["Heavy and large", 24, ["stool", "shelf"]], ["Clothing", 11, ["cardigan", "tee"]], ["Bottles", 14, ["oil"]], ["Candles", 10, ["tins", "candle"]], ["Food", 12, ["jam"]], ["Bulky linens", 16, ["towels"]], ["Gift boxes", 13, []]].forEach(([name, n, list]: any, i) => { profiles.push({ id: `more${i}`, name, zones: zones([n, n * 1.75, n + 5, n + 14], [4, 6, 5, 8]) }); put(`more${i}`, list); });
  let books = shown.map(([id, title, price, weight, path]) => ({ id, title, retailPrice: price, weight, status: "live", photos: pic(path), ...(on[id] ? { shippingProfileId: on[id] } : {}) }));
  let fail = fails;
  const copy = (v: any) => JSON.parse(JSON.stringify(v)), wait = async () => { await new Promise((r) => setTimeout(r, 250)); if (fail) { fail = false; throw Object.assign(new Error("Failed to get document because the client is offline."), { code: "unavailable" }); } };
  const move = (to: string, is: (b: any) => boolean) => { books = books.map((b) => (is(b) ? { ...b, shippingProfileId: to } : b)); };
  const settings = api.getSettings;
  Object.assign(api, {
    migrateShippingProfiles: async () => {}, getAllBooks: async () => copy(books), getShippingProfiles: async () => copy(profiles),
    getShippoConfig: async () => ({ configured: false }), getFirstWeek: async () => ({ publishes: "other", details: { at } }),
    getSettings: async () => ({ ...(await settings()), location: { street: "18 Harbour Road", city: "Lunenburg", state: "Nova Scotia", zip: "B0J 2C0", country: "Canada" }, design: { showUnderConstruction: kind === "new" }, returns: { enabled: kind !== "new", windowDays: 30 }, localFulfillment: { enabled: kind !== "new", pickupLocations: kind === "new" ? [] : [kind === "stop" ? { id: "front", enabled: true } : { id: "front", enabled: true, name: "Pick up at the shop", price: 0, address: { street: "18 Harbour Road", city: "Lunenburg", state: "Nova Scotia", zip: "B0J 2C0", country: "Canada" }, hours: "Tuesday to Saturday, 10 to 5" }], deliveryZones: kind === "new" || kind === "stop" ? [] : [{ id: "near", enabled: true, name: "Lunenburg and Mahone Bay", price: 6, minimumSubtotal: 40, postalPrefixes: ["B0J"], postalCodes: [], estimate: "Delivered within 2 days" }] } }),
    createShippingProfile: async (p: any) => { await wait(); const id = `made${++ids}`; profiles = [...profiles, { ...copy(p), id }]; return { id }; },
    updateShippingProfile: async (id: string, p: any) => { await wait(); profiles = profiles.map((x) => (x.id === id ? { ...x, ...copy(p), id } : x)); },
    createUsualShippingProfile: async (p: any) => { await wait(); profiles = [{ ...copy(p), id: "general-profile" }]; return { id: "general-profile" }; },
    keepUsualShippingProfile: async (was: string) => { await wait(); profiles = profiles.map((p) => (p.id === was ? { ...p, id: "general-profile" } : p)); move("general-profile", (b) => b.shippingProfileId === was); },
    noteShippingProfile: async (id: string, note: any) => { await wait(); profiles = profiles.map((p) => (p.id === id ? { ...p, ...note } : p)); },
    deleteShippingProfile: async (id: string) => { await wait(); move("general-profile", (b) => b.shippingProfileId === id); profiles = profiles.filter((p) => p.id !== id); },
    assignProductsToShippingProfile: async (to: string, add: string[], removed: string[] = []) => { await wait(); move(to, (b) => add.includes(b.id)); move("general-profile", (b) => removed.includes(b.id)); },
  });
}
