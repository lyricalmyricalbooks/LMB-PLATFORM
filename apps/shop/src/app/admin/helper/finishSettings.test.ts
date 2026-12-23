import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { world } = vi.hoisted(() => ({ world: { settings: {} as any, emails: {} as any, profiles: [] as any[], books: [] as any[], blockers: [] as any[], shippo: {} as any, sent: [] as any[], opened: 0 } }));
const copy = (v: any) => JSON.parse(JSON.stringify(v));
vi.mock("../api", () => ({
  adminApi: {
    getSettings: async () => copy(world.settings), updateSettings: async (s: any) => { Object.assign(world.settings, copy(s)); },
    setUnderConstruction: async (on: boolean) => { world.settings.design = { ...world.settings.design, showUnderConstruction: on }; },
    getNotificationSettings: async () => copy(world.emails), saveNotificationSettings: async (d: any) => { world.emails = copy(d); },
    getFirstWeek: async () => ({ sells: "homeware" }), getAllBooks: async () => world.books,
    getShippingProfiles: async () => copy(world.profiles), updateShippingProfile: async (id: string, p: any) => { world.profiles = world.profiles.map((x) => (x.id === id ? { ...x, ...copy(p), id } : x)); },
    createShippingProfile: async (p: any) => { world.profiles.push({ ...copy(p), id: "new" }); return { id: "new" }; }, deleteShippingProfile: async (id: string) => { world.profiles = world.profiles.filter((p) => p.id !== id); },
    assignProductsToShippingProfile: async (to: string, ids: string[]) => { for (const b of world.books) if (ids.includes(b.id)) b.shippingProfileId = to; },
    updateLocalFulfillment: async (l: any) => { world.settings.localFulfillment = copy(l); }, updateReturnSettings: async (r: any) => { world.settings.returns = copy(r); },
    getShippoConfig: async () => world.shippo, setShippoDynamicRates: async (on: boolean, c: string[], extra: any) => Object.assign(world.shippo, { dynamicRatesEnabled: on, dynamicRateCountries: c, liveRateExtra: extra }),
  },
}));
vi.mock("../launchCheck", () => ({ blockersBeforeOpening: async () => world.blockers, blockedMessage: (b: any[]) => `Still to do: ${b.map((x) => x.label).join(", ")}` }));
vi.mock("../overview/firstStep", () => ({ announceShopOpened: () => { world.opened++; } }));
vi.mock("../emailSenderApi", () => ({ emailSenderData: { call: async (b: any) => { world.sent.push(b); } } }));
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: { email: "owner@example.com" } }, db: {}, app: {} }));
vi.mock("../stockroom/stockroomData", () => ({ stockroomApi: {} }));
vi.mock("../stockroom/stockroomWrite", () => ({ stockroomWriteApi: {}, describeResult: () => ({ text: "" }) }));

import { DELIVERY } from "./finishDelivery";
import { EMAILS, withCodes } from "./finishEmails";
import { SETTINGS } from "./finishSettings";
import { EMAIL_MOMENTS } from "../emailMoments";
import { TEMPLATE_IDS } from "../customerEmail";

