// @vitest-environment jsdom
// Pages that hand over to the card page: Back makes the button work again. And what each says when the shop can't be
// reached (never "closed", "not found" or "no times").
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import EventsPage from "./EventsPage";
import RentalsPage from "./RentalsPage";
import { InvoicePay } from "./InvoicePay";
import { PaymentLinkPay } from "./PaymentLinkPay";
import { StockistPage } from "./StockistPage";
import { AccountRepeats } from "./account/AccountRepeats";
import { newCardSaved } from "./AccountMembership";

const functionFetch = vi.hoisted(() => vi.fn());
vi.mock("../../lib/functionsBase", () => ({ functionFetch, functionUrl: () => "" }));
vi.mock("../../lib/orderAccessClient", () => ({ orderAccessHeaders: async () => ({}) }));
vi.mock("../../CurrencyContext", () => ({ useCurrency: () => ({ currency: "CAD", formatPrice: String }) }));
vi.mock("./payLinkState", () => ({ payLinkState: () => "pay", payLinkUntil: () => "Friday" }));
vi.mock("../../lib/seo", () => ({ useSEO: () => {} }));
vi.mock("./StoreChrome", () => ({ StoreChrome: ({ children }: any) => children }));
vi.mock("./StorefrontThemeStyle", () => ({ StorefrontThemeStyle: () => null }));
vi.mock("../../components/sectionRender", () => ({ GlobalSections: () => null, TemplateSections: () => null }));
vi.mock("./useSiteData", () => ({ useSiteData: () => ({ settings: { design: {} }, books: [] }) }));

let host: HTMLDivElement, root: Root;
let answers: Record<string, (body: any) => unknown>;
const refuse = (status: number, code?: string) => { throw { status, code }; };
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as any;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  functionFetch.mockImplementation(async (_name: string, init: any) => {
    const body = JSON.parse(init.body);
    try { const value = answers[body.action ?? "order"](body); return { ok: true, status: 200, json: async () => value }; } catch (err: any) { return { ok: false, status: err.status, json: async () => ({ error: "No", code: err.code }) }; }
  });
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); functionFetch.mockReset(); });
const show = (page: ReactNode, at = "/") => act(async () => root.render(<MemoryRouter initialEntries={[at]}>{page}</MemoryRouter>));
const button = (words: string | RegExp) => [...host.querySelectorAll("button")].find((b) => (typeof words === "string" ? b.textContent?.trim() === words : words.test(b.textContent || "")));
const press = (words: string | RegExp) => act(async () => button(words)!.click());
const type = (selector: string, value: string) => act(async () => {
  const el = host.querySelector<HTMLInputElement>(selector)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
const goBack = () => act(async () => { window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })); });

const ITEM = { id: "bike", name: "Bike", description: "", photo: "", basis: "hour", hourMinor: 2000, dayMinor: 0, weekMinor: 0, minLength: 1, maxLength: 4, opens: "09:00", closes: "17:00", daysAhead: 30, plusTax: false };
const rentals = (over = {}) => ({ rentalsInfo: () => ({ on: true, zone: "America/Toronto", currency: "CAD", items: [ITEM] }), rentalTimes: () => ({ times: [{ start: "10:00", free: true }] }), rentalStart: () => ({ url: "#pay" }), ...over });
const fillRental = async () => { await press("Rent this"); await press("10:00"); await type("#rnt-name", "Ada"); await type("#rnt-email", "ada@example.com"); };

it("Rentals: Back from the card page makes Pay work again", async () => {
  answers = rentals();
  await show(<RentalsPage />);
  await fillRental();
  await press(/^Pay/);
  const pay = () => host.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  expect(pay().disabled).toBe(true);
  await goBack();
  expect(pay().disabled).toBe(false);
});

it("Rentals: tomorrow is the shop's own tomorrow, in the evening too", async () => {
  vi.setSystemTime(new Date("2026-12-27T01:30:00Z")); // 8:30 pm on the 26th in Toronto
  answers = rentals();
  await show(<RentalsPage />);
  await press("Rent this");
  expect(host.querySelector<HTMLInputElement>("#rnt-day")).toMatchObject({ value: "2026-12-27", min: "2026-12-27" });
});

it("Rentals: times that couldn't be read can be tried again, and are never called fully booked", async () => {
  let down = true;
  answers = rentals({ rentalTimes: () => (down ? refuse(429) : { times: [{ start: "10:00", free: true }] }) });
  await show(<RentalsPage />);
  await press("Rent this");
  expect(host.textContent).toContain("We couldn't load this");
  expect(host.textContent).not.toContain("No times");
  down = false;
  await press("Try again");
  expect(button("10:00")).toBeTruthy();
});

it("Rentals: a price that just changed says so and shows the new one, and what was typed stays", async () => {
  let hourMinor = 2000;
  answers = rentals({ rentalsInfo: () => ({ on: true, zone: "America/Toronto", currency: "CAD", items: [{ ...ITEM, hourMinor }] }), rentalStart: () => { hourMinor = 2500; return refuse(409, "price"); } });
  await show(<RentalsPage />);
  await fillRental();
  await press(/^Pay/);
  expect(host.textContent).toContain("The price has just changed");
  expect(host.querySelector('button[type="submit"]')!.textContent).toContain("25");
  expect(host.querySelector<HTMLInputElement>("#rnt-name")!.value).toBe("Ada");
});

it("Rentals: switched off while they were choosing, the page says so", async () => {
  answers = rentals({ rentalStart: () => ({ on: false }) });
  await show(<RentalsPage />);
  await fillRental();
  await press(/^Pay/);
  expect(host.querySelector('.fm-rnt-error[role="alert"]')?.textContent).toBeTruthy();
});

