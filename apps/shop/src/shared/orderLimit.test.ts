import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as shop from "./orderLimit";

const server = createRequire(import.meta.url)("../../functions/shared/orderLimit.js") as typeof shop;
const tee = { id: "tee", title: "Tee", maxPerOrder: 3, variants: [{ id: "s", name: "S", maxPerOrder: 1 }, { id: "m", name: "M" }] };
const mug = { id: "mug", title: "Mug" };
const bookOf = (id: string) => ({ tee, mug } as any)[id];

describe.each([["shop", shop], ["server", server]])("limit per order (%s copy)", (_name, rules) => {
  it("reads a limit only from a whole number of 1 or more", () => {
    expect(rules.limitValue("")).toBeNull();
    expect(rules.limitValue(0)).toBeNull();
    expect(rules.limitValue("abc")).toBeNull();
    expect(rules.limitValue("2.7")).toBe(2);
    expect(rules.lineLimitOf(tee, tee.variants[0])).toBe(1);
    expect(rules.lineLimitOf(tee, tee.variants[1])).toBe(3);
    expect(rules.lineLimitOf(mug)).toBeNull();
  });

  it("adds up lines of the same product and size", () => {
    expect(rules.orderLimitProblem([{ id: "tee", variantId: "m", quantity: 3 }, { id: "mug", quantity: 40 }], bookOf)).toBeNull();
    expect(rules.orderLimitProblem([{ id: "tee", variantId: "m", quantity: 2 }, { id: "tee", variantId: "m", quantity: 2 }], bookOf))
      .toEqual({ id: "tee", variantId: null, limit: 3 });
    expect(rules.orderLimitProblem([{ id: "tee", variantId: "s", quantity: 2 }], bookOf)).toEqual({ id: "tee", variantId: "s", limit: 1 });
    expect(rules.orderLimitProblem([{ id: "tee", variantId: "s", quantity: 1 }, { id: "tee", variantId: "m", quantity: 3 }], bookOf))
      .toEqual({ id: "tee", variantId: null, limit: 3 });
  });

  it("says how many more fit beside the bag's other lines", () => {
    const others = [{ id: "tee", variantId: "m", quantity: 2 }];
    expect(rules.limitRoom(others, { id: "tee", variantId: "s", productLimit: 3, sizeLimit: 1 })).toBe(1);
    expect(rules.limitRoom(others, { id: "tee", variantId: "m", productLimit: 3 })).toBe(1);
    expect(rules.limitRoom([...others, { id: "tee", variantId: "s", quantity: 1 }], { id: "tee", variantId: "m", productLimit: 3 })).toBe(0);
    expect(rules.limitRoom(others, { id: "mug" })).toBe(Infinity);
  });
});
