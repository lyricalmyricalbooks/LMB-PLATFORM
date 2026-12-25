// The server's side of the control room's feature switches: a feature that is off starts nothing new and sends no email,
// and one that can't be asked about stays on.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const { shopHas, withoutFeatureEmails, FEATURE_EMAILS } = require("./featureGate");
const { FEATURE_SWITCHES } = require("./shared/featureSwitches");
const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readdirSync(here).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js")).map((f) => fs.readFileSync(path.join(here, f), "utf8")).join("\n");
const db = (data) => ({ collection: () => ({ doc: () => ({ get: async () => { if (data === null) throw new Error("offline"); return { exists: true, data: () => data }; } }) }) });

describe("features the control room has off", () => {
  it("are off for the server, all of them together, and on when it can't ask", async () => {
    expect(await shopHas(db({ featuresOff: ["reviews"] }), "reviews")).toBe(false);
    expect(await shopHas(db({ featuresOff: ["reviews"] }), "discounts", "reviews")).toBe(false);
    expect(await shopHas(db({ featuresOff: ["reviews"] }), "discounts")).toBe(true);
    expect(await shopHas(db({}), "reviews")).toBe(true);
    expect(await shopHas(db(null), "reviews")).toBe(true);
  });
  it("send none of their emails, whatever the owner chose, and leave the rest alone", () => {
    const saved = { review_request: { enabled: true, subject: "Hi" }, order_confirmation: { enabled: true } };
    const next = withoutFeatureEmails(saved, { featuresOff: ["reviews"] });
    expect(next.review_request).toEqual({ enabled: false, subject: "Hi" });
    expect(next.order_confirmation).toEqual({ enabled: true });
    expect(saved.review_request.enabled).toBe(true);
  });
  it("name emails the server really sends", () => {
    for (const key of Object.values(FEATURE_EMAILS).flat()) expect(source, key).toMatch(new RegExp(`\\b${key}: \\{`));
  });
  it("are each stopped by name when neither a page nor the website would stop them", () => {
    const asked = new Set([...source.matchAll(/(?:shopHas\(db|featureOn\(\w+(?:\.exists \? \w+\.data\(\) : null)?), "(\w+)"/g)].map((m) => m[1]));
    for (const id of ["paylinks", "giftcards", "backinstock", "launches", "discounts", "pickthree", "newsletter", "friend", "reviews", "social", "rules", "questions", "points"]) expect(asked.has(id), id).toBe(true);
    for (const [id, one] of Object.entries(FEATURE_SWITCHES)) if (!Object.keys(one).length) expect(asked.has(id), id).toBe(true);
  });
});
