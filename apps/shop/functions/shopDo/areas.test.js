import { beforeEach, describe, expect, it } from "vitest";
import { createShopActions } from "../shopActions.js";
import { createShopJobs } from "../shopJobs.js";
import { canDo, doRules, opens } from "./index.js";
import { EXPENSES, PAGES, PLACES } from "./settings.js";
import { EXPENSE_CATEGORIES } from "../../src/app/admin/stockroom/taxExpense";
import { COMBINED_MENU, NAV } from "../../src/app/admin/riso/nav";
import { REORDER_TAB, SALES_TAB, STOCKROOM_PAGES, stockroomPage } from "../../src/app/admin/combined";
import { ADMIN_TABS } from "../../src/app/admin/adminRoute";
import { fakeDb, resetClock } from "../inventoryLink.fakes.mjs";

class DeleteTransform {}
const NOW = new Date("2026-12-22T15:00:00Z");
let db, actions, before;
const at = (path) => db.docs[path]?.data;
const all = () => structuredClone(Object.fromEntries(Object.entries(db.docs).map(([path, doc]) => [path, doc.data])));
const order = (orderId, name, email, over = {}) => ({ orderId, paymentStatus: "paid", status: "processing", total: 40, createdAt: `2026-12-${orderId.slice(-2)}T15:00:00.000Z`, items: [{ title: "Candle", quantity: 2 }], customer: { name, email, address: { country: "CA" } }, ...over });
beforeEach(() => {
  resetClock();
  db = fakeDb({
    "orders/o1": order("LM-1010", "Ada Lovelace", "ada@example.com"),
    "orders/o2": order("LM-1012", "Bo Diaz", "bo@example.com", { fulfillmentStatus: "shipped" }),
    "orders/o3": order("LM-1014", "Ada Byron", "byron@example.com", { paymentStatus: "refunded" }),
    "order-operations/o1": { activity: [{ id: "x", type: "note", message: "Fragile" }], packed: "k" },
    "adminPrefs/customerGroups": { data: JSON.stringify([{ id: "g1", name: "Fans", seg: "vip", q: "", consent: "all", tag: "", country: "", sort: "spent" }]) },
    "platform/features": { bookings: true },
    "bookingServices/cut": { id: "cut", name: "Haircut", minutes: 45, payment: "atShop", priceMinor: 6000, active: true, order: 1 },
    "bookingServices/wash": { id: "wash", name: "Wash", minutes: 20, payment: "deposit", priceMinor: 3000, depositMinor: 1000, active: true, order: 2 },
    "bookingSettings/main": { hours: [[], ...Array(5).fill([{ start: "09:00", end: "17:00" }]), []], daysOff: ["2026-12-25"], awayReply: false, awayWords: "" },
    "bookings/b1": { start: "2027-01-02T16:00:00.000Z", status: "confirmed", customer: { name: "Ada" } },
    "books/a": { title: "Winter print", slug: "winter-print", status: "published" },
    "books/d": { title: "Draft print", slug: "draft-print", status: "draft" },
    "discounts/spring": { code: "SPRING", type: "percentage", value: 10, isActive: true, expiryDate: null },
    "themes/workspace": { rev: 4, tabId: "studio", draft: { backgroundColor: "#ffffff", textColor: "#111111", heroPage: { sections: [
      { id: "hero", type: "HeroSection", label: "Hero", visible: true, settings: { heading: "Welcome", ctaText: "Shop" } },
      { id: "story", type: "RichTextSection", label: "Story", visible: true, settings: { title: "Our story", body: "<p>Old words</p>" } },
      { id: "mail", type: "NewsletterSection", label: "Newsletter", visible: false, settings: {} },
    ] } } },
    "settings/website": { info: { name: "Press", email: "hi@example.com" }, policies: { returns: "14 days." }, theme: { name: "live" } },
  });
  before = all();
  actions = createShopActions({ db, deleted: () => new DeleteTransform(), now: () => NOW });
});
const yes = async (request) => { const plan = await actions.propose(request); const done = await actions.apply(plan.id); return { plan, done, undo: () => actions.undo(plan.id) }; };
const no = (request, words) => expect(actions.propose(request)).rejects.toThrow(words);

