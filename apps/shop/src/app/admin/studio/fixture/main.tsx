// Development-only entry for studio-fixture.html: the real Studio with an in-memory adminApi.
// Browser checks (scripts/studio-e2e.mjs) read window.__studioFixture.calls to see what Studio
// would have saved.
import { createRoot } from "react-dom/client";
import "../../../../styles/index.css";
import "../../../../styles/adminCompat.css";
import { adminApi } from "../../api";
import { auditLog } from "../../auditLog";
import { StudioEditor } from "../StudioEditor";
import { TOUR_KEY } from "../StudioTour";
import { createStudioFixture, installFakeStudioApi } from "./fakeStudioApi";
import { parseStudioLocation } from "../../../lib/studioLocation";
import { setFreePhotoTransport } from "../freePhotos";
import { setAiTransport } from "../../aiWriter";
import { applyAdminLook } from "../../riso/adminLook";
import { startersData } from "../../platformStarters";
import { featuresData } from "../../featuresApi";
import { bookingsData } from "../../bookingsApi";
import { waysData } from "../../waysApi";
import { extrasData } from "../../extrasApi";
import { WAY_IDS, type WayId } from "../../../../shared/waysToSell";
import { THEME_LIBRARY } from "../themeLibrary";
import { applyStarter } from "../starterDesign";
import { shopActionsApi } from "../../shopHelper";
import { getSectionMeta } from "../../ThemeEditorExtensions";
import { STARTER_SITES } from "../../lookGallery";
import { ShopSellsContext, ShopWordsContext } from "../../shopWords";
import { wordsFor } from "../../../../shared/shopSells";
import { cleanBookingSettings } from "../../../../shared/bookingTimes";
import { outsideDesigner, searchPlaces } from "../../searchEverywhere";
import { keptIn } from "../../connections";

/** The pages of the shop admin around the designer, so Find can point outside it here too. */
const ADMIN_PAGES = [["catalog", "Products"], ["orders", "Orders"], ["discounts", "Discounts", "Marketing"], ["languages", "Languages", "Online store"], ["settings/general", "General", "Settings"], ["settings/shipping", "Shipping", "Settings"], ["settings/payments", "Payments", "Settings"], ["settings/taxes", "Taxes", "Settings"], ["settings/google", "Google", "Settings"], ["design", "Online store"]]
  .map(([id, label, under]) => ({ id, label, path: under ? `${under} › ${label}` : label }));
const outside = searchPlaces(ADMIN_PAGES, { combined: true, services: false, off: [], hidden: new Set(), w: s => s });
const findElsewhere = (typed: string) => outsideDesigner(outside, typed);

// The fixture wears the admin's one look, as Studio does inside a shop's admin.
applyAdminLook();
// The first-visit tour stays away from browser checks (it would sit over what they click); `?tour=1` shows it.
if (!new URLSearchParams(location.search).has("tour")) { try { localStorage.setItem(TOUR_KEY, "1"); } catch { /* blocked */ } }

// `?live=1` loads a snapshot of the published design (features/site/__fixtures__/liveDesign.json).
const live = new URLSearchParams(location.search).has("live")
  ? (await import("../../../features/site/__fixtures__/liveDesign.json")).default as any : null;
