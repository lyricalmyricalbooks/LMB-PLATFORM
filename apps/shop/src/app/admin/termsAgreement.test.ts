import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/firebase", () => ({ auth: { currentUser: null } }));
const { agreeToTerms, parseStanding, readTermsStanding, termsCheck, termsPage, AGREE_TERMS_TAB, TERMS_CHECK } = await import("./termsAgreement");
const { launchReadiness } = await import("./launchReadiness");
const { openBlockers } = await import("./firstWeek");

const PLAN = { hub: "https://lmb-platform-prod.web.app/api/shop-billing", shopId: "moth-press" };
const standing = (over: Record<string, unknown> = {}) => ({ current: "2026-12-08", agreed: true, agreedAt: "2026-12-08T10:00:00Z", earlier: null, promised: true, needsAgreement: false, ...over });

describe("agreeing to Colophon's terms before opening", () => {
  it("blocks Open your shop until the owner agrees, and says when the terms have changed", () => {
    expect(termsCheck(standing({ needsAgreement: true, promised: false }))).toMatchObject({ id: TERMS_CHECK, status: "block", label: "Agree to Colophon's terms", tab: AGREE_TERMS_TAB, action: "Read and agree" });
    expect(termsCheck(standing({ agreed: false, earlier: "2026-11-24", needsAgreement: true }))).toMatchObject({ status: "block", label: "Colophon's terms have changed" });
    expect(termsCheck(standing())).toMatchObject({ status: "ok", action: "Read the terms" });
  });

  it("asks nothing of a shop not on a plan, and only warns when it couldn't be read", () => {
    expect(termsCheck(undefined)).toBeNull();
    expect(termsCheck(null)).toMatchObject({ status: "warn" });
  });

  it("is one of Ready to sell's blocks", () => {
    const items = launchReadiness({ settings: {}, books: [], shippingProfiles: [], emailLog: [], orders: [], platformCards: null, terms: standing({ needsAgreement: true }) as any });
    expect(openBlockers(items).map(i => i.id)).toContain(TERMS_CHECK);
    const none = launchReadiness({ settings: {}, books: [], shippingProfiles: [], emailLog: [], orders: [], platformCards: null });
    expect(none.some(i => i.id === TERMS_CHECK)).toBe(false);
  });

  it("never trusts a broken answer to open the shop", () => {
    expect(parseStanding(null)).toBeNull();
    expect(parseStanding({ current: "2026-12-08" })!.needsAgreement).toBe(true);
    expect(parseStanding({ current: "2026-12-08", needsAgreement: "no" })!.needsAgreement).toBe(true);
  });

  it("reads and records through the owner's own sign-in, with the version shown and the promise ticked", async () => {
    const call = vi.fn(async (_plan: any, name: string) => ({ terms: name === "terms" ? standing({ needsAgreement: true }) : standing() })) as any;
    expect(await readTermsStanding(null, call)).toBeUndefined();
    expect((await readTermsStanding(PLAN as any, call))!.needsAgreement).toBe(true);
    expect((await agreeToTerms(PLAN as any, "2026-12-08", call)).needsAgreement).toBe(false);
    expect(call).toHaveBeenLastCalledWith(PLAN, "agree-terms", { version: "2026-12-08", promise: true });
    await expect(readTermsStanding(PLAN as any, (async () => ({})) as any)).rejects.toThrow();
  });

  it("links to the platform's own terms page", () => {
    expect(termsPage(PLAN.hub)).toBe("https://lmb-platform-prod.web.app/terms/");
    expect(termsPage("http://evil.example/x")).toBe("https://lmb-platform-prod.web.app/terms/");
  });
});
