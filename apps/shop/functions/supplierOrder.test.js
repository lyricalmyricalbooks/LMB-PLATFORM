import { expect, test } from "vitest";
import { createRequire } from "node:module";
const { buildSupplierOrder, handleSupplierOrder } = createRequire(import.meta.url)("./supplierOrder");

const order = { to: "orders@riverside.example", supplier: "Riverside <b>", from: "Moth Press", number: 12, total: "$844.00", neededBy: "May 28, 2027", note: "Back door, please.\nNell",
  lines: [{ title: "Low Tide Almanac", qty: 120, amount: "$540.00" }, { title: "Night Buses", qty: 80, amount: "$304.00" }, { title: "Left out", qty: 0 }] };

test("the order lists what was asked for, escaped, with the shop's name in the subject", () => {
  const m = buildSupplierOrder(order);
  expect(m.subject).toBe("Order 12 from Moth Press");
  expect(m.html).toContain("120 × Low Tide Almanac");
  expect(m.html).toContain("$844.00");
  expect(m.html).toContain("Needed by May 28, 2027.");
  expect(m.html).not.toContain("Left out");
  expect(m.html).not.toContain("<b>,");
});

test("without prices there is no price column and no total", () => {
  const m = buildSupplierOrder({ ...order, lines: [{ title: "Mug", qty: 4 }] });
  expect(m.html).not.toContain("$");
});

test("a bad address, an empty order or an extra address in the box sends nothing", async () => {
  const sent = [];
  const sendEmail = async (m) => { sent.push(m); };
  for (const bad of [{ ...order, to: "" }, { ...order, to: "a@x.com\r\nBcc: b@y.com" }, { ...order, to: "a@x.com,b@y.com" }, { ...order, lines: [] }]) {
    expect((await handleSupplierOrder(bad, { sendEmail, secret: "t" })).status).toBe(400);
  }
  expect(sent).toHaveLength(0);
});

test("sends once, never leaves it waiting in the queue, and says so when it didn't go", async () => {
  const sent = [];
  expect((await handleSupplierOrder(order, { sendEmail: async (m) => { sent.push(m); }, secret: "t" })).status).toBe(200);
  expect(sent).toHaveLength(1);
  expect(sent[0].queue).toBe("");
  const failed = await handleSupplierOrder(order, { sendEmail: async () => { throw new Error("quota secret-ish"); }, secret: "t" });
  expect(failed.status).toBe(502);
  expect(failed.json.error).not.toMatch(/quota/);
});
