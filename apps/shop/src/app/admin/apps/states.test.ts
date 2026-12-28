import { describe, expect, it, vi } from "vitest";
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
const { ago, appStates, asListed, otherApps, connectionWords, googleState, needsOwner } = await import("./states");
const { APP_IDS } = await import("./appIds");
const { CATALOG, SUGGEST_ORDER } = await import("./catalog");

const ready = <T,>(value: T) => ({ state: "ready" as const, value });
const base = { google: { google: null, sheets: null }, ids: ready({ clarity: "", facebook: "1", pinterest: "", tiktok: "" }), quickbooks: null, parcels: true, stockroom: true };
const own = (id: string) => ({ appId: `app_${id}`, own: id }) as any;

describe("how each app is doing", () => {
  it("shows Chit Chats and Mailchimp as connected once the platform says so", () => {
    const s = appStates({ ...base, platform: ready({ store: [own("chitchats"), own("mailchimp")], installed: [own("chitchats"), own("mailchimp")], connections: { chitchats: { state: "working", counts: "orders" }, mailchimp: { state: "choose", counts: "readers" } } as any }) });
    expect(s.chitchats?.status).toBe("working");
    expect(s.mailchimp?.status).toBe("choose");
    expect(needsOwner(s.mailchimp)).toBe(true);
    expect(s.facebook?.status).toBe("working");
    expect(s.clarity?.status).toBe("off");
  });
  it("asks the owner to finish an app that was added but never connected", () => {
    const s = appStates({ ...base, platform: ready({ store: [own("chitchats")], installed: [own("chitchats")], connections: { chitchats: { state: "off" } } as any }) });
    expect(s.chitchats).toMatchObject({ status: "fix", words: "One more step: finish connecting" });
  });
  it("offers a pasted app only when the platform can connect it, and parcels only to shops that post things", () => {
    const platform = (connections: any) => ready({ store: [own("chitchats")], installed: [], connections });
    expect(appStates({ ...base, platform: platform({}) }).klaviyo).toBeUndefined();
    expect(appStates({ ...base, platform: platform({ klaviyo: { state: "off" } }) }).klaviyo?.status).toBe("off");
    expect(appStates({ ...base, parcels: false, platform: platform({}) }).chitchats).toBeUndefined();
  });
  it("keeps Zapier by address and Colophon's own app inside Zapier apart", () => {
    const zap = (over: any) => appStates({ ...base, platform: ready({ store: [], installed: [], connections: { zapier: { state: "off" } } as any, ...over }) }).zapier;
    const entry = CATALOG.find((a) => a.id === "zapier")!;
    expect(asListed(entry, zap({})).connect).toBe("paste");
    expect(asListed(entry, zap({ store: [own("zapier")] }))).toMatchObject({ connect: "page", steps: entry.listed });
    expect(zap({ installed: [own("zapier")] })).toMatchObject({ status: "working", words: "Your Zaps can use your shop" });
    const byAddress = zap({ store: [own("zapier")], connections: { zapier: { state: "working", counts: "orders", count: 2 } } });
    expect(asListed(entry, byAddress).connect).toBe("paste");
    expect(otherApps([own("zaps"), own("slack"), { appId: "app_x" }]).map((a: any) => a.appId)).toEqual(["app_x"]);
  });
  it("reads Shippo from the shop's own record, only for shops that send parcels", () => {
    const platform = { state: "failed" as const, off: true };
    const s = (value: any, parcels = true) => appStates({ ...base, parcels, platform, shippo: ready(value) }).shippo;
    expect(s({ connected: false })).toMatchObject({ status: "off" });
    expect(s({ connected: true, practice: true })?.words).toMatch(/no real postage/);
    expect(s({ connected: true, available: true })?.connection?.signIn).toBe(true);
    expect(s({ connected: true }, false)).toBeUndefined();
  });
  it("reads Google: off, on, and needing a new sign-in", () => {
    expect(googleState("ready", { enabled: true, connected: false } as any).google?.status).toBe("off");
    const on = { enabled: true, connected: true, extrasChosen: ["drive"], sheet: { url: "https://docs.google.com/x" } } as any;
    expect(googleState("ready", on).sheets?.status).toBe("working");
    expect(googleState("ready", { ...on, needsReconnect: true }).google?.status).toBe("fix");
    expect(googleState("ready", { enabled: false } as any).google).toBeNull();
  });
  it("says it in plain words", () => {
    const now = Date.parse("2026-12-23T12:00:00Z");
    expect(ago("2026-12-23T11:48:00Z", now)).toBe("12 minutes ago");
    expect(ago("2026-12-22T11:00:00Z", now)).toBe("yesterday");
    expect(ago(null)).toBe("");
    expect(connectionWords({ state: "working", counts: "orders", count: 1 } as any)).toBe("1 order");
  });
});

describe("the catalog", () => {
  it("has one entry per app id, each with three steps and what it never gets", () => {
    expect(CATALOG.map((a) => a.id).sort()).toEqual([...APP_IDS].sort());
    for (const a of CATALOG) {
      expect(a.flow, a.id).toHaveLength(3);
      expect(a.gets.length && a.never.length, a.id).toBeTruthy();
      expect(a.cost, a.id).toBeTruthy();
      for (const s of a.steps) if (s.open) expect(s.open.url, a.id).toMatch(/^https:\/\//);
      if (a.connect === "paste") expect(a.fields?.length, a.id).toBeTruthy();
    }
  });
  it("suggests only apps with words to suggest them by", () => {
    for (const id of SUGGEST_ORDER) expect(CATALOG.find((a) => a.id === id)?.pitch, id).toBeTruthy();
  });
});
