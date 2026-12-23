// The email a page before the front door may have asked for: handed over once, through session storage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HANDOFF_KEY, handOff, takeHandOff } from "./frontPage.js";

function memoryStorage() {
  const map = new Map();
  return { map, setItem: (k, v) => map.set(k, String(v)), getItem: (k) => map.get(k) ?? null, removeItem: (k) => map.delete(k) };
}

test("the email goes to the front door once, through session storage, never in the address", () => {
  const storage = memoryStorage();
  handOff(storage, "ada@moth.example");
  assert.equal(storage.map.get(HANDOFF_KEY), "ada@moth.example");
  assert.equal(takeHandOff(storage), "ada@moth.example");
  assert.equal(takeHandOff(storage), "", "used once");
  handOff(storage, "not an email");
  assert.equal(takeHandOff(storage), "");
  const blocked = { setItem() { throw new Error("blocked"); }, getItem() { throw new Error("blocked"); }, removeItem() {} };
  assert.doesNotThrow(() => handOff(blocked, "ada@moth.example"));
  assert.equal(takeHandOff(blocked), "");
  assert.equal(takeHandOff(null), "");
  assert.match(readFileSync(new URL("../join/app.js", import.meta.url), "utf8"), /takeHandOff\(/);
});
