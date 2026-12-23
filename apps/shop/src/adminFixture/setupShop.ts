// A shop being set up, kept in memory (`?page=overview&setup=new|some|ready`): Home's cards, every page they open, Make it
// yours and Open your shop all work, and what is saved shows on the cards. `&kind=products|services|both`,
// `&site=<starter>` for the website chosen, `&name=none` for a shop with no name yet.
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
  ...(kind === "both" ? { sellsProducts: true, leadSide: "products", publishes: "hair", sells: "hair" } : {}), offer: { at },
};
const settings: any = { info: { name, email: "hello@juniper-goods.example" }, location: { country: "Canada" }, design: { ...structuredClone((adminApi as any).getDefaultSettings().design), announcementText: GOODS_ANNOUNCEMENT, showUnderConstruction: true } };
let books: any[] = past ? [{ ...samples[0], id: "own-1", title: "Speckled mug", retailPrice: 32, status: "published", isExample: false }] : [];
let profiles: any[] = [];
let draft: any = structuredClone(settings.design), rev = 1, saved: any[] = [];
let services: any[] = step === "ready" && kind !== "products" ? [{ id: "s1", name: "Cut and finish", minutes: 45, priceMinor: 6500, payment: "atShop", active: true, location: "", photo: "" }] : [];
let calendar = { ...(await bookingsData.readSetup()).settings, live: step === "ready", hours: [[], ...Array.from({ length: 5 }, () => [{ start: "10:00", end: "17:00" }]), []] } as any;
let paid = step === "ready";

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
const copy = <T,>(x: T): T => structuredClone(x);
Object.assign(api, {
  getFirstWeek: async () => copy(week),
  updateFirstWeek: async ({ done, ...rest }: any) => { Object.assign(week, rest); if (done) week.done = { ...week.done, ...done }; },
  getSetupHandover: async () => null,
  getSettings: async () => copy(settings), getPublicSettings: async () => copy(settings),
  updateSettings: async (change: any) => { Object.assign(settings, copy(change)); },
  setUnderConstruction: async (on: boolean) => { settings.design.showUnderConstruction = on; },
  setReturnDays: async () => {}, getRecentEmailLog: async () => [],
  getBooks: async () => copy(books), getAllBooks: async () => copy(books),
  createBook: async (b: any) => { const made = { ...b, id: `own-${books.length + 1}` }; books = [...books, made]; return copy(made); },
  getShippingProfiles: async () => copy(profiles), createShippingProfile: async (p: any) => { profiles = [...profiles, copy(p)]; },
  getParcelPresets: async () => [], saveParcelPresets: async () => {},
  getOrders: async () => [], getAllOrders: async () => [], getRecentOrders: async () => [],
  customDomains: async () => ({ domains: [] }),
  platformPayments: async (what: string) => {
    if (what !== "status") paid = true;
    return { provider: (shopProfile as any).payments.provider, connected: paid, detailsSubmitted: paid, chargesEnabled: paid, payoutsEnabled: paid, platformFee: { percent: 0, refundedWithRefunds: false }, needs: [], deadline: null };
  },
});
bookingsData.readSetup = async () => ({ services: copy(services), settings: copy(calendar), saved: true });
bookingsData.admin = (async (op: string, body: any) => {
  if (op === "saveService") services = [...services.filter((s) => s.id !== body.service.id), { ...body.service, id: body.service.id || `s${services.length + 1}` }];
  if (op === "saveSettings") calendar = { ...calendar, ...body.settings };
  if (op === "setLive") calendar = { ...calendar, live: body.live === true };
  return { ok: true, id: services[services.length - 1]?.id };
}) as any;

if (past) {
  week.welcome = { at, theme: site, style: firstStyle(site), firstRun: true };
  await applyChosenLook(libraryLook(site)!, copy(settings), week.publishes, { kind: kind as any });
  settings.design = { ...copy(draft), showUnderConstruction: true };
}
if (step === "ready") {
  week.bring = { at, skipped: true }; week.payments = { at, ready: true }; week.done = { address: at };
  const { starterProfile, shippingStarterFor } = await import("../app/admin/shippingStage");
  profiles = [starterProfile(shippingStarterFor("Canada"), () => crypto.randomUUID(), "other", { freeOver: 75 })];
  settings.location = { street: "12 Queen Street", city: "Toronto", state: "ON", zip: "M5H 2N2", country: "Canada" };
}
(window as any).__setupShop = { week, settings };
