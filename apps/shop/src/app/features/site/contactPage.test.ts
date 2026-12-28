// A button to Contact before the shop has published that page (26 December 2026).
import { expect, it } from "vitest";
import { contactPageFrom } from "./policyPages";

it("shows the shop's email in place of a Contact page that isn't there yet", () => {
  expect(contactPageFrom(" hello@tarlow.example ", {})).toMatchObject({ slug: "contact", title: "Contact", body: '<p><a href="mailto:hello@tarlow.example">hello@tarlow.example</a></p>' });
});
it("stays a missing page without a usable email", () => {
  for (const email of ["", undefined, "not an email", 'a"><b@c.example', "a@b.example?bcc=x@y.example"]) expect(contactPageFrom(email, {})).toBeNull();
});
