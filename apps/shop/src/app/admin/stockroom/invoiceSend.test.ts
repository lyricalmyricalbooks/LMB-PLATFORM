// Create and email: a draft until its card link is made and its email has gone, then money owed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null } }));

import { cardLinkOf, cardUrlOf } from "./cardLinkQueue";
import { invoiceCardPayApi, turnOffCardLinkChange } from "./invoiceCardPay";
import { blankForm, cleanInvoiceSettings, formFromInvoice, invoiceList, type InvoiceForm } from "./invoiceMake";
import { createInvoice, createQuote, type SendDeps } from "./invoiceSend";

type Rec = Record<string, any>;
const book = { id: "salt", title: "Salt Hours", currency: "CAD" } as any;
const settings = cleanInvoiceSettings({ name: "Moth Press" });
const TOKENS = ["a".repeat(32), "b".repeat(32)];
const real = { ...invoiceCardPayApi };
let state: Rec, sent: Rec[], made: Rec[], closed: string[], deps: SendDeps;
const records = () => ({ books: [book], states: { salt: state }, taxCenter: null }) as any;
const form = (more: Partial<InvoiceForm> = {}): InvoiceForm => ({ ...blankForm(records(), settings, { stockist: "Corner" }), num: "INV-1", items: [{ description: "Salt Hours", qty: "4", unitPrice: "62", discountPct: "" } as any], ...more });
const ctx = { id: "i1", books: [book], settings, as: "sent" as const, email: true };
const invoice = () => state.invoices.find((i: Rec) => i.id === "i1");

beforeEach(() => {
  state = { stores: [{ id: 1, name: "Corner", email: "corner@example.com" }], invoices: [], quotes: [], ledger: [] };
  sent = []; made = []; closed = [];
  deps = {
    save: async (_id, change) => { state = change(structuredClone(state)); return { ok: true, state, notice: { tone: "ok", lines: [] } }; },
    send: async (mail) => { sent.push(mail as Rec); }, now: () => 1_800_000_000_000,
  };
  Object.assign(invoiceCardPayApi, {
    make: async (link: Rec) => { made.push(link); const token = TOKENS[made.length - 1]; return { token, url: `https://shop.example/track?invoicePay=${token}` }; },
    close: async (token: string) => { closed.push(token); return { paid: false, paidAt: null, amountMinor: 0, currency: "" }; },
    update: vi.fn(async () => undefined),
  });
});
afterEach(() => { Object.assign(invoiceCardPayApi, real); });

