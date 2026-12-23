import { describe, it, expect } from "vitest";
import { launchReadiness, readinessProgress, readinessSummary } from "./launchReadiness";

const goodSettings = {
  payments: { testMode: false, stripe: { connected: true, publicKey: "pk_live_" + "a".repeat(24), secretKeyStored: true } },
  policies: { shipping: "x", returns: "x", privacy: "x", terms: "x" },
  taxes: { rates: [{ country: "CA", rate: 13 }] },
  location: { street: "1 Main St", city: "Toronto", state: "ON", country: "Canada" },
};
const goodBook = { title: "A", status: "published", retailPrice: 20, photos: [{ url: "u" }], description: "d" };
const status = (items: any[], id: string) => items.find(i => i.id === id)?.status;

describe("launchReadiness", () => {
  it("does not confuse configuration with production evidence", () => {
    const items = launchReadiness({ settings: goodSettings, books: [goodBook], shippingProfiles: [{}], emailLog: [{ status: "sent" }], orders: [{ paymentStatus: "paid" }] });
    expect(status(items, "email")).toBe("warn");
    expect(status(items, "first-sale")).toBe("warn");
    expect(status(items, "deployment")).toBe("warn");
    expect(readinessSummary(items)).not.toBe("ok");
  });

  it("flags the launch blockers", () => {
    const items = launchReadiness({ settings: { payments: {} }, books: [], shippingProfiles: [], emailLog: [{ status: "failed", error: "bad key" }], orders: [{ paymentStatus: "paid", isTest: true }] });
    expect(status(items, "payments")).toBe("block");
    expect(status(items, "books")).toBe("block");
    expect(status(items, "email")).toBe("block");
    expect(status(items, "shipping")).toBe("block");
    expect(status(items, "policies")).toBe("block"); // the four policy pages are required to open (legal review, 3 Nov 2026)
    expect(status(items, "first-sale")).toBe("warn");
    expect(status(items, "tax")).toBe("warn");
    expect(readinessSummary(items)).toBe("block");
  });

  it("treats switched-off tax collection as a decision, not a gap", () => {
    const settings = { ...goodSettings, taxes: { rates: [{ country: "Canada", region: "Ontario", rate: 13 }], collect: false } };
    const items = launchReadiness({ settings, books: [goodBook], shippingProfiles: [{}], emailLog: [], orders: [] });
    expect(status(items, "tax")).toBe("ok");
    expect(items.find(i => i.id === "taxGaps")).toBeUndefined();
  });

  it("names incomplete books and ignores drafts", () => {
    const items = launchReadiness({ settings: goodSettings, books: [goodBook, { title: "No price", retailPrice: 0, photos: [{}], description: "d" }, { title: "Draft", status: "draft" }], shippingProfiles: [{}], emailLog: [{ status: "sent" }], orders: [] });
    const books = items.find(i => i.id === "books")!;
    expect(books.status).toBe("warn");
    expect(books.detail).toBe("No price");
  });

  it("warns in sandbox mode; a missing test secret key blocks (no fallback in test mode)", () => {
    const items = launchReadiness({ settings: { ...goodSettings, payments: { testMode: true, stripe: { connected: true, testPublicKey: "pk_test_" + "a".repeat(24) } } }, books: [goodBook], shippingProfiles: [{}], emailLog: [{ status: "sent" }], orders: [] });
    expect(status(items, "payments")).toBe("warn");
    expect(status(items, "stripe-secret")).toBe("block");
  });
  it("only warns when live mode has no secret key here (the Functions secret may cover it)", () => {
    const items = launchReadiness({ settings: { ...goodSettings, payments: { stripe: { connected: true, publicKey: "pk_live_" + "a".repeat(24) } } }, books: [goodBook], shippingProfiles: [{}], emailLog: [{ status: "sent" }], orders: [] });
    expect(status(items, "stripe-secret")).toBe("warn");
  });
});