describe("orders", () => {
  it("keeps a private note beside the ones there, once, and takes back only its own", async () => {
    const { undo } = await yes({ action: "order.note", order: "1010", note: "Leave at the back door" });
    expect(at("order-operations/o1")).toMatchObject({ packed: "k", activity: [{ id: "x" }, { type: "note", message: "Leave at the back door" }] });
    await no({ action: "order.note", order: "#LM-1010", note: "Leave at the back door" }, "already");
    expect((await undo()).skipped).toEqual([]);
    expect(at("order-operations/o1").activity).toEqual([{ id: "x", type: "note", message: "Fragile" }]);
  });
  it("fills in a refund and a parcel, and leaves both for the owner", async () => {
    const refund = await actions.open({ action: "order.refund", order: "LM-1010", amount: "$12.50", reason: "Arrived torn" });
    expect(refund).toMatchObject({ tab: "orders/o1", prefill: { "order-o1": { refund: { amount: "12.5", reason: "Other", other: "Arrived torn" } } } });
    const send = await actions.open({ action: "order.send", order: "1010", carrier: "canada post", tracking: "123" });
    expect(send.prefill).toEqual({ "order-o1": { send: { tracking: "123", carrier: "Canada Post" } } });
    expect(JSON.stringify([refund, send])).not.toMatch(/Ada|example\.com/);
    expect(all()).toEqual(before);
    await expect(actions.open({ action: "order.refund", order: "1010", amount: 41 })).rejects.toThrow("too much");
    await expect(actions.open({ action: "order.refund", order: "1014" })).rejects.toThrow("already refunded");
    await expect(actions.open({ action: "order.send", order: "1012" })).rejects.toThrow("already sent");
    await expect(actions.open({ action: "order.refund", order: "9999" })).rejects.toThrow("no order 9999");
  });
});

describe("customers", () => {
  it("saves a group beside the ones there, in the page's own shape", async () => {
    const { plan, undo } = await yes({ action: "customer.group", name: "Twice this year", who: "bought twice", newsletter: "subscribed" });
    expect(plan.changes[0].show.to).toBe("Bought at least twice, On your newsletter");
    const groups = JSON.parse(at("adminPrefs/customerGroups").data);
    expect(groups.map((g) => g.name)).toEqual(["Fans", "Twice this year"]);
    expect(groups[1]).toMatchObject({ seg: "returning", consent: "subscribed", q: "", tag: "", country: "", sort: "spent" });
    await undo();
    expect(JSON.parse(at("adminPrefs/customerGroups").data).map((g) => g.name)).toEqual(["Fans"]);
    await no({ action: "customer.group", name: "All" }, "who belongs");
    // Orders hold a country as its code or its name; the page matches it exactly.
    expect((await yes({ action: "customer.group", name: "Near", country: "canada" })).plan.changes[0].to.country).toBe("CA");
    await no({ action: "customer.group", name: "Far", country: "Japan" }, "None of your customers");
  });
  it("keeps a note on the one person meant, marks it private, and never hands it to the owner's outside AI", async () => {
    const { plan, undo } = await yes({ action: "customer.note", customer: "Bo Diaz", note: "Likes a call first" });
    expect(plan.changes.every((c) => c.private)).toBe(true);
    const path = Object.keys(db.docs).find((p) => p.startsWith("customerNotes/"));
    expect(at(path)).toMatchObject({ email: "bo@example.com", note: "Likes a call first" });
    await undo();
    expect(at(path)?.note).toBeUndefined();
    await no({ action: "customer.note", customer: "Ada", note: "x" }, "More than one customer");
    expect(canDo({ bookings: true }).map((a) => a.action)).not.toContain("customer.note");
    expect(doRules({})).toContain("customer.note");
  });
});

