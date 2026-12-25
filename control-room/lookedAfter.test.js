// What a shop still has to look after when a feature goes off (lookedAfter.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { stillThere } from "./lookedAfter.js";

const shop = (docs) => ({ find: async (_id, collection, { limit }) => (docs[collection] ?? []).slice(0, limit).map((data, i) => ({ id: String(i), data })) });

test("Bookings is looked after for a time booked, a pack with visits on it, or a plan that includes some", async () => {
  assert.equal(await stillThere(shop({}), "moth", "bookings"), false);
  assert.equal(await stillThere(shop({ bookings: [{}] }), "moth", "bookings"), true);
  assert.equal(await stillThere(shop({ bookingPacks: [{ status: "active" }] }), "moth", "bookings"), true);
  assert.equal(await stillThere(shop({ bookingPacks: [{ status: "closed" }] }), "moth", "bookings"), false);
  assert.equal(await stillThere(shop({ membershipPlans: [{ includedVisits: 2 }] }), "moth", "bookings"), true);
  assert.equal(await stillThere(shop({ membershipPlans: [{ includedVisits: 0 }] }), "moth", "bookings"), false);
});

test("other features look at their own records, and not being able to look keeps them", async () => {
  assert.equal(await stillThere(shop({ rentals: [{}] }), "moth", "rentals"), true);
  assert.equal(await stillThere(shop({ rentals: [{}] }), "moth", "blog"), false);
  assert.equal(await stillThere({ find: async () => { throw new Error("down"); } }, "moth", "rentals"), true);
});