// `?starter=aurel-editorial` opens Studio on that starter website as a new shop gets it (sample sections and all).
const starterId = new URLSearchParams(location.search).get("starter");
const starterTheme = starterId ? (THEME_LIBRARY as any[]).find((t) => t.id === starterId) : null;
const starterBuilt = starterTheme ? applyStarter({}, starterTheme, getSectionMeta, undefined, undefined, { sample: true }) : null;
const fixture = createStudioFixture({
  ...(live ? { settings: { design: live.design, draftDesign: live.design } } : {}),
  // `?media=denied` behaves as if the media library's Firestore rules weren't deployed yet.
  mediaDenied: new URLSearchParams(location.search).get("media") === "denied",
});
// `&fresh=1`: only in the draft, as right after picking it. Shoppers still have the plain design every shop is made with.
const fresh = new URLSearchParams(location.search).has("fresh");
if (starterBuilt) { if (!fresh) fixture.settings.design = starterBuilt; fixture.settings.draftDesign = JSON.parse(JSON.stringify(starterBuilt)); }
// `?audit=1` (scripts/studio-control-audit.mjs): the shop has what its settings are about, so each has something to change.
if (new URLSearchParams(location.search).has("audit")) Object.assign(fixture.settings, {
  social: { instagram: "https://instagram.com/yourpress", facebook: "https://facebook.com/yourpress" },
  // Made up: it only has the shape of a test key, so the card box and its settings are drawn.
  payments: { testMode: true, stripe: { connected: true, testPublicKey: "pk_test_abcdefghijklmnopqrstuvwxyz" } },
  policies: { shipping: "We ship twice a week.", returns: "Send it back within 30 days.", privacy: "We keep only what an order needs." },
});
// `?bookings=1` shows Studio as a shop that takes bookings sees it (the Book a time links in the header and footer).
// ── Starter websites (platform/starters, control-room/starterSites.js): `?starters=aurel-editorial*,juniper-catalogue`
// offers those starters in that order, a trailing * marks one New; the rest are hidden. None without it (every starter). ──
{
  const listed = (new URLSearchParams(location.search).get("starters") || "").split(",").filter(Boolean);
  const order = listed.map((id) => id.replace(/\*$/, ""));
  // `?hiddenStyles=aurel-editorial/sand` hides that style, as the control room's switch does.
  const hiddenStyles = (new URLSearchParams(location.search).get("hiddenStyles") || "").split(",").filter(Boolean);
  const choice = listed.length ? { order, hidden: [], fresh: listed.filter((id) => id.endsWith("*")).map((id) => id.slice(0, -1)), known: order, hiddenStyles }
    : hiddenStyles.length ? { order: STARTER_SITES, hidden: [], fresh: [], known: STARTER_SITES, hiddenStyles } : null;
  startersData.watch = (onChange) => { onChange(choice); return () => {}; };
}
{
  const params = new URLSearchParams(location.search);
  const splitList = (name: string) => (params.get(name) || "").split(",").map(s => s.trim()).filter(Boolean);
  const isWayId = (id: string): id is WayId => (WAY_IDS as readonly string[]).includes(id);
  const EXTRA_IDS = ["repeats", "trade", "points", "countries", "languages"] as const;
  type ExtraKey = (typeof EXTRA_IDS)[number];
  const isExtraKey = (id: string): id is ExtraKey => (EXTRA_IDS as readonly string[]).includes(id);
  const LIVE_KEYS = ["bookingsLive", "eventsLive", "classesLive", "givingLive", "membershipsLive", "rentalsLive", "setsLive"] as const;
  type LiveKey = (typeof LIVE_KEYS)[number];

  const audit = params.has("audit");
  const waysAllowed = new Set<WayId>(audit ? WAY_IDS : []);
  const waysChosen = new Set<WayId>(audit ? WAY_IDS : []);
  const extras: Record<string, boolean> = {};
  if (audit) for (const id of EXTRA_IDS) extras[id] = true;
  const live: Record<LiveKey, boolean | null> = {
    // `&closed=bookings` on top: bookings are there, and shoppers have never been able to book (null, as in a new shop).
    bookingsLive: audit || (splitList("closed").includes("bookings") ? null : params.has("bookings")),
    eventsLive: audit || params.has("events"),
    classesLive: audit || params.has("classes"),
    givingLive: audit || params.has("support"),
    membershipsLive: audit || params.has("membership"),
    rentalsLive: audit || params.has("rentals"),
    setsLive: audit || params.has("sets"),
  };
  const wayFlagMap: [string, WayId][] = [
    ["events", "events"],
    ["classes", "classes"],
    ["support", "giving"],
    ["membership", "memberships"],
    ["rentals", "rentals"],
  ];
  for (const [param, way] of wayFlagMap) {
    if (params.has(param)) {
      waysAllowed.add(way);
      waysChosen.add(way);
    }
  }
  for (const id of splitList("waysAllowed")) {
    if (isWayId(id)) waysAllowed.add(id);
  }
  for (const id of splitList("extras")) {
    if (isExtraKey(id)) extras[id] = true;
  }
  const featuresOff = new Set<string>(audit ? [] : splitList("featuresOff"));
  const closed = new Set<string>(audit ? [] : splitList("closed").filter(id => id !== "bookings"));
  const kept = new Set<string>(audit ? [] : splitList("kept"));
  for (const id of kept) featuresOff.add(id);

  const state = {
    bookings: audit || params.has("bookings"),
    waysAllowed: [...waysAllowed],
    waysChosen: [...waysChosen],
    extras,
    featuresOff: [...featuresOff],
    closed: [...closed],
    kept: [...kept],
    live,
  };

  const syncSettings = () => {
    Object.assign(fixture.settings, {
      ...state.live,
      extras: { ...state.extras },
      featuresOff: [...state.featuresOff],
      waysClosed: [...state.closed],
    });
  };
  syncSettings();

  const platformPayload = () => ({
    off: [...state.featuresOff],
    kept: [...state.kept],
    closed: Object.fromEntries(state.closed.map(id => [id, true])),
  });
  const extrasPayload = () => ({
    extras: { ...state.extras },
    featuresOff: [...state.featuresOff],
    waysClosed: [...state.closed],
    ...state.live,
  });

  const featureSubs = new Set<(v: any) => void>();
  const bookingSubs = new Set<(v: boolean) => void>();
  const waysAllowedSubs = new Set<(v: WayId[]) => void>();
  const waysChosenSubs = new Set<(v: WayId[]) => void>();
  const extrasSubs = new Set<(v: any) => void>();

  const watchSet = <T,>(subs: Set<(v: T) => void>, read: () => T) => (onChange: (v: T) => void) => {
    subs.add(onChange);
    onChange(read());
    return () => { subs.delete(onChange); };
  };
  featuresData.watch = watchSet(featureSubs, platformPayload);
  bookingsData.watchOn = watchSet(bookingSubs, () => state.bookings);
  waysData.watchAllowed = watchSet(waysAllowedSubs, () => [...state.waysAllowed]);
  waysData.watchChosen = watchSet(waysChosenSubs, () => [...state.waysChosen]);
  extrasData.watch = watchSet(extrasSubs, extrasPayload);

  (window as any).__studioSetFeatures = (patch: {
    bookings?: boolean;
    waysAllowed?: WayId[];
    waysChosen?: WayId[];
    extras?: Record<string, boolean>;
    featuresOff?: string[];
    closed?: string[];
    kept?: string[];
  } & Partial<Record<LiveKey, boolean>>) => {
    if (typeof patch.bookings === "boolean") state.bookings = patch.bookings;
    if (Array.isArray(patch.waysAllowed)) state.waysAllowed = patch.waysAllowed.filter(isWayId);
    if (Array.isArray(patch.waysChosen)) state.waysChosen = patch.waysChosen.filter(isWayId);
    if (patch.extras && typeof patch.extras === "object") state.extras = { ...state.extras, ...patch.extras };
    if (Array.isArray(patch.featuresOff)) state.featuresOff = [...patch.featuresOff];
    if (Array.isArray(patch.closed)) state.closed = [...patch.closed];
    if (Array.isArray(patch.kept)) state.kept = [...patch.kept];
    for (const key of LIVE_KEYS) {
      if (typeof patch[key] === "boolean") state.live[key] = patch[key]!;
    }
    syncSettings();
    const p = platformPayload();
    const e = extrasPayload();
    for (const fn of featureSubs) fn(p);
    for (const fn of bookingSubs) fn(state.bookings);
    for (const fn of waysAllowedSubs) fn([...state.waysAllowed]);
    for (const fn of waysChosenSubs) fn([...state.waysChosen]);
    for (const fn of extrasSubs) fn(e);
  };
  (window as any).__studioOnTurnOn = (id: string) => {
    if (isWayId(id)) {
      const nextAllowed = state.waysAllowed.includes(id) ? state.waysAllowed : [...state.waysAllowed, id];
      const nextChosen = state.waysChosen.includes(id) ? state.waysChosen : [...state.waysChosen, id];
      (window as any).__studioSetFeatures({ waysAllowed: nextAllowed, waysChosen: nextChosen });
    } else if (isExtraKey(id)) {
      (window as any).__studioSetFeatures({ extras: { [id]: true } });
    }
  };
}
// Version history starts with the published design kept once (Studio › Studio actions › Version history).
fixture.versions = [{ id: "v-published", kind: "published", label: "Published 8 Oct 2026", createdAt: "2026-10-08T15:00:00.000Z", design: JSON.parse(JSON.stringify(fixture.settings.design)) }];
// `?olderStarter=aurel-editorial/sand` shows Studio for a shop that started from an older version of that starter (and
// changed its button corners), so Themes offers the new version (starterVersions.ts).
{
  const older = new URLSearchParams(location.search).get("olderStarter");
  if (older) {
    const [id, style] = older.split("/");
    const { applyLook } = await import("../themeSwitch");
    const { withStyle } = await import("../starterStyles");
    const { libraryLook } = await import("../../lookGallery");
    for (const key of ["design", "draftDesign"] as const) {
      const applied = applyLook(fixture.settings[key] || fixture.settings.design, withStyle(libraryLook(id), style));
      fixture.settings[key] = { ...applied, buttonRadius: 23, themeBase: { ...applied.themeBase, sig: "older", version: undefined } };
    }
  }
}
// `?goods=starter-wardrobe`: the shop sells that starter's sample products and has their photos in its library, to make a
// website by hand on a real range (big designer plan, stage 6).
{
  const goods = new URLSearchParams(location.search).get("goods");
  if (goods) {
    const { starterSampleBooks } = await import("../presetContent");
    const { libraryLook } = await import("../../lookGallery");
    const look: any = libraryLook(goods);
    fixture.books = starterSampleBooks(look);
    const urls = [...new Set(JSON.stringify(look).match(/\/starters\/[\w-]+\/(?:(?:clear|drawn)\/)?[\w-]+\.(?:jpg|webp)/g) || [])];
    fixture.media = urls.map((url, i) => ({ id: `goods-${i}`, name: url.split("/").pop()!, alt: "", focalX: 50, focalY: 50, width: 1300, height: 1600, type: "image/jpeg", bytes: 90_000, widths: [1300],
      variants: [{ w: 1300, h: 1600, url, path: `assets/media/goods-${i}/1.jpg`, bytes: 90_000 }], createdAt: "2026-10-08T12:00:00.000Z", updatedAt: "2026-10-08T12:00:00.000Z" })) as any;
  }
}
// `?empty=1`: a brand new shop that has picked its website and added nothing yet.
if (new URLSearchParams(location.search).has("empty")) { fixture.books = []; fixture.media = [] as any; }
if (new URLSearchParams(location.search).has("clean")) fixture.pages = fixture.pages.filter((p: any) => p.status === "published" && !/open.?call/i.test(p.title || ""));
// A brand new shop has no services either: its price list shows the starter's samples until it adds its own (kept in memory).
// Without `empty` the read fails, as it does without a shop, so the samples show unmarked.
{
  const services: any[] = [];
  let settings = cleanBookingSettings(null);
  if (new URLSearchParams(location.search).has("empty")) {
    bookingsData.readSetup = async () => ({ services: [...services], settings, saved: true });
    bookingsData.admin = async (op, body: any) => {
      fixture.calls.push({ method: `bookings.${op}`, args: [JSON.parse(JSON.stringify(body))] });
      if (op === "saveService") { services.push(body.service); return { ok: true, service: body.service }; }
      if (op === "deleteService") services.splice(services.findIndex(s => s.id === body.id), 1);
      if (op === "setLive") { settings = { ...settings, live: body.live }; (window as any).__studioSetFeatures({ bookingsLive: body.live }); }
      return { ok: true };
    };
  } else bookingsData.readSetup = () => Promise.reject(new Error("No shop here"));
}
// `?own=2`: the shop's own first products (up to three), without a category.
{
  const own = Number(new URLSearchParams(location.search).get("own")) || 0;
  if (own) {
    const names = [["Heavy sweatshirt", 85], ["Wool cardigan", 140], ["Striped tee", 48]] as const;
    const rest = new URLSearchParams(location.search).get("goods") ? fixture.books : [];
    fixture.books = names.slice(0, own).map(([title, price], i) => ({ id: `own-${i}`, slug: `own-${i}`, title, retailPrice: price, status: "published", stockLevel: 5, kind: "clothing", categories: [], photos: [{ id: `o${i}`, url: `/samples/clothing/${["sweatshirt","cardigan","striped-tee"][i]}.webp`, alt: title }], createdAt: new Date(Date.UTC(2026, 11, 20 - i)).toISOString() })).concat(rest as any) as any;
  }
}
// `?many=300`: a shop with that many products, each with a real description and photos, to time the designer on a full shop
// (scripts/studio-speed-check.mjs). It repeats the products the shop already has.
{
  const many = Number(new URLSearchParams(location.search).get("many")) || 0, own = fixture.books.filter((b: any) => b.status === "published");
  const words = "Printed on uncoated stock, sewn and bound by hand in a small run. Each copy is numbered and signed by the maker. ".repeat(12);
  for (let i = fixture.books.length; i < many; i++) {
    const from: any = own[i % own.length];
    fixture.books.push({ ...from, id: `many-${i}`, slug: `${from.slug}-${i}`, title: `${from.title} ${i}`, description: from.description || words, longDescription: words });
  }
}
// `?starter=aurel-editorial` (or `aurel-editorial/sand`) shows Studio as a new shop sees it right after picking that
// starter: the whole starter in the draft (Make it yours, opened with `#designer?yours=1`), nothing published yet.
{
  const picked = new URLSearchParams(location.search).get("starter");
  if (picked) {
    const [id, style] = picked.split("/");
    const { applyStarter, starterForShop } = await import("../starterDesign");
    const { starterPhotos } = await import("../starterPhotos");
    const { withStyle } = await import("../starterStyles");
    const { libraryLook } = await import("../../lookGallery");
    const { getSectionMeta } = await import("../../ThemeEditorExtensions");
    const sold = new URLSearchParams(location.search).get("sells");
    // `?starter=mix-your-own/bold`: a website from Mix your own, made with this shop's products (starterMaker/mixYourOwn.ts).
    const { FIRST_ANSWERS, MIX_ID, mixThree } = await import("../starterMaker/mixYourOwn");
    const theme: any = id === MIX_ID ? mixThree({ ...FIRST_ANSWERS, ...(style ? { feel: style as any } : {}) }, { name: "Fern & Kiln", books: fixture.books })[0].theme : libraryLook(id);
    if (theme) fixture.settings.draftDesign = applyStarter({}, starterForShop(withStyle(theme, style), sold), getSectionMeta as any, undefined, starterPhotos(sold));
    // `&starterPages=1`: the starter's pages arrive as drafts, as on a real shop (presetPagesToAdd).
    if (theme && new URLSearchParams(location.search).get("starterPages") === "1") {
      const { presetPagesToAdd } = await import("../presetContent");
      fixture.pages = [...fixture.pages.filter((pg: any) => pg.status === "published"), ...presetPagesToAdd(theme as any, fixture.pages)]
        .map((pg: any, i: number) => ({ id: pg.id || `sp${i}`, ...pg }));
    }
  }
}
// A design kept in this tab (`sessionStorage.fixtureDesign`) opens as the draft, so a website made by hand can be carried on after a reload.
const keptDesign = sessionStorage.getItem("fixtureDesign");
if (keptDesign) fixture.settings.draftDesign = JSON.parse(keptDesign);
// `?blog=1`: a shop with a blog (three posts with cover photos, the first taking comments, and a Journal page that lists them).
if (new URLSearchParams(location.search).has("blog")) {
  const post = (n: number, slug: string, title: string, day: string, photo: string, text: string, tags: string[], author = "") => ({
    id: `post${n}`, kind: "post", slug, title, publishedOn: day, coverImage: `/samples/books/${photo}.webp`, status: "published",
    showInNav: false, showInFooter: false, order: 20 + n, tags, author, body: `<p>${text}</p>`, createdAt: `${day}T12:00:00.000Z`, updatedAt: `${day}T12:00:00.000Z`,
  });
  fixture.pages.push(
    { id: "journal", slug: "journal", title: "Journal", body: "<p>News from the studio, new work and where to find us.</p>", status: "published", showInNav: true, listsPosts: true, order: 9 },
    // Takes comments (comments on posts, 2 December 2026).
    { ...post(1, "spring-titles", "Three new titles this spring", "2026-11-28", "poetry", "Poems, essays and a first novel arrive in March. Here is how each one came together.", ["New books"], "Mara Lin"), commentsOn: true },
    post(2, "open-studio", "Open studio on Saturday", "2026-11-14", "opening", "Come by the studio, see the press running and take home a print.", ["Events"]),
    post(3, "paper-notes", "Notes on paper", "2026-10-30", "paperbacks", "Why we print on uncoated stock, and what it changes about reading.", ["Notes", "New books"]),
    // Dated ahead: scheduled, so only Studio's preview lists it.
    post(4, "winter-fair", "Winter fair table", "2027-01-15", "cards", "Find us at the winter fair.", ["Events"]),
  );
}
// `?lists=1`: the home page ends with a Team section, a Where to find us section and an FAQ whose questions are a
// reusable list ("Shipping questions") that a second FAQ also shows (reusable lists, 2 December 2026).
if (new URLSearchParams(location.search).has("lists")) {
  const questions = [
    { id: "q1", question: "Do you ship outside Canada?", answer: "Yes, to most countries. Shipping is worked out at checkout." },
    { id: "q2", question: "How long does delivery take?", answer: "Three to seven working days in Canada, two weeks elsewhere." },
    { id: "q3", question: "Can I return something?", answer: "Within 30 days, unused and in its wrapping." },
  ];
  const added = [
    { id: "lists-team", type: "TeamSection", settings: { eyebrow: "THE STUDIO", title: "Meet the team", subtitle: "Four people, one small room and a very old press.", columns: 4, align: "left", items: [
      { id: "m1", name: "Mara Lin", role: "Editor", bio: "Reads every manuscript twice and argues for the comma.", imageUrl: "/samples/studio/hand-building.webp" },
      { id: "m2", name: "Theo Grant", role: "Printer", bio: "Runs the press and mixes the inks.", imageUrl: "/samples/studio/wheel-lesson.webp" },
      { id: "m3", name: "Ana Ruiz", role: "Designer", bio: "Covers, type and the odd poster.", imageUrl: "/samples/studio/glazing.webp" },
      { id: "m4", name: "Sam Okafor", role: "Shop and orders", bio: "Packs every parcel by hand.", imageUrl: "/samples/studio/story.webp" },
    ] } },
    { id: "lists-table", type: "TableSection", settings: { title: "Sizes", columns: 4, h1: "Size", h2: "Chest", h3: "Waist", h4: "Length", look: "lines", align: "left", note: "Between two sizes? Take the larger one.", items: [
      { id: "t1", c1: "Small", c2: "88 cm", c3: "72 cm", c4: "66 cm" }, { id: "t2", c1: "Medium", c2: "96 cm", c3: "80 cm", c4: "69 cm" }, { id: "t3", c1: "Large", c2: "104 cm", c3: "88 cm", c4: "72 cm" },
    ] } },
    { id: "lists-stockists", type: "StockistsSection", settings: { eyebrow: "STOCKISTS", title: "Where to find us", align: "left", layout: "grid", items: [
      { id: "s1", name: "Our studio shop", address: "12 Dundas St W", town: "Toronto", note: "Saturdays, 11 to 5" },
      { id: "s2", name: "Type Books", region: "Ontario", address: "883 Queen St W", town: "Toronto", linkUrl: "https://example.com/type" },
      { id: "s3", name: "Bookshelf", region: "Ontario", address: "41 Quebec St", town: "Guelph" },
      { id: "s4", name: "Bookmark", region: "Nova Scotia", address: "5686 Spring Garden Rd", town: "Halifax" },
    ] } },
    { id: "lists-faq", type: "FAQSection", settings: { title: "Shipping questions", showSearch: false, align: "left", sharedListId: "list-shipping", items: questions } },
  ];
  const design = fixture.settings.draftDesign || fixture.settings.design || {};
  const home = design.heroPage || {};
  fixture.settings.draftDesign = { ...design, sharedLists: [{ id: "list-shipping", name: "Shipping questions", kind: "faq", items: questions, updatedAt: "2026-12-02T12:00:00.000Z" }],
    heroPage: { ...home, sections: [...(home.sections || []), ...added] } };
}
// `?apps=1`: an app added in Settings › Apps offers a website block (plan phase 4.5); the platform keeps the list.
if (new URLSearchParams(location.search).has("apps")) {
  fixture.settings.appBlocks = [{ appId: "app_0123456789abcdef", appName: "Kind Words", name: "Reviews", address: "https://apps.example/reviews", height: 360 }];
}
// `?sells=` is also the shop's own answer, so the preview reads it as the storefront does (admin/sells.ts withShopStartFor:
// a shop that sells no books shows no books menu).
const sellsAnswer = new URLSearchParams(location.search).get("sells");
if (sellsAnswer) fixture.settings.sells = sellsAnswer;
installFakeStudioApi(adminApi as any, fixture);
// The activity log is a real database write: without this a publish here waits for an answer that never comes.
auditLog.record = async () => {};
(window as any).__studioFixture = fixture;
// AI writing (3.0 phase 8): browser checks set `__studioFixture.aiAnswer(body) → { status, data }`; without it the
// shop behaves as if no AI key was saved. Every request is recorded like a save.
setAiTransport(async body => {
  fixture.calls.push({ method: "aiWrite", args: [body] } as any);
  const answer = (fixture as any).aiAnswer?.(body);
  return answer || { status: 412, data: { error: "Add an AI key first: Settings › General › AI writing assistant (a free Google AI key, or an OpenRouter key).", needsKey: true } };
});

