// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
const sent = vi.hoisted(() => ({ list: [] as any[], consent: false }));
vi.mock("./functionsBase", () => ({ functionFetch: async (_: string, init: any) => { sent.list.push(JSON.parse(init.body)); return new Response("{}"); } }));
vi.mock("./consent", async (real) => ({ ...(await real<object>()), consentAllows: () => sent.consent }));

const fresh = async () => { vi.resetModules(); return { tap: await import("./linkPageTap"), source: await import("./visitSource") }; };
beforeEach(() => { sent.list = []; sent.consent = false; localStorage.clear(); sessionStorage.clear(); });

describe("the link page's counts", () => {
  it("counts one visit and every tap, and keeps nothing on the device without a yes", async () => {
    const { tap } = await fresh();
    tap.countLinkVisit(); tap.countLinkVisit(); tap.countLinkTap("services-1");
    expect(sent.list.map((b) => b.kind)).toEqual(["visit", "tap"]);
    expect(tap.tappedLink()).toEqual({ linkTap: { card: "services-1", place: "direct" } });
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });
  it("credits an order to the card once statistics are allowed", async () => {
    sent.consent = true;
    const { tap, source } = await fresh();
    tap.countLinkTap("top-1");
    expect(source.cleanAcquisition(localStorage.getItem(source.VISIT_SOURCE_KEY))).toMatchObject({ source: "link_page", landingPage: "/links", content: "top-1" });
  });
  it("knows where the visit came from", async () => {
    const { tap } = await fresh();
    expect(tap.visitPlace("https://shop.example/links?utm_source=ig", "")).toBe("instagram");
    expect(tap.visitPlace("https://shop.example/links", "https://l.instagram.com/")).toBe("instagram");
    expect(tap.visitPlace("https://shop.example/links?from=qr", "")).toBe("qr");
    expect(tap.visitPlace("https://shop.example/links", "https://blog.example/")).toBe("other");
    expect(tap.visitPlace("https://shop.example/links", "")).toBe("direct");
  });
});
