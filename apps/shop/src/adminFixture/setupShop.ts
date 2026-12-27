// A shop being set up, kept in memory (`?page=overview&setup=new|some|ready`, `&ask=1` before What do you sell is answered): Home's cards, every page they open, Make it
// yours and Open your shop all work, and what is saved shows on the cards. `&kind=products|services|both`,
// `&site=<starter>` for the website chosen, `&name=none` for a shop with no name yet. The new way to start (`&on=newstart,…`):
// `&pay=half|check` is a Stripe setup left halfway or being checked, `&moved=42` a shop that moved in with that many
// products, `&brought=10` one that picked ten while signing up, `&open=1` with `&setup=ready` one that opened yesterday (scripts/start-check.mjs).
import { shopProfile } from "../lib/shopProfile";
import { adminApi } from "../app/admin/api";
import { bookingsData } from "../app/admin/bookingsApi";

const params = new URLSearchParams(location.search);
const step = params.get("setup") || "new";
const kind = params.get("kind") || "products";
const at = "2026-12-20T10:00:00.000Z";
const past = step !== "new";

const { libraryLook } = await import("../app/admin/lookGallery");
const { starterSampleBooks } = await import("../app/admin/studio/presetContent");
const { applyChosenLook } = await import("../app/admin/chooseLook");
const { coloursOf } = await import("../app/admin/websiteChoice");
const firstStyle = (id: string) => coloursOf(id)[0]?.id;
const { setThemeBackend } = await import("../app/admin/themeStore");
const { GOODS_ANNOUNCEMENT } = await import("../app/admin/sells");
const site = params.get("site") || (kind === "services" ? "starter-salon" : "juniper-slow-season");
const samples = starterSampleBooks(libraryLook("starter-gallery")!);
const name = params.get("name") === "none" ? "" : "Juniper Goods";
(shopProfile as any).name = name;
(shopProfile as any).siteUrl = "https://juniper-goods.example";
(shopProfile as any).payments = { provider: params.get("provider") === "square" ? "square" : "stripe", mode: "platform" };

const week: any = {
  plan: "both", country: "CA", sellingToday: "starting", publishes: kind === "services" ? "hair" : "other", sells: kind === "services" ? "hair" : "other",
  ...(kind === "both" ? { sellsProducts: true, leadSide: "products", publishes: "hair", sells: "hair" } : {}), ...(params.has("ask") ? {} : { offer: { at } }),
};
const settings: any = { info: { name, email: "hello@juniper-goods.example" }, location: { country: "Canada" }, design: { ...structuredClone((adminApi as any).getDefaultSettings().design), announcementText: GOODS_ANNOUNCEMENT, showUnderConstruction: true } };
let books: any[] = past ? [{ ...samples[0], id: "own-1", title: "Speckled mug", retailPrice: 32, status: "published", isExample: false }] : [];
let profiles: any[] = [];
let draft: any = structuredClone(settings.design), rev = 1, saved: any[] = [];
let services: any[] = step === "ready" && kind !== "products" ? [{ id: "s1", name: "Cut and finish", minutes: 45, priceMinor: 6500, payment: "atShop", active: true, location: "", photo: "" }] : [];
let calendar = { ...(await bookingsData.readSetup()).settings, live: step === "ready", hours: [[], ...Array.from({ length: 5 }, () => [{ start: "10:00", end: "17:00" }]), []] } as any;
const pay = params.get("pay");
let paid = step === "ready" && !pay;

setThemeBackend({
  open: async () => ({ draft: structuredClone(draft), rev, savedThemes: saved }),
  write: async (_rev: number, next: any, live?: any) => {
    draft = structuredClone(next);
    if (live) settings.design = structuredClone(live);
    return ++rev;
  },
  saveThemes: async (_before: any[], next: any[]) => { saved = next; }, fieldUpdate: async () => {}, readField: async () => undefined, watch: () => () => {},
} as any);

