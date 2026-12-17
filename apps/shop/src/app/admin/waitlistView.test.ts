import { expect, test } from "vitest";
import { activeOffer, waitlistView } from "./waitlistView";

const day = "2026-12-17";
const now = Date.parse(day);
const row = { id: "a", name: "Éva", email: "a@example.com", serviceName: "Coupe", serviceId: "hair", start: null, day, createdAt: day };
const held = { ...row, id: "b", heldUntil: "2026-12-18", day: "2026-12-18" };

test("search combines names, services and contact details without changing queue order", () => {
  const rows = [held, row];
  expect(waitlistView(rows, "eva coupe example", "all", day, now)).toEqual([row, held]);
  expect(rows[0]).toBe(held);
  expect(waitlistView(rows, "", "today", day, now)).toEqual([row]);
});

test("a place returns to waiting at expiry and invalid holds never appear active", () => {
  expect(waitlistView([row, held], "", "held", day, now)).toEqual([held]);
  expect(waitlistView([held], "", "waiting", day, Date.parse(held.heldUntil))).toEqual([held]);
  expect(activeOffer({ ...held, heldUntil: "invalid" }, now)).toBe(false);
});