describe("readinessProgress", () => {
  it("counts green checks and lists the open ones, blocking first", () => {
    const items = launchReadiness({ settings: { ...goodSettings, policies: {} }, books: [goodBook], shippingProfiles: [], emailLog: [{ status: "failed", error: "x" }], orders: [] });
    const p = readinessProgress(items);
    expect(p.total).toBe(items.length);
    expect(p.done + p.open.length).toBe(p.total);
    expect(p.completed.every(i => i.status === "ok")).toBe(true);
    expect(p.open[0].status).toBe("block");
    expect(p.open.map(i => i.id)).toEqual(expect.arrayContaining(["shipping", "policies", "email", "first-sale"]));
  });
  it("is complete when everything is green", () => {
    const items = launchReadiness({ settings: goodSettings, books: [goodBook], shippingProfiles: [{}], emailLog: [{ status: "sent" }], orders: [{ paymentStatus: "paid" }] });
    expect(readinessProgress(items).open.map(i => i.id)).toContain("deployment");
  });
});

describe("launch readiness: test-only email sender", () => {
  it("does not call Resend's onboarding sender 'working'", () => {
    const items = launchReadiness({ settings: {}, books: [], shippingProfiles: [], orders: [], emailLog: [{ status: "sent", from: "onboarding@resend.dev" }] });
    const email = items.find(i => i.id === "email")!;
    expect(email.status).toBe("block");
    expect(email.label).toMatch(/only reach you/);
  });
  it("reads past a Gmail→backup 'fallback' row to the real outcome", () => {
    const fallback = { status: "fallback", error: "Gmail SMTP rejected the send" };
    const sandbox = launchReadiness({ settings: {}, books: [], shippingProfiles: [], orders: [], emailLog: [fallback, { status: "sent", from: "onboarding@resend.dev" }] });
    expect(sandbox.find(i => i.id === "email")!.label).toMatch(/only reach you/);
    const ok = launchReadiness({ settings: {}, books: [], shippingProfiles: [], orders: [], emailLog: [fallback, { status: "sent", from: "shop@example.com" }] });
    expect(ok.find(i => i.id === "email")!.status).not.toBe("block");
  });
});

import { uncoveredTaxRegions } from "../features/site/taxRate";
describe("uncoveredTaxRegions", () => {
  it("lists provinces with no rate when only some are set", () => {
    const gaps = uncoveredTaxRegions([{ country: "Canada", region: "ON", rate: 13 } as any]);
    expect(gaps[0].country).toBe("Canada");
    expect(gaps[0].regions).toContain("Alberta");
    expect(gaps[0].regions).not.toContain("Ontario");
  });
  it("treats a country-wide rate as covering every province", () => {
    expect(uncoveredTaxRegions([{ country: "CA", region: "", rate: 5 } as any])).toEqual([]);
  });
});

describe("readiness evidence boundaries", () => {
  const input = { settings: goodSettings, books: [goodBook], shippingProfiles: [{ id: "p", zones: [] }], emailLog: [{ status: "sent", from: "shop@example.com" }], orders: [{ paymentStatus: "paid" }] };
  it("blocks a profile without zones and explains provider acceptance", () => {
    const rows = launchReadiness(input);
    expect(status(rows, "shipping")).toBe("block");
    expect(rows.find(i => i.id === "email")?.detail).toMatch(/accept|inbox/i);
    expect(rows.find(i => i.id === "first-sale")?.detail).not.toMatch(/all worked/);
  });
  it("reviews contributor, edition and likely test titles without editing catalog data", () => {
    const book = { ...goodBook, title: "Test book" };
    const original = JSON.stringify(book);
    const rows = launchReadiness({ ...input, books: [book] });
    expect(status(rows, "catalog-metadata")).toBe("warn");
    expect(status(rows, "catalog-test-content")).toBe("warn");
    expect(JSON.stringify(book)).toBe(original);
  });
  it("treats an email waiting to retry as not sent, and ignores ones the owner stopped", () => {
    const base = { settings: goodSettings, books: [goodBook], shippingProfiles: [{}], orders: [] };
    expect(status(launchReadiness({ ...base, emailLog: [{ status: "queued", error: "Gmail refused" }] }), "email")).toBe("block");
    expect(status(launchReadiness({ ...base, emailLog: [{ status: "cancelled" }, { status: "failed" }] }), "email")).toBe("block");
    expect(status(launchReadiness({ ...base, emailLog: [{ status: "cancelled" }, { status: "sent" }] }), "email")).toBe("warn");
  });
});