describe("a new invoice", () => {
  it("makes a link for exactly its total, emails it with a Pay button, then counts as owed", async () => {
    const out = await createInvoice(form(), ctx, deps);
    expect(out.ok).toBe(true);
    expect(made).toEqual([expect.objectContaining({ ref: "salt:i1", kind: "invoice", amount: 248, currency: "CAD", label: "Invoice INV-1" })]);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "corner@example.com", bill: { pay: { url: cardUrlOf(invoice()) } } });
    expect(invoice()).toMatchObject({ status: "sent", total: 248, cardPay: true });
    expect(out.notice.lines[0]).toBe("INV-1 emailed to corner@example.com, with a Pay button.");
  });
  it("stays a draft and isn't emailed when Stripe can't be reached", async () => {
    invoiceCardPayApi.make = async () => { throw new Error("Stripe didn't answer."); };
    const out = await createInvoice(form(), ctx, deps);
    expect(out).toMatchObject({ ok: false, open: true, notice: { tone: "error" } });
    expect(out.state).toBeTruthy();
    expect(sent).toEqual([]);
    expect(invoice().status).toBe("draft");
  });
  it("stays a draft, with its link, when the email doesn't go", async () => {
    const out = await createInvoice(form(), ctx, { ...deps, send: async () => { throw new Error("The mailbox is full."); } });
    expect(out.ok).toBe(false);
    expect(invoice().status).toBe("draft");
    expect(cardUrlOf(invoice())).toBeTruthy();
  });
  it("goes out without a link when no card account is connected, and says so", async () => {
    invoiceCardPayApi.make = async () => { throw Object.assign(new Error("x"), { code: "not_available" }); };
    const out = await createInvoice(form(), ctx, deps);
    expect(out).toMatchObject({ ok: true, notice: { tone: "warn" } });
    expect(out.notice.lines.join(" ")).toContain("connect Stripe");
    expect(sent[0].bill.pay).toBeUndefined();
  });
  it("makes no link for a draft, or when the switch is off", async () => {
    await createInvoice(form(), { ...ctx, as: "draft" }, deps);
    expect([made.length, sent.length, invoice().status]).toEqual([0, 0, "draft"]);
    state.invoices = [];
    await createInvoice(form({ cardPay: false }), ctx, deps);
    expect([made.length, sent.length, invoice().status]).toEqual([0, 1, "sent"]);
  });
  it("goes out as usual, with no link, in a currency cards can't be charged in", async () => {
    const out = await createInvoice(form({ currencyCode: "JPY" }), ctx, deps);
    expect(out).toMatchObject({ ok: true, notice: { tone: "ok" } });
    expect([made.length, sent.length, invoice().status, invoice().currencyCode]).toEqual([0, 1, "sent", "JPY"]);
    expect(sent[0].bill.pay).toBeUndefined();
  });
  it("closes a link that couldn't be kept on the invoice, so it takes no money", async () => {
    let saves = 0;
    const save = deps.save;
    const out = await createInvoice(form(), ctx, { ...deps, save: async (id, change) => (++saves === 2 ? { ok: false, notice: { tone: "error", lines: ["No connection."] } } : save(id, change)) });
    expect(out.ok).toBe(false);
    expect(closed).toEqual([TOKENS[0]]);
    expect(sent).toEqual([]);
  });
  it("a second press after a failure saves the same invoice, never a second one", async () => {
    await createInvoice(form(), ctx, { ...deps, send: async () => { throw new Error("x"); } });
    await createInvoice(form(), ctx, deps);
    expect(state.invoices).toHaveLength(1);
  });
});

describe("an invoice already sent", () => {
  const edit = (more: Partial<InvoiceForm>) => ({ ...formFromInvoice(records(), invoiceList(records()).find((r) => r.id === "i1")!), ...more });
  beforeEach(async () => { await createInvoice(form(), ctx, deps); sent = []; });
  it("gets a new link when its total changes, and the old one is closed later", async () => {
    const out = await createInvoice(edit({ items: [{ description: "Salt Hours", qty: "5", unitPrice: "62", discountPct: "" } as any] }), ctx, deps);
    expect(made.map((m) => m.amount)).toEqual([248, 310]);
    expect(cardLinkOf(invoice())!.token).toBe(TOKENS[1]);
    expect(state.cardLinksToClose.map((l: Rec) => l.token)).toContain(TOKENS[0]);
    expect(sent).toEqual([]);
    expect(out.notice.lines.join(" ")).toContain("Email it again");
  });
  it("keeps its link when only the due day changes, and tells the pay page", async () => {
    await createInvoice(edit({ dueDate: "2027-03-01" }), ctx, deps);
    expect(made).toHaveLength(1);
    expect(cardLinkOf(invoice())!.token).toBe(TOKENS[0]);
    expect(invoiceCardPayApi.update).toHaveBeenCalledWith(TOKENS[0], { label: "Invoice INV-1", due: "2027-03-01" });
  });
  it("turning the link off keeps the owner's own way to pay", async () => {
    invoice().paymentLink = "pay@example.com";
    state = turnOffCardLinkChange("i1", 5)(state);
    expect([cardUrlOf(invoice()), invoice().cardPay, invoice().paymentLink]).toEqual(["", false, "pay@example.com"]);
  });
});

it("a quote is saved, emailed, then waits for its answer, and never gets a pay link", async () => {
  const out = await createQuote(form({ num: "Q-1" }), { ...ctx, id: "q1" }, deps);
  expect(out.ok).toBe(true);
  expect(made).toEqual([]);
  expect(sent).toHaveLength(1);
  expect(state.quotes[0]).toMatchObject({ id: "q1", status: "sent" });
});
