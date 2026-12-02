import { describe, expect, it } from "vitest";
import { APP_BLOCK_HEIGHT, appBlockSrc, cleanAppBlocks } from "./appBlocks";

describe("app blocks (plan phase 4.5)", () => {
  it("keeps only blocks with an app id, a name and an https address, once each, heights within bounds", () => {
    const blocks = cleanAppBlocks([
      { appId: "app_0123456789abcdef", appName: "Kind Words", name: "Reviews", address: "https://tools.example/b", height: 5000 },
      { appId: "app_0123456789abcdef", name: "Again", address: "https://tools.example/c" },
      { appId: "app_fedcba9876543210", name: "Plain", address: "http://tools.example/b" },
      { appId: "nope", name: "Bad id", address: "https://tools.example/b" },
      { appId: "app_aaaaaaaaaaaaaaaa", name: "", address: "https://tools.example/b" },
      { appId: "app_bbbbbbbbbbbbbbbb", name: "Finder", address: "https://user:pw@tools.example/b" },
      { appId: "app_cccccccccccccccc", name: "Size finder", address: "https://fit.example/f" },
      "junk",
    ]);
    expect(blocks).toEqual([
      { appId: "app_0123456789abcdef", appName: "Kind Words", name: "Reviews", address: "https://tools.example/b", height: APP_BLOCK_HEIGHT.max },
      { appId: "app_cccccccccccccccc", appName: "Size finder", name: "Size finder", address: "https://fit.example/f", height: APP_BLOCK_HEIGHT.fallback },
    ]);
    expect(cleanAppBlocks(null)).toEqual([]);
  });
  it("adds the shop, and the product on a product page, keeping the app's own query", () => {
    const [block] = cleanAppBlocks([{ appId: "app_0123456789abcdef", name: "Reviews", address: "https://tools.example/b?v=2" }]);
    expect(appBlockSrc(block, "moth-press")).toBe("https://tools.example/b?v=2&shop=moth-press");
    expect(appBlockSrc(block, "moth-press", "fig candle")).toBe("https://tools.example/b?v=2&shop=moth-press&product=fig+candle");
  });
});