describe("launchReadiness on a shop whose cards go through Colophon (plan 2.10)", () => {
  const platformSettings = { ...goodSettings, payments: { testMode: false } };
  const base = { settings: platformSettings, books: [goodBook], shippingProfiles: [{}], emailLog: [{ status: "sent" }], orders: [] };

  it("asks for the card account to be connected instead of keys, and drops the deployment rows", () => {
    const notConnected = launchReadiness({ ...base, platformCards: "square", platformAccount: { provider: "square", connected: false } });
    expect(status(notConnected, "card-account")).toBe("block");
    expect(notConnected.find(i => i.id === "card-account")?.action).toBe("Connect Square");
    expect(status(notConnected, "payments")).toBe("ok");
    expect(status(notConnected, "stripe-secret")).toBeUndefined();
    expect(status(notConnected, "deployment")).toBeUndefined();
    expect(status(notConnected, "hosting")).toBeUndefined();
  });

  it("is green once the account takes cards; a Stripe account still finishing sign-up blocks", () => {
    const ready = launchReadiness({ ...base, platformCards: "square", platformAccount: { provider: "square", connected: true, chargesEnabled: true } });
    expect(status(ready, "card-account")).toBe("ok");
    const stripe = launchReadiness({ ...base, platformCards: "stripe", platformAccount: { provider: "stripe", detailsSubmitted: true, chargesEnabled: false } });
    expect(stripe.find(i => i.id === "card-account")?.label).toMatch(/can't take cards yet/);
    expect(status(launchReadiness({ ...base, platformCards: "stripe", platformAccount: null }), "card-account")).toBe("warn");
  });

  it("never shows a platform shop a deployment, hosting or console-link row, whatever its card account says (plan 7.1)", () => {
    const accounts = [undefined, null, { provider: "square", connected: false }, { provider: "stripe", detailsSubmitted: true, chargesEnabled: true }] as const;
    for (const platformCards of ["stripe", "square"] as const) {
      for (const platformAccount of accounts) {
        for (const settings of [platformSettings, { ...platformSettings, payments: { testMode: true } }, {}]) {
          const items = launchReadiness({ ...base, settings, platformCards, platformAccount: platformAccount as any });
          const where = `${platformCards} ${JSON.stringify(platformAccount)} ${JSON.stringify(settings.payments)}`;
          expect(items.map(i => i.id), where).not.toEqual(expect.arrayContaining(["deployment"]));
          expect(items.map(i => i.id), where).not.toEqual(expect.arrayContaining(["hosting"]));
          expect(items.filter(i => i.href), where).toEqual([]);
          expect(items.map(i => `${i.label} ${i.detail} ${i.action}`).join(" "), where).not.toMatch(/firebase|github|deploy|console/i);
        }
      }
    }
  });

  it("says what Stripe still needs with its deadline, blocks when it is past due, and ticks once cards and payouts work", () => {
    const deadline = "2026-11-12T17:00:00.000Z";
    const card = (account: object) => launchReadiness({ ...base, platformCards: "stripe", platformAccount: { provider: "stripe", detailsSubmitted: true, ...account } }).find(i => i.id === "card-account")!;
    // Due: cards work, payouts don't yet.
    const due = card({ chargesEnabled: true, payoutsEnabled: false, needs: [{ words: "your bank details", pastDue: false }], deadline });
    expect(due.status).toBe("warn");
    expect(due.detail).toMatch(/^Stripe needs your bank details by 1[23] November\. Press Continue with Stripe in Payments\.$/);
    expect(due.action).toBe("Continue with Stripe");
    // Past due: Stripe has paused something.
    const late = card({ chargesEnabled: false, payoutsEnabled: false, pastDue: true, needs: [{ words: "your bank details", pastDue: true }, { words: "your date of birth", pastDue: false }], deadline });
    expect(late.status).toBe("block");
    expect(late.label).toBe("Stripe has paused your payments");
    expect(late.detail).toMatch(/^Stripe needs your bank details now\. The deadline has passed.*It also needs your date of birth by 1[23] November\./);
    // Done.
    const done = card({ chargesEnabled: true, payoutsEnabled: true, needs: [], deadline: null });
    expect(done.status).toBe("ok");
    expect(done.detail).toBe("Payouts go to your own Stripe account.");
  });

  it("can turn fully green: sent emails and a practice order count, so the press isn't left with a check it can never pass", () => {
    const ready = { ...base, platformCards: "stripe" as const, platformAccount: { provider: "stripe" as const, detailsSubmitted: true, chargesEnabled: true, payoutsEnabled: true } };
    const before = launchReadiness({ ...ready, emailLog: [] });
    expect(before.find(i => i.id === "email")).toMatchObject({ status: "warn", label: "No emails sent yet", tab: "payments" });
    expect(before.find(i => i.id === "first-sale")).toMatchObject({ status: "warn", label: "Try a practice order", tab: "payments" });
    const practised = launchReadiness({ ...ready, orders: [{ isTest: true, paymentStatus: "refunded" }] });
    expect(practised.find(i => i.id === "email")).toMatchObject({ status: "ok", label: "Emails are going out" });
    expect(practised.find(i => i.id === "first-sale")).toMatchObject({ status: "ok", label: "Checkout works" });
    expect(practised.find(i => i.id === "first-sale")!.detail).toMatch(/practice order/);
    // A failed email still blocks, as on any shop.
    expect(status(launchReadiness({ ...ready, emailLog: [{ status: "failed", error: "Refused" }] }), "email")).toBe("block");
  });

  it("a shop on its own keys is unchanged", () => {
    const own = launchReadiness({ ...base, settings: goodSettings, platformCards: null });
    expect(status(own, "card-account")).toBeUndefined();
    expect(status(own, "deployment")).toBe("warn");
  });
});

describe("launchReadiness sign-in (two-step and backup codes)", () => {
  const base = { settings: {}, books: [], shippingProfiles: [], emailLog: [], orders: [] };
  it("recommends two-step, then backup codes, and never blocks opening", () => {
    const row = (signIn: any) => launchReadiness({ ...base, signIn }).find(i => i.id === "sign-in");
    expect(row(undefined)).toBeUndefined();
    expect(row(null)).toBeUndefined();
    expect(row({ twoStep: false, codesLeft: null })).toMatchObject({ status: "warn", label: "Two-step sign-in is off", tab: "security" });
    expect(row({ twoStep: true, codesLeft: 0 })).toMatchObject({ status: "warn", label: "No backup codes saved" });
    expect(row({ twoStep: true, codesLeft: 10 })).toMatchObject({ status: "ok", detail: "Two-step sign-in is on, with 10 backup codes left." });
    expect(row({ twoStep: true, codesLeft: null })!.status).toBe("ok");
  });
});

describe("launchReadiness postal address", () => {
  it("blocks while no postal address is saved, and passes once one is", () => {
    const base = { books: [], shippingProfiles: [], emailLog: [], orders: [] };
    expect(status(launchReadiness({ settings: {}, ...base }), "mailing-address")).toBe("block");
    expect(status(launchReadiness({ settings: { location: { street: "  " } }, ...base }), "mailing-address")).toBe("block");
    expect(status(launchReadiness({ settings: { location: { city: "Toronto" } }, ...base }), "mailing-address")).toBe("ok");
  });
});

describe("proof that checkout works", () => {
  it("never takes a past order brought over from an old shop as a sale made here", () => {
    const row = (orders: any[]) => launchReadiness({ settings: {}, books: [], shippingProfiles: [], orders, emailLog: [] }).find((i) => i.id === "first-sale")!.label;
    const paid = { id: "o", paymentStatus: "paid", total: 10, createdAt: "2026-12-01T00:00:00Z" };
    expect(row([{ ...paid, source: "import" }])).toBe(row([]));
    expect(row([paid])).not.toBe(row([]));
  });
});
