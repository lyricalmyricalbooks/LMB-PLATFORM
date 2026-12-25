import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";
import { foreignOrder, noteOwnLanguage, orderLanguage } from "./orderLanguage";

const server = createRequire(import.meta.url)("../../../functions/emailFrench.js");
afterEach(() => noteOwnLanguage("en"));

describe("the language tag on orders", () => {
  it("matches the language the server sends the order's emails in", () => {
    for (const locale of ["fr", "fr-CA", "FR-ca", "es", "de-DE", "en-CA", "fry", "", undefined, 3]) {
      expect(orderLanguage({ locale }), String(locale)).toBe(server.emailLanguage({ locale }));
    }
  });
  it("shows only when the customer shopped in another language than the shop's own", () => {
    expect(foreignOrder({ locale: "es" })?.name).toBe("Spanish");
    expect(foreignOrder({ locale: "en" })).toBeNull();
    noteOwnLanguage("fr");
    expect(foreignOrder({ locale: "fr-CA" })).toBeNull();
    expect(foreignOrder({ locale: "en" })?.code).toBe("EN");
    expect(foreignOrder({})).toBeNull();
    expect(foreignOrder(null)).toBeNull();
  });
});