// Free photos (plan phase 6): browser checks get three sample public-domain photos; `__studioFixture.freePhotos(body)`
// may answer instead. Every request is recorded like a save.
const samplePhoto = (() => {
  const c = document.createElement("canvas"); c.width = 640; c.height = 480;
  const g = c.getContext("2d"); if (g) { g.fillStyle = "#c8a46e"; g.fillRect(0, 0, 640, 480); g.fillStyle = "#5a3b1f"; g.beginPath(); g.arc(320, 240, 140, 0, Math.PI * 2); g.fill(); }
  return c.toDataURL("image/png");
})();
setFreePhotoTransport(async body => {
  fixture.calls.push({ method: "photoSearch", args: [body] } as any);
  const own = (fixture as any).freePhotos?.(body);
  if (own) return own;
  // The photo editor asks for a library picture when the browser won't let it read the stored one directly.
  if (body.op === "library") return { status: 200, data: { type: "image/png", data: samplePhoto.split(",")[1] } };
  if (body.op === "fetch") return { status: 200, data: { name: "bread-on-a-board.png", type: "image/png", data: samplePhoto.split(",")[1] } };
  const photos = ["Bread on a board", "Coffee and beans", "Linen in the sun"].map((title, i) => ({ id: `0000000${i}-0000-4000-8000-000000000000`, title, thumb: samplePhoto, width: 640, height: 480, creator: "", source: "sample", page: "" }));
  return { status: 200, data: { photos, more: false } };
});

