import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { POLICY_KEYS } from "../features/site/policyPages";
import { STARTER_POLICY_NOTE, starterFacts, starterPolicy, withStarter } from "./starterPolicies";

const settings = {
  info: { name: "Inkwell Press", email: "hello@inkwell.example" },
  location: { street: "12 Paper Lane", city: "Halifax", state: "Nova Scotia", zip: "B3H 1A1", country: "Canada" },
  design: { copy: { seoReturnDays: "14" } },
};

describe("starter policy wording", () => {
  it("fills every policy with the shop's details and leaves no placeholder", () => {
    const f = starterFacts(settings);
    expect(f).toEqual({ name: "Inkwell Press", address: "12 Paper Lane, Halifax, Nova Scotia B3H 1A1, Canada", email: "hello@inkwell.example", returnDays: 14, law: "Nova Scotia" });
    for (const k of POLICY_KEYS) {
      const text = starterPolicy(k, f);
      expect(text, k).toMatch(/Inkwell Press/);
      expect(text, k).not.toMatch(/[{}[\]]|undefined|null|NaN|\b(TODO|XXX)\b/);
    }
    expect(starterPolicy("returns", f)).toMatch(/within 14 days of delivery/);
    expect(starterPolicy("privacy", f)).toMatch(/12 Paper Lane/);
    // Terms of sale (legal review, 8 December 2026): the shop's own law, a cap at the order's price, consumer rights kept.
    expect(starterPolicy("terms", f)).toMatch(/follow the law of Nova Scotia/);
    expect(starterPolicy("terms", f)).toMatch(/limited to what you paid for it/);
    expect(starterPolicy("terms", f)).toMatch(/rights consumer law gives you/);
    // The optional accessibility statement promises a target and a way to get help, never full conformance.
    const a11y = starterPolicy("accessibility", f);
    expect(a11y).toMatch(/WCAG\) 2\.1 at level AA/);
    expect(a11y).toMatch(/write to us at hello@inkwell\.example/);
    expect(a11y).not.toMatch(/fully (accessible|conform)/i);
    expect(starterPolicy("accessibility", starterFacts({}))).toMatch(/^We want everyone/);
  });

  it("says no returns after shipping when the shop has no returns window, and copes with missing details", () => {
    const f = starterFacts({});
    expect(f).toEqual({ name: "", address: "", email: "", returnDays: 0 });
    expect(starterPolicy("returns", f)).toMatch(/We don't take change-of-mind returns once an order has shipped, except where the law/);
    // Never a flat "no returns": the EU/UK 14-day right and local consumer law are kept (legal review, 3 November 2026).
    for (const days of [0, 30]) {
      const text = starterPolicy("returns", { ...f, returnDays: days });
      expect(text).toMatch(/European Union or the United Kingdom, you can cancel within 14 days of delivery/);
      expect(text).toMatch(/None of this limits the rights consumer law gives you/);
      expect(text).not.toMatch(/non-refundable|can't be returned\./);
    }
    for (const k of POLICY_KEYS) expect(starterPolicy(k, f), k).not.toMatch(/[{}[\]]|undefined|null|NaN|\(\)|, ,|\s\./);
    expect(starterFacts({ design: { copy: { seoReturnDays: "nonsense" } } }).returnDays).toBe(0);
  });

  it("never overwrites saved text", () => {
    const f = starterFacts(settings);
    expect(withStarter("Our own words.", "terms", f)).toBe("Our own words.");
    expect(withStarter("  \n", "terms", f)).toBe(starterPolicy("terms", f));
    expect(withStarter(undefined, "shipping", f)).toBe(starterPolicy("shipping", f));
  });

  it("is offered only for an empty policy and marked as not legal advice", () => {
    const src = readFileSync(new URL("./ShopSettings.tsx", import.meta.url), "utf8");
    expect(STARTER_POLICY_NOTE).toBe("A starting point, not legal advice.");
    expect(src).toMatch(/\{!text\.trim\(\) && \([\s\S]{0,800}Start from our wording/);
    expect(src).toMatch(/withStarter\(prev\?\.policies\?\.\[k\]/);
  });
});

describe("starter wording for a shop that sells something other than books (plan 10.7)", () => {
  const facts = { name: "Loom", address: "", email: "hi@example.com", returnDays: 14 };
  it("reads product, not book, and offers a size swap", () => {
    const text = starterPolicy("returns", { ...facts, sells: "clothing" });
    expect(text).toContain("send a product back");
    expect(text).not.toMatch(/\bbook\b/i);
    expect(text).toMatch(/different size or colour/);
    expect(starterPolicy("shipping", { ...facts, sells: "jewelry" })).toContain("Digital products");
  });
  it("leaves a books shop, a skipped answer and an unknown answer as they are", () => {
    const books = starterPolicy("returns", facts);
    for (const sells of ["books", "zines", "mix", null, "unknown"]) expect(starterPolicy("returns", { ...facts, sells })).toBe(books);
    expect(books).toContain("send a book back");
  });

  it("names the company that takes the shop's cards: Square for a Square shop, Stripe otherwise", () => {
    const facts = starterFacts({ info: { name: "Moth Press" } }, "books", "Square");
    expect(starterPolicy("privacy", facts)).toContain("Payments are processed by Square");
    expect(starterPolicy("accessibility", facts)).toContain("Square's own secure page");
    expect(starterPolicy("accessibility", facts)).not.toMatch(/Stripe/);
    const plain = starterFacts({ info: { name: "Moth Press" } }, "books");
    expect(starterPolicy("privacy", plain)).toContain("Payments are processed by Stripe");
    expect(starterPolicy("accessibility", plain)).toContain("Checkout is run by Stripe");
  });
});