describe("bookings", () => {
  it("adds and changes services, and hides an added one on Undo", async () => {
    const { undo } = await yes({ action: "booking.service_add", name: "Colour", minutes: "90", price: "120", pay: "now" });
    const path = Object.keys(db.docs).find((p) => at(p).name === "Colour");
    expect(at(path)).toMatchObject({ minutes: 90, priceMinor: 12000, payment: "full", active: true, order: 3 });
    await undo();
    expect(at(path).active).toBe(false);
    await yes({ action: "booking.service_change", service: "cut", price: "65", minutes: "50" });
    expect(at("bookingServices/cut")).toMatchObject({ priceMinor: 6500, minutes: 50, name: "Haircut" });
    await no({ action: "booking.service_change", service: "wash", price: "5" }, /deposit/i);
  });
  it("changes only the days named, and Undo puts the week back", async () => {
    const { plan, undo } = await yes({ action: "booking.hours", days: "Saturday, Mondays", hours: "10am to 2pm, 3pm-6:30pm" });
    expect(plan.changes.map((c) => [c.label, c.show.from])).toEqual([["Monday", "09:00 to 17:00"], ["Saturday", "Closed"]]);
    expect(at("bookingSettings/main").hours[6]).toEqual([{ start: "10:00", end: "14:00" }, { start: "15:00", end: "18:30" }]);
    expect(at("bookingSettings/main").hours).toHaveLength(7);
    await undo();
    expect(at("bookingSettings/main").hours).toEqual(before["bookingSettings/main"].hours);
    await no({ action: "booking.hours", days: "Monday", hours: "17:00 to 9:00" }, "Give hours");
  });
  it("closes days, says who is booked by number only, and leaves the bookings", async () => {
    const { plan } = await yes({ action: "booking.days_off", from: "2027-01-02" });
    expect(plan.changes[0].show.to).toContain("1 booking already made then stays");
    expect(at("bookingSettings/main").daysOff).toEqual(["2026-12-25", "2027-01-02"]);
    expect(at("bookings/b1").status).toBe("confirmed");
    await no({ action: "booking.days_off", from: "2026-12-25" }, "closed on those days already");
    await yes({ action: "booking.away_reply", on: "yes", words: "Back on January 5." });
    expect(at("bookingSettings/main")).toMatchObject({ awayReply: true, awayWords: "Back on January 5." });
  });
});

describe("marketing", () => {
  it("starts an automatic offer the Discounts page can read, and Undo stops it", async () => {
    const { undo } = await yes({ action: "offer.create", title: "Winter offer", type: "percentage", value: "15", spend: "50", products: "a", to: "2026-12-31" });
    const path = Object.keys(db.docs).find((p) => at(p).title === "Winter offer" && p.startsWith("discounts/"));
    expect(at(path)).toMatchObject({ method: "automatic", type: "percentage", value: 15, minOrderAmount: 50, appliesTo: "products", selectedProducts: ["a"], isActive: true, usageCount: 0, expiryDate: "2026-12-31" });
    await no({ action: "offer.create", title: "winter offer", type: "free shipping" }, "already");
    await undo();
    expect(at(path).isActive).toBe(false);
  });
  it("stops a code by name, and opens a post without posting it", async () => {
    await yes({ action: "discount.change", discount: "spring", working: "no" });
    expect(at("discounts/spring")).toMatchObject({ isActive: false, code: "SPRING", value: 10 });
    expect((await actions.open({ action: "social.draft", product: "a", words: "New print" })).prefill).toEqual({ social: { bookId: "a", caption: "New print" } });
    await expect(actions.open({ action: "social.draft", product: "d", words: "x" })).rejects.toThrow("isn't in your shop yet");
  });
});

describe("the website", () => {
  const sections = () => at("themes/workspace").draft.heroPage.sections;
  it("changes only the private draft, moves its revision on, and Undo puts it back", async () => {
    const { undo } = await yes({ action: "site.words", section: "story", which: "words", to: "New words" });
    expect(sections()[1].settings.body).toContain("New words");
    expect(sections()[1].settings.body).toMatch(/^<p>/);
    expect(at("themes/workspace")).toMatchObject({ rev: 5, tabId: "helper" });
    expect(at("settings/website")).toEqual(before["settings/website"]);
    await undo();
    expect(sections()).toEqual(before["themes/workspace"].draft.heroPage.sections);
    expect(at("themes/workspace").rev).toBe(6);
  });
  it("puts chosen products near the top, shows and moves parts", async () => {
    const { plan } = await yes({ action: "site.products", title: "Winter prints", products: "a" });
    expect(sections().map((s) => s.id.startsWith("h") && s.type === "ProductShowcaseGridSection" ? "row" : s.id)).toEqual(["hero", "row", "story", "mail"]);
    expect(sections()[1].settings).toMatchObject({ productSource: "manual", manualSlugs: "winter-print" });
    expect(plan.changes[0].show.to).toContain("After Welcome");
    await yes({ action: "site.show", section: "mail", shown: "yes" });
    await yes({ action: "site.move", section: "mail", where: "first" });
    expect(sections()[0]).toMatchObject({ id: "mail", visible: true });
    await no({ action: "site.products", title: "Soon", products: "d" }, "isn't in your shop yet");
  });
  it("won't make words unreadable, sets the bar at the top, and drafts a page", async () => {
    await no({ action: "site.colours", background: "#222222" }, "hard to read");
    await yes({ action: "site.colours", background: "#1f3d2b", text: "#fff" });
    expect(at("themes/workspace").draft).toMatchObject({ backgroundColor: "#1F3D2B", textColor: "#FFFFFF" });
    await yes({ action: "site.announcement", words: "Away until January 5", to: "2027-01-05" });
    expect(at("themes/workspace").draft).toMatchObject({ showAnnouncement: true, announcements: [{ text: "Away until January 5", until: "2027-01-05" }] });
    const { undo } = await yes({ action: "page.draft", title: "Care guide", body: "## Washing\n\nCold water." });
    const path = Object.keys(db.docs).find((p) => p.startsWith("pages/"));
    expect(at(path)).toMatchObject({ slug: "care-guide", status: "draft" });
    await undo();
    expect(at(path)).toBeUndefined();
  });
});