// `?helper=1`: Ask the Helper, as a shop with the helper on has it. `__studioFixture.siteAnswer(body)` answers a check's own
// way; without it a few asks are understood ("warmer", "softer", "mugs first", "publish"). Every ask is recorded.
const helperOn = new URLSearchParams(location.search).has("helper");
if (helperOn) shopActionsApi.call = async (body: any) => {
  fixture.calls.push({ method: "shopActions", args: [body] } as any);
  await new Promise(r => setTimeout(r, 300));
  if (body.op === "ask") return { say: "You sold 12 products this week." };
  if (body.op !== "website") return {};
  const own = (fixture as any).siteAnswer?.(body);
  if (own) return { site: own };
  const said = body.words.toLowerCase(), soft = said.includes("soft");
  if (!/warm|soft|first|publish|live/.test(said)) return { site: { about: "other" } };
  const part = [...body.facts.matchAll(/^(s\d+): (?:(?!^s\d+:)[\s\S])*?products shown, in order/gm)][0]?.[1];
  const mugs = [...body.facts.matchAll(/(p\d+) = [^;\n]*mug[^;\n]*/gi)].map((m: any) => m[1]);
  return { site: {
    about: "website", page: "", letters: "", publish: /publish|live/.test(said),
    say: soft ? "Softer now, with the same clay on your buttons." : /warm/.test(said) ? "Here it is. The colours are shared, so your other pages turn warmer too." : /first/.test(said) ? "Here they are, at the front." : "",
    colours: soft ? { name: "A softer cream and clay", page: "#f9f0e4", words: "#3b2c23", accent: "#9a4a32", band: "#eee0cb" } : /warm/.test(said) ? { name: "Warm cream and clay", page: "#f8e9d6", words: "#38261b", accent: "#a4482c", band: "#ecd6b8" } : null,
    edits: part && mugs.length && said.includes("mugs") ? [{ do: "products", part, place: "", value: "", items: mugs, words: [] }] : [],
  } };
};