const api = adminApi as any;
(await import("../app/admin/auditLog")).auditLog.record = async () => {};
const copy = <T,>(x: T): T => structuredClone(x);
/** What a move from an old shop brings besides products, kept so it can be looked at and taken back. */
const moved: Record<string, any[]> = { pages: [], posts: [], discounts: [], redirects: [], notes: [], joiners: [] };
const failing = new Set((params.get("fail") || "").split("|").filter(Boolean));
const kept = (list: string, get: string, make: string, drop: string) => ({
  [get]: async () => copy(moved[list]),
  [make]: async (x: any, options: any = {}) => { const row = { ...copy(x), id: options.id || `${list}-${moved[list].length + 1}` }; moved[list] = [...moved[list].filter((r) => r.id !== row.id), row]; return copy(row); },
  [drop]: async (id: string) => { moved[list] = moved[list].filter((r) => r.id !== id); },
});
// oldShopApi asks the server with the signed-in person's token; the fixture's pretend owner has one (development only).
(globalThis as any).__fixtureIdToken = "fixture-token";
Object.assign(api, {
  getFirstWeek: async () => copy(week),
  updateFirstWeek: async ({ done, ...rest }: any) => { Object.assign(week, rest); if (done) week.done = { ...week.done, ...done }; },
  getSetupHandover: async () => (params.get("brought") ? { file: { name: "old shop.csv", rows: Number(params.get("brought")), parts: 1, at } } : null),
  getSetupHandoverFile: async () => ["Title,Price,Stock", ...Array.from({ length: Number(params.get("brought")) || 0 }, (_, i) => `Oak piece ${i + 1},${40 + i * 5},${1 + (i % 4)}`)].join("\n"),
  getSettings: async () => copy(settings), getPublicSettings: async () => copy(settings),
  updateSettings: async (change: any) => { Object.assign(settings, copy(change)); },
  setUnderConstruction: async (on: boolean) => { settings.design.showUnderConstruction = on; },
  getNotificationSettings: async () => ({ brand: {} }), setEmailTheme: async () => {},
  setReturnDays: async () => {}, getRecentEmailLog: async () => [],
  getBooks: async () => copy(books), getAllBooks: async () => copy(books),
  getBook: async (id: string) => copy(books.find((b) => b.id === id) ?? null),
  // Slow enough to watch when `?slow=<ms>`: the bring-over page fills up as it goes (scripts/move-check.mjs).
  createBook: async (b: any, options: any = {}) => {
    if (params.get("slow")) await new Promise((r) => setTimeout(r, Number(params.get("slow"))));
    if (failing.has(b.title)) { failing.delete(b.title); throw new Error("offline"); }
    const made = { ...b, id: options.id || `own-${books.length + 1}` }; books = [...books.filter((x) => x.id !== made.id), made]; return copy(made);
  },
  updateBook: async (id: string, patch: any) => { books = books.map((b) => (b.id === id ? { ...b, ...copy(patch) } : b)); },
  deleteBook: async (id: string) => { books = books.filter((b) => b.id !== id); },
  uploadFile: (file: File) => new Promise<string>((done, no) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = no; r.readAsDataURL(file); }),
  clearExampleProducts: async () => 0, recordAuditLog: async () => {},
  ...kept("pages", "getPages", "createPage", "deletePage"), ...kept("posts", "getPosts", "createPost", "deletePost"), ...kept("discounts", "getDiscounts", "saveDiscount", "deleteDiscount"),
  getRedirects: async () => copy(moved.redirects), saveRedirects: async (list: any[]) => { moved.redirects = copy(list); },
  changeCollections: async (change: any) => { settings.collections = copy(change(copy(settings.collections || []))); return copy(settings.collections); },
  listCustomerNotes: async () => copy(moved.notes), getMarketingConsent: async () => ({ subscribed: new Set<string>(), optedOutHashes: new Set<string>() }),
  saveCustomerNote: async (id: string, note: any) => { moved.notes = [...moved.notes.filter((n) => n.id !== id), { id, ...copy(note) }]; },
  takeBackCustomerNote: async (id: string) => { moved.notes = moved.notes.filter((n) => n.id !== id); return true; },
  addImportedSubscriber: async (email: string) => { moved.joiners.push(email); return true; }, removeImportedSubscriber: async (email: string) => { moved.joiners = moved.joiners.filter((e) => e !== email); },
  giftCardAdmin: async (_op: string, body: any) => ({ added: body?.cards?.length || 0, emailed: 0, emailFailed: 0, skipped: [], ids: (body?.cards || []).map((c: any) => c.code) }),
  getShippingProfiles: async () => copy(profiles), createShippingProfile: async (p: any) => { profiles = [...profiles, copy(p)]; },
  getParcelPresets: async () => [], saveParcelPresets: async () => {},
  getOrders: async () => [], getAllOrders: async () => [], getRecentOrders: async () => [],
  platformPayments: async (what: string) => {
    if (what !== "status") paid = true;
    const given = paid || pay === "check";
    return { provider: (shopProfile as any).payments.provider, connected: given || pay === "half", detailsSubmitted: given, chargesEnabled: paid, payoutsEnabled: paid, platformFee: { percent: 0, refundedWithRefunds: false },
      needs: pay === "half" && !paid ? [{ key: "bank", words: "your bank details", pastDue: false }] : [], deadline: null };
  },
});
bookingsData.readSetup = async () => ({ services: copy(services), settings: copy(calendar), saved: true });
bookingsData.admin = (async (op: string, body: any) => {
  if (op === "saveService") services = [...services.filter((s) => s.id !== body.service.id), { ...body.service, id: body.service.id || `s${services.length + 1}` }];
  if (op === "saveSettings") calendar = { ...calendar, ...body.settings };
  if (op === "setLive") calendar = { ...calendar, live: body.live === true };
  if (op === "deleteService") services = services.filter((s) => s.id !== body.id);
  if (op === "importServices") {
    const added = body.services.map((s: any, i: number) => ({ ...s, id: `s${services.length + i + 1}`, active: true }));
    services = [...services, ...added];
    return { added: copy(added), skipped: [] };
  }
  if (op === "times") return { times: ["10:00", "11:30", "14:00"] };
  const last = services[services.length - 1];
  return { ok: true, id: last?.id, service: copy(last) };
}) as any;