describe("settings and the stockroom", () => {
  it("changes details and adds to a policy, and nothing beside them", async () => {
    await yes({ action: "shop.details", city: "Hamilton" });
    const { undo } = await yes({ action: "shop.policy", which: "returns", words: "Send it back unopened." });
    expect(at("settings/website")).toMatchObject({ info: { name: "Press" }, location: { city: "Hamilton" }, policies: { returns: "14 days.\n\nSend it back unopened." }, theme: { name: "live" } });
    await undo();
    expect(at("settings/website").policies.returns).toBe("14 days.");
  });
  it("only opens the page for payments, tax and an expense", async () => {
    expect(await actions.open({ action: "settings.open", page: "payments" })).toMatchObject({ tab: "settings/payments" });
    expect((await actions.open({ action: "expense.log", what: "Tape", amount: "$8", category: "packaging materials" })).prefill.expense).toEqual({ desc: "Tape", cat: "Packaging Materials", date: "2026-12-22", amount: "8" });
    await expect(actions.open({ action: "settings.open", page: "__proto__" })).rejects.toThrow("can't open");
    expect(EXPENSES).toEqual([...EXPENSE_CATEGORIES]);
  });
  it("opens settings pages the admin has", () => {
    const pages = NAV.find((n) => n.id === "settings").children.map((c) => c.id);
    for (const page of /page \(([^)]+)\)/.exec(opens["settings.open"].ai)[1].split(", ")) expect(pages).toContain(page);
  });
});

describe("the latest order", () => {
  it("is found without its number, and practice orders don't count", async () => {
    await db.collection("orders").doc("new").set({ ...at("orders/o1"), orderId: "LM-1015", createdAt: "2026-12-22T09:00:00.000Z" });
    await db.collection("orders").doc("try").set({ ...at("orders/o1"), orderId: "LM-1016", createdAt: "2026-12-22T10:00:00.000Z", isTest: true });
    expect((await actions.propose({ action: "order.note", order: "latest", note: "Wrap it" })).summary).toContain("LM-1015");
    expect(await actions.open({ action: "order.refund", order: "my last order" })).toMatchObject({ tab: "orders/new" });
  });
});

describe("every page of the admin", () => {
  // Opened another way, or not a place to go: the helper itself, Settings' own list, and Studio (studio/…, or Online store).
  const NOT_PLACES = ["helper", "settings", "settings/designer"];
  // Join Customers when they are opened (adminRoute.ts), or live inside another page (combined.ts MOVED).
  const inside = (id) => id === "customers" || stockroomPage(id).id !== id;
  const known = [...Object.keys(PLACES), ...Object.keys(PAGES).map((id) => `settings/${id}`)];
  it("is known to the helper: a new page needs a line in shopDo/settings.js PLACES", () => {
    const admin = [
      ...NAV.flatMap((n) => [n.id, ...(n.children || []).map((c) => `settings/${c.id}`)]), ...ADMIN_TABS, REORDER_TAB, SALES_TAB,
      ...STOCKROOM_PAGES.filter((p) => !inside(p.id)).map((p) => `stockroom/${p.id}`), ...COMBINED_MENU.flatMap((m) => m.pages),
    ];
    expect([...new Set(admin)].filter((id) => !known.includes(id) && !NOT_PLACES.includes(id))).toEqual([]);
    expect(known.filter((id) => !admin.includes(id))).toEqual([]);
  });
  it("opens by its address, and nothing else does", async () => {
    expect(await actions.open({ action: "page.open", place: "stockroom/consignment" })).toMatchObject({ tab: "stockroom/consignment", button: "Open Stockists" });
    await expect(actions.open({ action: "page.open", place: "constructor" })).rejects.toThrow("can't open");
  });
});

