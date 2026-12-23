import { test } from "node:test";
import assert from "node:assert/strict";
import { bringProducts, keptShop, keptWords } from "./keep.js";
import { saveLook } from "../see-your-shop/look.js";

const memory = () => { const m = new Map(); return { setItem: (k, v) => m.set(k, String(v)), getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k) }; };
const look = { name: "Hollow & Pine", address: "hollowandpine.example", count: 2, more: false, starterName: "Gallery", products: [{ title: "Oak chair" }] };
const press = { pressId: "p1", status: "setup" };

test("only someone who pressed Keep this shop gets it, and it lasts the tab", () => {
  const local = memory(), session = memory();
  saveLook(local, look);
  assert.equal(keptShop("", local, session), null);
  assert.equal(keptShop("?keep=1", local, session).name, "Hollow & Pine");
  assert.equal(keptShop("?lang=en", local, session).name, "Hollow & Pine");
});

test("the line promises only what comes along", () => {
  assert.equal(keptWords(look), "2 products · the Gallery website · 14 days free · no card needed");
  assert.doesNotMatch(keptWords({ ...look, address: "", products: [] }), /product/);
  assert.doesNotMatch(keptWords(look, { opening: false }), /days free/);
  assert.match(keptWords(look, { french: true, trialDays: 30 }), /^2 produits · le modèle Gallery · 30 jours gratuits/);
});

test("the products are read as the owner, sent, and kept for the new shop", async () => {
  const calls = [];
  const api = async (method, path, body) => {
    calls.push([path, body]);
    if (path === "/press/old-shop") return { host: "hollowandpine.example", csv: "Title,Price\nOak chair,420\n", products: 1 };
    if (path === "/press/import") return { upload: { url: "https://up.example/x" }, uploadId: "u1" };
    return { press };
  };
  assert.equal(await bringProducts({ look, press, api, send: async () => ({ ok: true }) }), true);
  assert.deepEqual(calls.at(-1), ["/press/import/kept", { pressId: "p1", name: "hollowandpine.example products.csv", rows: 1, uploadId: "u1" }]);
});

test("a failed read never throws, and a file already kept is left alone", async () => {
  const never = async () => { throw new Error("down"); };
  assert.equal(await bringProducts({ look, press, api: never }), false);
  assert.equal(await bringProducts({ look, press: { ...press, stagedImport: { rows: 3 } }, api: never }), true);
  assert.equal(await bringProducts({ look: { ...look, address: "" }, press, api: never }), false);
});
