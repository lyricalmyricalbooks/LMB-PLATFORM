import { describe, it, test, expect } from "vitest";
import { createRequire } from "node:module";
const { buildStockistNote, buildStockistReceipt, handleStockistReceipt } = createRequire(import.meta.url)("./stockistReceipt");

const input = { to: "shop@example.com", stockistName: "Harbour <b>", invoiceNum: "INV-7", amount: "CA$40.00", paidOn: "Nov 11, 2026" };

test("builds an escaped receipt with a clean subject", () => {
  const r = buildStockistReceipt(input, { shopName: "Moth Press" });
  expect(r.to).toBe("shop@example.com");
  expect(r.subject).toBe("Payment received for INV-7 — Moth Press");
  expect(r.html).toContain("CA$40.00");
  expect(r.html).toContain("Harbour &lt;b&gt;");
  expect(r.html).not.toContain("<b>,");
});

test("refuses a missing or header-injecting address and a missing amount", () => {
  expect(() => buildStockistReceipt({ ...input, to: "" })).toThrow(/valid email/);
  expect(() => buildStockistReceipt({ ...input, to: "a@x.com\r\nBcc: b@y.com" })).toThrow(/valid email/);
  expect(() => buildStockistReceipt({ ...input, amount: " " })).toThrow(/amount/);
  expect(buildStockistReceipt({ ...input, invoiceNum: "x\r\nBcc: z" }).subject).not.toMatch(/[\r\n]/);
});

const db = { collection: () => ({ doc: () => ({ get: async () => ({ data: () => ({ communications: { fromName: "Moth Press" } }) }) }) }) };

test("sends once through the shop's sender", async () => {
  const sent = [];
  const out = await handleStockistReceipt(input, { db, sendEmail: async (m) => { sent.push(m); }, secret: "test" });
  expect(out.status).toBe(200);
  expect(sent).toHaveLength(1);
  expect(sent[0].to).toBe("shop@example.com");
});

test("says so when the address is bad or the send fails, sending nothing twice", async () => {
  const sent = [];
  const bad = await handleStockistReceipt({ ...input, to: "nope" }, { db, sendEmail: async (m) => { sent.push(m); }, secret: "t" });
  expect(bad.status).toBe(400);
  expect(sent).toHaveLength(0);
  const failed = await handleStockistReceipt(input, { db, sendEmail: async () => { throw new Error("quota"); }, secret: "t" });
  expect(failed.status).toBe(502);
  expect(failed.json.error).toMatch(/quota/);
});

describe("stockist note (invoice reminder)", () => {
  it("escapes the words and keeps paragraphs", () => {
    const e = buildStockistNote({ to: "shop@example.com", subject: "Reminder: invoice INV-1", text: "Hi <b>Ann</b>,\n\nPay here:\nhttps://x.example" });
    expect(e.to).toBe("shop@example.com");
    expect(e.html).toContain("Hi &lt;b&gt;Ann&lt;/b&gt;,");
    expect(e.html.match(/<p /g)).toHaveLength(2);
  });
  it("refuses two addresses or no words", () => {
    expect(() => buildStockistNote({ to: "a@example.com, b@example.com", subject: "s", text: "t" })).toThrow();
    expect(() => buildStockistNote({ to: "a@example.com", subject: "s", text: "" })).toThrow();
  });
});

describe('an invoice email with a Pay button', () => {
  const payBase = 'https://press.example/track?invoicePay=';
  const note = (pay, more = {}) => buildStockistNote({ to: 'corner@example.com', subject: 'Invoice 12', text: 'Hello <b>', bill: { title: 'Invoice 12', rows: [['4 × Salt <i>', 'CA$248.00']], total: ['Total', 'CA$248.00'], pay, ...more } }, { shopName: 'Moth & Co', payBase }).html;
  it('opens only the shop\'s own pay page', () => {
    expect(note({ label: 'Pay CA$248.00', url: payBase + 'a'.repeat(32) })).toContain(`href="${payBase}${'a'.repeat(32)}"`);
    for (const url of ['https://evil.example/pay', payBase + 'short', `${payBase}${'a'.repeat(32)}"onclick=`, 'javascript:alert(1)', '']) expect(note({ label: 'Pay', url })).not.toContain('<a ');
  });
  it('writes an older stockroom\'s link out as words', () => {
    const html = note({ label: 'Pay CA$248.00', url: 'https://buy.stripe.example/abc' });
    expect(html).toContain('Pay CA$248.00: https://buy.stripe.example/abc');
    expect(html).not.toContain('<a ');
  });
  it('escapes every word', () => {
    const html = note(null);
    expect(html).toContain('Salt &lt;i&gt;');
    expect(html).toContain('Hello &lt;b&gt;');
    expect(html).toContain('Moth &amp; Co');
  });
});