describe("a whole project", () => {
  it("plans later steps on top of earlier ones in the same document, and undoes them all", async () => {
    let clock = NOW;
    const jobs = createShopJobs({ db, actions: createShopActions({ db, deleted: () => new DeleteTransform(), now: () => clock }), now: () => clock });
    const plan = await jobs.propose({ title: "Valentine's Day", steps: [
      { on: "", request: { action: "site.products", title: "For them", products: "a" } },
      { on: "", request: { action: "site.announcement", words: "Order by February 10" } },
      { on: "2027-02-01", request: { action: "offer.create", title: "Valentine", type: "percentage", value: 10 } },
      { on: "2027-02-01", request: { action: "order.note", order: "1010", note: "Send early" } },
    ] });
    await jobs.apply(plan.id);
    clock = new Date("2027-02-01T15:00:00Z");
    await jobs.run();
    expect((await jobs.list())[0].steps.map((s) => [s.status, s.note])).toEqual(Array(4).fill(["done", ""]));
    expect((await jobs.undo(plan.id)).status).toBe("undone");
    expect(at("themes/workspace").draft).toEqual(before["themes/workspace"].draft);
  });
});

describe("the owner's yes on a card their own page carries out", () => {
  const refund = { action: "order.refund", order: "1010", amount: 5 };
  it("writes it down before it is done, once, and how it went after", async () => {
    const { finish } = await actions.open(refund);
    expect(finish).toMatchObject({ run: "refund", args: { orderId: "o1", amount: 5 }, kinds: ["refund"], request: refund });
    const yes = { id: finish.id, request: finish.request, args: finish.args, asked: "Give back $5" };
    await actions.finishStart(yes, "owner@example.com");
    expect(at(`helperChanges/${finish.id}`)).toMatchObject({ status: "started", finish: true, asked: "Give back $5", appliedBy: "owner@example.com" });
    await expect(actions.finishStart(yes, "owner@example.com")).rejects.toThrow("already said yes");
    await actions.finishEnd({ id: finish.id, status: "done" }, "owner@example.com");
    await expect(actions.finishEnd({ id: finish.id, status: "failed" })).rejects.toThrow("already answered");
    await expect(actions.undo(finish.id)).rejects.toThrow("can't be undone from here");
    // The order itself is never touched from here.
    expect(at("orders/o1").paymentStatus).toBe("paid");
    expect((await actions.list())[0]).toMatchObject({ summary: "Refund on order LM-1010", make: { rows: expect.any(Array) } });
  });
  it("refuses when what was shown isn't what would happen, and when this person may not say yes", async () => {
    const { finish } = await actions.open(refund);
    await expect(actions.finishStart({ ...finish, args: { ...finish.args, amount: 40 } })).rejects.toThrow("has changed");
    await expect(actions.finishStart({ id: "x1", request: { action: "page.open", place: "orders" }, args: {} })).rejects.toThrow("its own page");
    await expect(actions.finishStart(finish, "sam@example.com", (kinds) => { throw new Error(`no ${kinds}`); })).rejects.toThrow("no refund");
    expect(Object.keys(db.docs).some((p) => p.startsWith("helperChanges/"))).toBe(false);
  });
  it("is never a step of a job, a routine or the owner's own AI: each is asked for on its own", async () => {
    for (const [name, open] of Object.entries(opens)) {
      expect(canDo({ bookings: true }).some((a) => a.action === name)).toBe(false);
      await expect(actions.propose({ action: name })).rejects.toThrow("finish that one yourself");
      expect(open.kind === undefined || ["refund", "send", "publish", "remove", "handle", "review", "gift", "customer", "setting"].includes(open.kind)).toBe(true);
    }
  });
});

