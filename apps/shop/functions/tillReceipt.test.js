import { describe, expect, it, vi } from "vitest";
const { tillReceiptActions, readReceipt } = require("./tillReceipt");

const body = { email: "buyer@example.com", currency: "CAD", total: 48, method: "Cash", lines: [{ title: "Low Tide <Almanac>", qty: 1, amount: 48 }] };
const answer = () => { const res = { code: 200, body: null, status(c) { res.code = c; return res; }, json(b) { res.body = b; return res; } }; return res; };
const make = (over = {}) => {
  const sendEmail = vi.fn(async () => true);
  const desk = tillReceiptActions({ db: {}, requireAdmin: async () => ({ email: "owner@example.com" }), hitLimit: async () => true, limit: {},
    brand: async () => ({ shopName: "Moth Press" }), sendEmail, escapeHtml: s => String(s), risoLayout: inner => inner, secret: () => "", zone: () => "America/Toronto", ...over });
  return { desk, sendEmail };
};

describe("till receipts", () => {
  it("refuses a bad address or an empty sale", () => {
    expect(readReceipt({ ...body, email: "nope" }).problem).toBeTruthy();
    expect(readReceipt({ ...body, email: "a@b.co, c@d.co" }).problem).toBeTruthy();
    expect(readReceipt({ ...body, lines: [] }).problem).toBeTruthy();
  });
  it("sends one receipt to the buyer with the tip in the total", async () => {
    const { desk, sendEmail } = make();
    const res = answer();
    await desk.handleTillReceipt({ body: { ...body, tip: 2 } }, res);
    expect(res.body).toEqual({ ok: true });
    const mail = sendEmail.mock.calls[0][0];
    expect(mail.to).toBe("buyer@example.com");
    expect(mail.subject).toBe("Your receipt from Moth Press");
    expect(mail.html).toContain("$50.00");
    expect(mail.html).not.toContain("<Almanac>");
  });
  it("sends nothing to someone who isn't signed in, or past the limit", async () => {
    const out = make({ requireAdmin: async () => null });
    await out.desk.handleTillReceipt({ body }, answer());
    const busy = make({ hitLimit: async () => false });
    const res = answer();
    await busy.desk.handleTillReceipt({ body }, res);
    expect(res.code).toBe(429);
    expect(out.sendEmail).not.toHaveBeenCalled();
    expect(busy.sendEmail).not.toHaveBeenCalled();
  });
});
