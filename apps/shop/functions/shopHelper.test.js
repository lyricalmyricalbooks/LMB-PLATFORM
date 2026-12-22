import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const { createShopHelper } = createRequire(import.meta.url)("./shopHelper");
const answer = (status, body) => ({ ok: status < 300, status, json: async () => body });
const make = (fetch) => createShopHelper({ url: "https://platform.example/api/helper", shopId: () => "moth", serviceKey: () => "k", fetch });

describe("the shop's side of the shop helper", () => {
  it("proves which shop it is and names the call", async () => {
    const fetch = vi.fn(async () => answer(200, { available: true, on: false }));
    expect(await make(fetch).status()).toEqual({ available: true, on: false });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://platform.example/api/helper/shop");
    expect(init.headers).toMatchObject({ "X-Shop-Id": "moth", Authorization: "Bearer k" });
    expect(JSON.parse(init.body)).toEqual({ op: "helper.status", args: {} });
  });

  it("never throws: an unreachable platform is a plain answer", async () => {
    const helper = make(vi.fn(async () => { throw new Error("socket"); }));
    expect(await helper.status()).toMatchObject({ available: false });
    expect(await helper.ask({})).toMatchObject({ ok: false, code: "unreached" });
    expect((await helper.set({ on: true })).error).toMatch(/couldn't be reached/);
  });

  it("keeps the platform's words for a refused change, not for a broken server", async () => {
    expect((await make(async () => answer(400, { message: "Choose a monthly limit from $1 to $100." })).set({ limitCents: 1 })).error).toBe("Choose a monthly limit from $1 to $100.");
    expect((await make(async () => answer(500, { message: "stack trace" })).set({ on: true })).error).not.toContain("stack");
  });
});