describe("the rest of products, customers and marketing (step 4)", () => {
  const gift = { code: "ABCD-EFGH-JKLM-7Q2X", last4: "7Q2X", balanceMinor: 4000, enabled: true, recipientEmail: "ada@example.com", recipientName: "Ada Lovelace" };
  const shut = (request, words) => expect(actions.open(request)).rejects.toThrow(words);
  beforeEach(() => {
    Object.assign(db.docs, fakeDb({
      "books/a": { title: "Winter print", slug: "winter-print", status: "published", retailPrice: 30, stockLevel: 9, photos: [{ url: "https://x.example/1.png" }, { url: "https://x.example/2.png" }], options: [{ name: "Size", values: ["Small", "Large"] }], variants: [{ id: "s", name: "Small", options: { Size: "Small" }, price: 30, stockLevel: 4 }, { id: "l", name: "Large", options: { Size: "Large" }, price: 40, stockLevel: 5 }] },
      "books/mug": { title: "Mug", slug: "mug", status: "published", retailPrice: 16 },
      "books/mug/private/admin": { supplier: "Sam's" },
      "giftCards/1": gift, "socialPosts/1": { bookId: "mug", bookTitle: "Mug", caption: "Hi", status: "scheduled", sendAt: "2026-12-27T15:00:00.000Z" },
      "newsletterIssues/1": { subject: "Boxing Day", status: "scheduled" },
    }).docs);
  });
  it("changes a detail, keeps what's private beside it, and puts both back", async () => {
    const weight = await yes({ action: "product.detail", products: "mug", detail: "weight", value: "350 g" });
    expect(at("books/mug").weight).toBe("350 g");
    const cost = await yes({ action: "product.detail", products: "mug", detail: "cost", value: "$7" });
    expect(at("books/mug/private/admin")).toMatchObject({ supplier: "Sam's", costPrice: 7 });
    expect(at("books/mug/private/admin").stockLevel).toBeUndefined();
    expect(at("books/mug").costPrice).toBeUndefined();
    await weight.undo(); await cost.undo();
    expect(at("books/mug/private/admin").costPrice instanceof DeleteTransform || at("books/mug/private/admin").costPrice === undefined).toBe(true);
    await no({ action: "product.detail", products: "mug", detail: "weight", value: "350" }, "unit");
    await no({ action: "product.detail", products: "a, mug", detail: "barcode", value: "123" }, "one at a time");
    await no({ action: "product.detail", products: "a", detail: "cost", value: "3" }, "several sizes");
    await no({ action: "product.detail", products: "mug", detail: "constructor", value: "x" }, "own page");
  });
  it("stops selling a size with its stock, moves a photo, and undoes both", async () => {
    const gone = await yes({ action: "product.remove_choices", product: "a", values: "large" });
    expect(at("books/a").variants.map((v) => v.id)).toEqual(["s"]);
    expect(at("books/a").options[0].values).toEqual(["Small"]);
    expect(at("books/a").stockLevel).toBe(4);
    await gone.undo();
    expect(at("books/a").variants.map((v) => v.id).sort()).toEqual(["l", "s"]);
    expect(at("books/a").stockLevel).toBe(9);
    await no({ action: "product.remove_choices", product: "a", values: "small, large" }, "everything");
    await yes({ action: "product.photo", product: "a", photo: 2, do: "main" });
    expect(at("books/a").photos[0].url).toContain("2.png");
  });
  it("finds a gift card by its last four or whose it is, and never says whose", async () => {
    const more = await actions.open({ action: "giftcard.balance", customer: "ada@example.com", add: 10 });
    expect(more.finish.args).toEqual({ id: "1", deltaMinor: 1000, was: 4000, reason: "Changed by the owner" });
    const made = await actions.open({ action: "giftcard.make", amount: 15, order: "1010" });
    expect(made.finish.args).toMatchObject({ amountMinor: 1500, email: "ada@example.com" });
    const off = await actions.open({ action: "giftcard.switch", card: "7q2x", working: "no" });
    const { title, rows } = made;
    expect(JSON.stringify([more.title, more.rows, title, rows, off.title, off.rows])).not.toMatch(/Ada|example\.com|ABCD/);
    await shut({ action: "giftcard.balance", card: "7Q2X", take: 41 }, "isn't that much");
    await shut({ action: "giftcard.balance", card: "0000", add: 1 }, "can't find");
    await shut({ action: "giftcard.make", amount: 20000 }, "$1 to $10,000");
    await shut({ action: "giftcard.until", card: "7Q2X", expires: "2026-01-01" }, "today or later");
  });
  it("keeps who it is about off every card the AI may read back", async () => {
    for (const action of ["customer.subscribe", "customer.data", "customer.forget"]) {
      const { title, rows, finish } = await actions.open({ action, customer: "ada@example.com" });
      expect(JSON.stringify([title, rows])).not.toMatch(/Ada|example\.com/);
      expect(finish.args.email).toBe("ada@example.com");
    }
    await shut({ action: "customer.subscribe", email: "not an address" }, "doesn't look right");
    expect(canDo({}).some((a) => a.action === "customer.tags")).toBe(false);
  });
  it("tags a customer beside the tags there, and takes a group away and back", async () => {
    await yes({ action: "customer.tags", order: "1010", add: "Wholesale, vip" });
    const file = Object.keys(db.docs).find((p) => p.startsWith("customerNotes/"));
    expect(at(file)).toMatchObject({ email: "ada@example.com", tags: ["wholesale", "vip"] });
    await yes({ action: "customer.tags", order: "1010", remove: "vip" });
    expect(at(file).tags).toEqual(["wholesale"]);
    const { undo } = await yes({ action: "customer.group_remove", group: "fans" });
    expect(JSON.parse(at("adminPrefs/customerGroups").data)).toEqual([]);
    await undo();
    expect(JSON.parse(at("adminPrefs/customerGroups").data)[0].name).toBe("Fans");
  });
  it("makes a code with every rule the Discounts page has, and a buy some get some", async () => {
    await yes({ action: "offer.create", code: "big20", type: "percentage", value: 20, spend: 100, once: "yes", uses: 50 });
    const made = () => Object.entries(db.docs).filter(([p]) => p.startsWith("discounts/") && p !== "discounts/spring").map(([, d]) => d.data);
    expect(made()[0]).toMatchObject({ code: "BIG20", method: "code", value: 20, minOrderAmount: 100, onePerCustomer: true, usageLimit: 50, isActive: true });
    await no({ action: "offer.create", code: "SPRING", type: "percentage", value: 5 }, "already have a code");
    await yes({ action: "offer.create", title: "Three for two", type: "buy_get", buy: 2, get: 1 });
    expect(made().find((d) => d.type === "bogo")).toMatchObject({ method: "automatic", buyQuantity: 2, getQuantity: 1, getDiscountValue: 100 });
    await no({ action: "offer.create", title: "Odd", type: "buy_get", buy: 0 }, "how many they buy");
  });
  it("switches the marketing pages' own choices and puts them back", async () => {
    const friend = await yes({ action: "friend.program", on: "yes", friend: "15 percent", reward: "$3" });
    expect(at("settings/website").referrals).toEqual({ on: true, friendReward: "percent15", referrerCreditCents: 300 });
    expect(at("settings/website").theme).toEqual({ name: "live" });
    await friend.undo();
    await yes({ action: "bringback.set", email: "missed", on: "yes", after: 180 });
    expect(at("settings/notifications").missed_you).toEqual({ enabled: true, afterDays: 180 });
    await no({ action: "bringback.set", email: "missed", after: 45 }, "It can wait");
    await yes({ action: "marketing.switch", what: "ai_tools", on: "no" });
    expect(at("settings/website").aiCrawlers).toBe(false);
  });
  it("plans a post and a newsletter for the shop's own time, never one that has passed", async () => {
    const post = await actions.open({ action: "social.draft", product: "mug", words: "Mugs", where: "instagram", day: "2026-12-26", time: "10:00" });
    expect(post.finish.args).toMatchObject({ where: ["instagram"], sendAt: "2026-12-26T15:00:00.000Z" });
    await shut({ action: "social.draft", product: "mug", words: "Mugs", day: "2026-12-22", time: "08:00" }, "still ahead");
    expect((await actions.open({ action: "social.stop" })).finish).toMatchObject({ run: "stopPost", args: { id: "1" } });
    expect((await actions.open({ action: "newsletter.stop", subject: "boxing" })).finish).toMatchObject({ run: "stopNewsletter", args: { id: "1", waiting: true } });
    await shut({ action: "newsletter.resume" }, "No newsletter is paused");
    expect((await actions.open({ action: "address.forward", from: "https://old.example/story", to: "about" })).finish.args).toEqual({ from: "/story", to: "/about" });
  });
});