// `?sells=clothing` shows Studio as a shop that doesn't sell books sees it (the admin's words, shopWords.tsx).
const sells = new URLSearchParams(location.search).get("sells");
const words = wordsFor(sells);
// `?night=1` shows Studio as the admin's night mode does (the same wrapper Dashboard.tsx puts around it).
const night = new URLSearchParams(location.search).has("night");

createRoot(document.getElementById("root")!).render(
  <ShopSellsContext.Provider value={sells}>
  <ShopWordsContext.Provider value={words}>
  <div className={`${night ? "" : "admin-light"} admin-reso`} data-admin-theme={night ? "dark" : "reso"} style={{ background: "transparent" }}>
    <div className="fixed inset-0 z-[200] bg-black">
      <StudioEditor settings={fixture.settings} appearance={night ? "dark" : "light"} initialLocation={parseStudioLocation(location.hash) || undefined} helper={helperOn ? { onOpenDraft: () => {}, onOpenTab: (tab) => { (window as any).__studioOpened = tab; } } : undefined} onOpenAdmin={place => { (window as any).__studioOpened = place; }} findElsewhere={findElsewhere} keptIn={(topics) => keptIn(topics, () => true)} onExit={() => { (window as any).__studioExited = true; }} />
    </div>
  </div>
  </ShopWordsContext.Provider>
  </ShopSellsContext.Provider>,
);