const load = createRequire(import.meta.url), at = "../../../../functions/shopDo/";
const opens: Record<string, any> = Object.assign({}, ...["delivery", "taxes", "emails", "settings"].map((f) => load(`${at}${f}.js`).opens));
const FIN: Record<string, any> = { ...DELIVERY, ...SETTINGS, ...EMAILS };
let turn = 0;
const products = async (ids: any) => String(ids).split(",").map((id) => ({ id: id.trim(), book: { title: id.trim() } }));
async function ask(action: string, request: Record<string, unknown> = {}) {
  const open = await opens[action].plan({ products }, { action, ...request }), { run, args } = open.finish, id = `s${++turn}`, does = FIN[run];
  const saw: any = await does.check(args), rows: [string, string][] = saw.rows || [], row = (name: string) => rows.find(([n]) => n === name)?.[1];
  expect(new Set(rows.map(([n]) => n)).size).toBe(rows.length);
  expect([open.title, ...rows.flat(), saw.yes, saw.stop].join(" ")).not.toMatch(/undefined|NaN|\[object|null|\{\{/);
  return { open, saw, row, run, yes: () => does.run(args, id), undo: () => does.undo(args, id) };
}
const all = () => copy({ s: world.settings, e: world.emails, p: world.profiles.map((p) => ({ ...p })), b: world.books, c: world.shippo });
/** Does it, puts it back, and nothing else has moved. */
async function there(action: string, request: Record<string, unknown> = {}) {
  await ask("tax.show");
  const c = await ask(action, request);
  expect(c.saw.stop).toBeUndefined(); expect(c.row("You can")).toBe("Undo it");
  const before = all();
  await c.yes(); const after = all();
  expect(after).not.toEqual(before);
  expect((await ask(action, request)).saw.stop).toBeTruthy();
  await c.undo();
  return { c, before, after, back: all() };
}
const rate = (id: string, name: string, base: number, over = {}) => ({ id, name, type: "flat", base, additional: 2, deliveryDays: "3-5", ...over });
beforeEach(() => {
  Object.assign(world, {
    settings: { info: { name: "Lane" }, location: { city: "Toronto", state: "Ontario" }, design: { showUnderConstruction: true, colour: "x" }, maintenance: { enabled: false, message: "Back soon." }, communications: { orderReceipts: true }, taxes: { collect: false } },
    emails: { brand: { brandColor: "#111111" } }, blockers: [], sent: [], opened: 0, shippo: { configured: true, dynamicRateCountries: [] }, books: [{ id: "mug" }, { id: "poster" }],
    profiles: [{ id: "general-profile", name: "General", zones: [{ id: "ca", name: "Canada", countries: ["CA"], rates: [rate("r1", "Standard", 8)] }, { id: "us", name: "United States", countries: ["US"], rates: [rate("r2", "Standard", 14), rate("r3", "Express", 30)] }] }],
  });
});

describe("opening and pausing the shop", () => {
  it("won't open a shop that can't sell yet, and says what's missing", async () => {
    world.blockers = [{ label: "A way to be paid" }];
    expect((await ask("shop.doors", { to: "open" })).saw.stop).toContain("A way to be paid");
  });
  it("opens, pauses with the owner's words, and closes again", async () => {
    const { after, back } = await there("shop.doors", { to: "open" });
    expect(after.s.design).toEqual({ showUnderConstruction: false, colour: "x" }); expect(world.opened).toBe(1); expect(back.s.design.showUnderConstruction).toBe(true);
    world.settings.design.showUnderConstruction = false;
    const paused = await there("shop.doors", { to: "paused", message: "Moving house, back Monday" });
    expect(paused.c.row("Shoppers read")).toBe("Moving house, back Monday"); expect(paused.after.s.maintenance).toEqual({ enabled: true, message: "Moving house, back Monday" }); expect(paused.back).toEqual(paused.before);
  });
});

describe("sales tax", () => {
  it("turns on with the page's own rates, and back off", async () => {
    const { c, after, back } = await there("tax.setup", { registered: "yes", add_provinces: "British Columbia", files: "every quarter" });
    expect(c.row("Registered for")).toContain("GST/HST and PST in British Columbia"); expect(c.row("Your checkout charges")).toMatch(/^15% in .*13% in Ontario.*12% in British Columbia/);
    expect(after.s.taxes).toMatchObject({ collect: true, setup: { registered: true, provinces: ["BC"], frequency: "quarterly" } });
    expect(after.s.taxes.rates.find((r: any) => r.region === "Ontario" && !r.kinds).rate).toBe("13"); expect(back.s.taxes).toEqual({ collect: false });
  });
  it("keeps the owner's own rates, and says so", async () => {
    world.settings.taxes = { collect: true, gstRegistered: true, rates: [{ country: "Canada", region: "Ontario", rate: "10" }] };
    const c = await ask("tax.setup", { add_provinces: "QC" });
    expect(c.row("Rates you set yourself")).toBe("They stay: 10% Ontario");
    await c.yes();
    expect(world.settings.taxes.rates.filter((r: any) => r.region === "Ontario" && !r.kinds)).toEqual([{ country: "Canada", region: "Ontario", rate: "10" }]);
  });
  it("adds, changes and deletes one rate, and names what follows", async () => {
    await (await ask("tax.setup", { registered: "yes" })).yes();
    const { after, before, back } = await there("tax.rate", { place: "Ontario", percent: "5%", products: "groceries", reason: "Snacks" });
    expect(after.s.taxes.rates.find((r: any) => r.region === "Ontario" && r.kinds?.[0] === "group:grocery")).toMatchObject({ rate: "5", reason: "Snacks" }); expect(back).toEqual(before);
    expect((await ask("tax.rate_remove", { place: "Ontario", products: "books" })).row("Then they pay")).toBe("13%");
    expect((await ask("tax.rate_remove", { place: "Ontario" })).row("Then they pay")).toBe("No sales tax");
    expect((await ask("tax.rate_remove", { place: "Texas" })).saw.stop).toContain("no rate");
    expect(() => opens["tax.rate"].plan({}, { place: "Ontario", percent: "lots" })).toThrow("percent");
  });
  it("tells buyers abroad about import tax, a country at a time", async () => {
    world.settings.taxes = { duties: { on: true, countryRates: "France 20\nGermany 19" } };
    const { after, before, back } = await there("tax.duties", { country: "Germany", country_estimate: "21" });
    expect(after.s.taxes.duties.countryRates).toBe("France 20\nGermany 21"); expect(back).toEqual(before);
  });
  it("stops asking a shop in Canada about states", async () => { expect((await ask("tax.setup", { add_states: "Texas" })).saw.stop).toContain("Canada"); });
});

describe("the shop's emails", () => {
  it("knows every email the page has, by the page's names", () => {
    const { EMAILS: names } = load(`${at}emails.js`);
    expect(Object.keys(names).sort()).toEqual([...TEMPLATE_IDS].sort());
    for (const e of EMAIL_MOMENTS.flatMap((m) => m.emails)) expect(names[e.id]).toBe(e.label);
  });
  it("starts and stops one, and leaves the rest", async () => {
    const { after, before, back } = await there("email.switch", { email: "review_request", on: "yes" });
    expect(after.e).toEqual({ brand: { brandColor: "#111111" }, review_request: { enabled: true } }); expect(back.e).toMatchObject(before.e);
    expect((await ask("email.show")).row("Not sent")).toContain("Ask for a review");
  });
  it("changes the words, with the details in square brackets, and says what drops out", async () => {
    const { c, after } = await there("email.words", { email: "Shipped", subject: "[order number] is on its way", message: "Hello [customer name], it left today." });
    expect(after.e.shipping_confirmation).toEqual({ subject: "{{order_id}} is on its way", body: "Hello {{customer_name}}, it left today." });
    expect(c.row("Message after")).toBe("Hello [Customer name], it left today."); expect(c.row("Careful")).toContain("tracking number"); expect(c.row("After")).toContain("French words stay");
    expect((await ask("email.words", { email: "shipping_confirmation", message: "Hi [birthday]" })).saw.stop).toContain("[Customer name]");
    expect(withCodes("order_confirmation", "Total {{total_price}}, [the order]")).toBe("Total {{total_price}}, {{items_table}}");
  });
  it("writes French apart, and puts the usual words back", async () => {
    await (await ask("email.words", { email: "order_confirmation", subject: "Merci", language: "French" })).yes();
    expect(world.emails.order_confirmation).toEqual({ fr: { subject: "Merci" } });
    await (await ask("email.words", { email: "order_confirmation", usual: "yes", language: "French" })).yes();
    expect(world.emails.order_confirmation).toEqual({});
  });
  it("only takes the waits the page offers", async () => {
    const { c, after } = await there("email.timing", { email: "review_request", wait_days: 21 });
    expect(c.row("Goes out")).toContain("21 days"); expect(c.row("Careful")).toContain("off"); expect(after.e.review_request).toEqual({ delayDays: 21 });
    expect((await ask("email.timing", { email: "missed_you", wait_days: 45 })).saw.stop).toContain("60 days");
    await there("email.timing", { email: "still_thinking", wait_hours: 3 }); await there("email.timing", { email: "price_drop", drop: "20%" });
  });
  it("changes who they are from, and which the owner gets", async () => {
    const { after, back, before } = await there("email.sender", { name: "Lane Studio", replies_to: "hi@example.com" });
    expect(after.s.communications).toEqual({ orderReceipts: true, fromName: "Lane Studio", replyTo: "hi@example.com" }); expect(back).toEqual(before);
    expect((await ask("email.sender", { replies_to: "nowhere" })).saw.stop).toContain("email address");
    world.emails.new_order_admin = { enabled: false };
    expect((await there("email.alert", { alert: "Monday summary", on: "no" })).after.e.shopAlerts).toEqual({ newOrder: false, weeklySummary: false });
  });
  it("sends a test to the owner alone, once", async () => {
    const c = await ask("email.test", { email: "gift_card" });
    expect(c.open.finish.also).toEqual(["send"]); expect(JSON.stringify(c.open)).not.toContain("@");
    await c.yes(); await c.yes();
    expect(world.sent).toHaveLength(1); expect(world.sent[0]).toMatchObject({ templateId: "gift_card", email: "owner@example.com" });
  });
});

describe("delivery", () => {
  it("changes, adds and deletes a price", async () => {
    const { c, after, back, before } = await there("shipping.price", { place: "Canada", price: 10 });
    expect(c.row("Costs")).toMatch(/\$8\.00.* → .*\$10\.00/); expect(after.p[0].zones[0].rates[0].base).toBe(10); expect(back.p[0].zones[0].rates[0].base).toBe(before.p[0].zones[0].rates[0].base);
    expect((await ask("shipping.price", { place: "United States", price: 10 })).saw.stop).toContain("Which one");
    expect((await there("shipping.option_add", { place: "Canada", name: "Express", price: 20, days: "1-2" })).after.p[0].zones[0].rates).toHaveLength(2);
    expect((await ask("shipping.option_remove", { place: "Canada", name: "Standard" })).saw.stop).toContain("only way");
    expect((await ask("shipping.option_remove", { place: "United States", name: "express" })).saw.yes).toBe("Delete Express");
  });
  it("takes a price for somewhere already shipped to as its new price", async () => {
    const { c, after } = await there("shipping.place_add", { places: "Canada", price: 15, days: "7-12" });
    expect(c.row("Costs")).toMatch(/8.*→.*15/);
    expect(after.p[0].zones.filter((z: any) => z.name === "Canada")).toHaveLength(1);
    expect(after.p[0].zones[0].rates).toMatchObject([{ id: "r1", name: "Standard", base: 15, deliveryDays: "7-12" }]);
    expect((await ask("shipping.place_add", { places: "United States", price: 15 })).saw.stop).toContain("Which one");
  });
  it("starts and stops shipping somewhere", async () => {
    expect((await there("shipping.place_add", { places: "Germany, France", price: 25 })).after.p[0].zones).toHaveLength(3);
    expect((await there("shipping.place_add", { places: "Mexico", same_as: "United States" })).after.p[0].zones[1].countries).toEqual(["US", "MX"]);
    expect((await there("shipping.place_remove", { places: "United States" })).after.p[0].zones).toHaveLength(1);
    expect((await ask("shipping.place_remove", { places: "Japan" })).saw.stop).toContain("don't ship");
    expect((await there("shipping.rules", { free_over: 75 })).after.p[0].freeShippingOver).toBe(75);
  });
  it("gives some products prices of their own, moves and deletes them", async () => {
    const add = await ask("shipping.group_add", { group: "Posters", products: "poster" });
    await add.yes();
    expect(world.profiles.map((p) => p.name)).toEqual(["General", "Posters"]); expect(world.books[1].shippingProfileId).toBe("new");
    expect((await there("shipping.group_move", { products: "poster" })).after.b[1].shippingProfileId).toBe("general-profile");
    expect((await ask("shipping.group_delete", { group: "Posters" })).row("Its products")).toContain("1 product");
    await (await ask("shipping.group_delete", { group: "Posters" })).yes();
    expect(world.profiles).toHaveLength(1);
  });
  it("sets pick-up, own deliveries, returns and the carrier's prices", async () => {
    const pick = await there("pickup.set", { on: "yes", to_name: "Studio", street: "1 Lane", postcode: "M6G 3H1", hours: "Fri 3 to 6" });
    expect(pick.after.s.localFulfillment).toMatchObject({ enabled: true, pickupLocations: [{ name: "Studio", address: { street: "1 Lane", city: "Toronto" } }] });
    const own = await there("delivery.area", { area: "Downtown", postcodes: "M5V, M6G", price: 5 });
    expect(own.after.s.localFulfillment.deliveryZones[0]).toMatchObject({ name: "Downtown", postalPrefixes: ["M5V", "M6G"], price: 5 });
    expect((await there("returns.set", { days: 30, who_pays: "me" })).after.s.returns).toMatchObject({ enabled: true, windowDays: 30, postage: "shop" });
    expect((await there("shipping.live", { on: "yes", add: "Canada" })).after.c).toMatchObject({ dynamicRatesEnabled: true, dynamicRateCountries: ["CA"] });
    expect((await ask("shipping.show")).row("Canada")).toContain("$8.00"); expect((await ask("shipping.show", { place: "Ontario" })).row("Costs")).toContain("$8.00");
  });
});
