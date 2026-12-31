// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { Frozen, limited, within, workThrough } from "./frozenPage.mjs";

const never = () => new Promise(() => {});

describe("a page that stops answering", () => {
  it("is named instead of waited for", async () => {
    await expect(within(never, "the home page", 20)).rejects.toThrow(/stopped answering .* at the home page/);
    await expect(within(async () => 7, "x", 20)).resolves.toBe(7);
    await expect(within(async () => { throw new TypeError("real fault"); }, "x", 20)).rejects.toThrow(TypeError);
  });

  it("has a limit on every step, buttons and keys included, and nothing can hide it", async () => {
    const close = vi.fn(async () => {});
    const button = { evaluate: never, count: never, page: () => page };
    const page: any = { url: () => "http://x/shop", evaluate: async () => 7, locator: () => button, keyboard: { press: never }, on: () => page };
    const context = limited({ newPage: async () => page, close } as any, 20) as any;
    const open = await context.newPage();
    expect(await open.evaluate("1 + 1")).toBe(7);
    expect(await open.on("pageerror").evaluate("1 + 1")).toBe(7);
    await open.locator("b").count().catch(() => {}); // a script that shrugs off a failed step
    await expect(open.evaluate("1 + 1")).rejects.toThrow(/at \/shop: count/);
    await expect(open.keyboard.press("Tab")).rejects.toBeInstanceOf(Frozen);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("hands Playwright its own page back when a step is given one", async () => {
    const button = { evaluate: async () => 1 };
    const page = { evaluate: vi.fn(async () => 1), locator: () => button };
    const open = await (limited({ newPage: async () => page, close: never } as any, 20) as any).newPage();
    await open.evaluate("x", open.locator("b"));
    expect((page.evaluate.mock.calls as any)[0][1]).toBe(button);
  });

  it("is opened once more; frozen twice, or any other fault, fails", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const tries: string[] = [];
    await workThrough(["a", "b"], (j: string) => j, async (j: string) => { tries.push(j); if (j === "a" && tries.length === 1) throw new Frozen("froze"); });
    expect(tries).toEqual(["a", "b", "a"]);
    await expect(workThrough(["a"], (j: string) => j, async () => { throw new Frozen("froze"); })).rejects.toBeInstanceOf(Frozen);
    const once = vi.fn(async () => { throw new Error("broken"); });
    await expect(workThrough(["a"], (j: string) => j, once)).rejects.toThrow("broken");
    expect(once).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