it("Rentals: a paid booking is never 'not found' because of a hiccup, and shows once it can be read", async () => {
  let status = 500;
  answers = rentals({ rentalView: () => (status ? refuse(status, status === 404 ? "not_found" : undefined) : { zone: "America/Toronto", rental: { status: "paid", itemName: "Bike booked", startMs: 0, endMs: 1, chargedMinor: 2000, currency: "CAD" } }) });
  await show(<RentalsPage />, "/rentals?rental=r1&key=k");
  expect(host.textContent).toContain("We couldn't load this");
  expect(host.textContent).not.toContain("couldn't find this rental");
  status = 0;
  await act(async () => { await vi.advanceTimersByTimeAsync(2600); });
  expect(host.textContent).toContain("Bike booked");
  status = 404;
  await act(async () => root.unmount());
  root = createRoot(host);
  await show(<RentalsPage />, "/rentals?rental=r2&key=k");
  expect(host.textContent).toContain("couldn't find this rental");
});

it("An invoice's pay link: only a link the shop doesn't know is closed; anything else can be tried again", async () => {
  let refusal: [number, string?] | null = [429];
  answers = { invoicePayOpen: (b) => (refusal ? refuse(...refusal) : b.op ? { url: "#pay" } : { label: "Invoice 7", amountMinor: 5000, currency: "CAD", paid: false, open: true }) };
  await show(<InvoicePay token="t" design={{}} />);
  expect(host.textContent).not.toContain("no longer open");
  refusal = null;
  await press("Try again");
  expect(host.textContent).toContain("Invoice 7");
  const pay = () => [...host.querySelectorAll("button")].at(-1)!;
  await act(async () => pay().click());
  expect(pay().disabled).toBe(true);
  await goBack();
  expect(pay().disabled).toBe(false);
  refusal = [404, "not_found"];
  await show(<InvoicePay token="gone" design={{}} />);
  expect(host.textContent).toContain("no longer open");
});

it("A payment link: Back makes Pay now work again", async () => {
  answers = { order: () => ({ url: "#pay" }) };
  await show(<PaymentLinkPay order={{ id: "o1", paymentLink: {} }} design={{}} />);
  await act(async () => host.querySelector("button")!.click());
  expect(host.querySelector("button")!.disabled).toBe(true);
  await goBack();
  expect(host.querySelector("button")!.disabled).toBe(false);
});

it("A stockist's page: Back makes the pay button work again", async () => {
  const count = { id: 9, copies: 1, totals: [{ currency: "CAD", sales: 20, keep: 8, due: 12 }], lines: [], paid: false, added: false, payable: true };
  answers = { stockistPage: (b) => (b.op === "pay" ? { url: "#pay" } : { name: "Corner", shop: "Moth", canPay: true, count, more: null, titles: [{ bookId: "a", title: "Low Tide", cover: "", had: 2, price: 20, rate: 40, currency: "CAD" }] }) };
  await show(<StockistPage token="t" design={{}} />);
  const pay = () => [...host.querySelectorAll("button")].find((b) => /12\.00/.test(b.textContent || ""));
  await act(async () => pay()!.click());
  expect(pay()?.disabled ?? true).toBe(true);
  await goBack();
  expect(pay()!.disabled).toBe(false);
});

it("Events: Back from the card page makes the buy button work again", async () => {
  const event = { id: "launch01", title: "Launch", description: "", start: "2099-12-05T19:00:00-05:00", end: "", venue: "", address: "", photo: "", online: false, open: true, cancelled: false, feeMinor: 0, extras: [], tickets: [{ id: "gen", name: "General", priceMinor: 1500, maxPerOrder: 5, left: 5, soldOut: false }] };
  answers = { eventsInfo: () => ({ on: true, zone: "America/Toronto", currency: "CAD", events: [event] }), eventStart: () => ({ url: "#pay" }) };
  await show(<EventsPage />, "/events?event=launch01");
  await act(async () => host.querySelectorAll<HTMLButtonElement>(".fm-evt-step")[1].click());
  await type("#evt-name", "Ada");
  await type("#evt-email", "ada@example.com");
  const buy = () => host.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  await act(async () => buy().click());
  expect(buy().disabled).toBe(true);
  await goBack();
  expect(buy().disabled).toBe(false);
});

it("Your deliveries: every button works again after Back", async () => {
  const delivery = { id: "r1", state: "active", every: "1m", nextDay: "2027-01-10", lastDay: "", lines: [{ id: "a", variantId: "", title: "Tea", variantName: "", photoUrl: "", quantity: 1, price: 10, listPrice: 10 }], beforeTaxMinor: 1000, currency: "CAD", card: { brand: "visa", last4: "4242" }, address: null, pickup: false, problem: { kind: "card" }, sending: false, test: true, upcoming: [] };
  answers = { repeatsMine: () => ({ deliveries: [delivery] }), repeatCard: () => ({ url: "#pay" }) };
  await show(<AccountRepeats design={{}} user={{ getIdToken: async () => "t" } as any} books={[]} />);
  const card = () => host.querySelector<HTMLButtonElement>(".fm-acct-acts button")!;
  await act(async () => card().click());
  expect(card().disabled).toBe(true);
  await goBack();
  expect(card().disabled).toBe(false);
});

it("Membership: only a return from the card page says the new card is saved", () => {
  expect(newCardSaved("?card=mem12345")).toBe(true);
  expect(newCardSaved("?card=1")).toBe(false); // the link in older "payment failed" emails
  expect(newCardSaved("")).toBe(false);
});
