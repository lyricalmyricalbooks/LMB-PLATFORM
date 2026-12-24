// Adding something to an order from its own page can be switched off in Settings › Customer accounts: the server refuses
// it whatever the page sent, and nothing is made.
import { expect, it } from "vitest";
import { createRequire } from "node:module";
const links = createRequire(import.meta.url)("./paymentLinks.js");

const parent = { paymentStatus: "paid", status: "paid", items: [{ id: "b1", quantity: 1 }], customer: { email: "maya@example.com" } };
async function add(website) {
  const docs = { orders: { o1: parent }, settings: { website } };
  const db = { collection: (c) => ({ doc: (id) => ({ get: async () => ({ exists: !!docs[c]?.[id], data: () => docs[c]?.[id] }) }) }) };
  const make = Object.values(links).find((f) => typeof f === "function" && /handleCustomerAddOn/.test(String(f)));
  const { handleCustomerAddOn } = make({ db, canViewOrder: () => true });
  const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await handleCustomerAddOn({ body: { orderId: "o1", lines: [] } }, res);
  return [res.code, res.body.error];
}

it("refuses when the shop switched it off, and carries on when it didn't", async () => {
  expect(await add({ accountChoices: { addItems: false } })).toEqual([409, "closed"]);
  expect(await add({})).toEqual([400, "lines"]);
  expect(await add(undefined)).toEqual([400, "lines"]);
});
