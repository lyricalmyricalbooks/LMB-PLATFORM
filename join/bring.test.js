import { test } from "node:test";
import assert from "node:assert/strict";
import { keepFile, parseCsv, productsIn, withoutProducts } from "./bring.js";

const CSV = 'Handle,Title,Body (HTML),Variant Price,Image Src\noak,Oak chair,"Solid, with ""arms""\nand legs",420,https://old.example/oak.jpg\noak,,,480,\npine,\'=Pine,,,\n';

test("a product file is read with its commas, quotes and line breaks", () => {
  assert.equal(parseCsv(CSV)[1][2], 'Solid, with "arms"\nand legs');
  assert.deepEqual(productsIn(CSV), [
    { handle: "oak", title: "Oak chair", price: 420, photo: "https://old.example/oak.jpg" },
    { handle: "pine", title: "=Pine", price: null, photo: "" },
  ]);
});

test("a file laid out another way can only come whole, and a photo must be a plain https address", () => {
  assert.equal(productsIn("Name,Price\nOak,4\n"), null);
  assert.equal(productsIn("Handle,Title,Image Src\na,A,javascript:alert(1)\n")[0].photo, "");
});

test("what is left behind goes with every one of its lines, and the rest stays word for word", () => {
  const left = withoutProducts(CSV, new Set(["oak"]));
  assert.deepEqual(productsIn(left).map((p) => p.handle), ["pine"]);
  assert.equal(parseCsv(left).length, 2);
  assert.equal(withoutProducts(CSV, new Set()), CSV);
  assert.deepEqual(parseCsv(withoutProducts(CSV, new Set(["pine"])))[1], parseCsv(CSV)[1]);
});

test("a file that couldn't be sent says so and is never marked as kept", async () => {
  const calls = [];
  const api = async (method, path) => { calls.push(path); return { upload: { url: "https://up.example" }, uploadId: "u" }; };
  await assert.rejects(keepFile({ name: "a.csv", csv: CSV, rows: 2, press: { pressId: "p" }, api, send: async () => ({ ok: false }) }), /couldn't be sent/);
  assert.deepEqual(calls, ["/press/import"]);
});