if (past) {
  week.welcome = { at, theme: site, style: firstStyle(site), firstRun: true };
  await applyChosenLook(libraryLook(site)!, copy(settings), week.publishes, { kind: kind as any });
  // `&open=1`: the shop is open to shoppers already.
  settings.design = { ...copy(draft), showUnderConstruction: !params.get("open") };
}
if (step === "ready") {
  week.bring = { at, skipped: true }; week.payments = { at, ready: true }; week.done = { address: at };
  const { starterProfile, shippingStarterFor } = await import("../app/admin/shippingStage");
  profiles = [starterProfile(shippingStarterFor("Canada"), () => crypto.randomUUID(), "other", { freeOver: 75 })];
  settings.location = { street: "12 Queen Street", city: "Toronto", state: "ON", zip: "M5H 2N2", country: "Canada" };
}
if ((params.get("on") || "").split(",").includes("newstart")) {
  // Without a plan document the last look asks for no agreement; the fixture has no shop database to wait for.
  const { platformPlanSource } = await import("../app/admin/platformPlanApi");
  if (!params.get("plan")) platformPlanSource.watch = (next) => { next(null); return () => {}; };
  if (past) week.done = { ...week.done, startSet: at, ...(pay ? { payStarted: at } : {}) };
  if (kind === "products") week.productGroups = ["home"];
  if (params.get("open") && step === "ready") week.finalCheck = { at: new Date(Date.now() - 86_400_000).toISOString(), opened: true };
  // A shop this new has nothing waiting in its stockroom or its calendar.
  const { stockroomApi } = await import("../app/admin/stockroom/stockroomData"), full = stockroomApi.load;
  stockroomApi.load = async (...a: any[]) => { const all: any = await (full as any)(...a); return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, Array.isArray(v) ? [] : v])) as any; };
  const count = Number(params.get("moved")) || 0;
  if (count) {
    books = Array.from({ length: count }, (_, i) => ({ ...samples[i % samples.length], id: `own-${i + 1}`, status: "published", isExample: false }));
    week.bring = { at, from: "online" }; week.sellingToday = "online";
  }
}
(window as any).__setupShop = { week, settings, moved, books: () => copy(books), services: () => copy(services) };
