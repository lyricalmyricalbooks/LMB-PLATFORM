import { test } from "node:test";
import assert from "node:assert/strict";
import { createReferralDesk } from "./referralDesk.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { pairWords } from "./ui/referralsUi.js";
import { fakeClock, platformWorld, adminClaims, person, ADMIN_EMAIL } from "../walkthrough/world.js";
import { seedRoom } from "../walkthrough/seedRoom.js";

test("Marketing › Refer a shop: totals by currency, only for the owner; billing out of reach says so", async () => {
  const world = platformWorld();
  const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: ADMIN_EMAIL });
  const pairs = [
    { shopId: "a", state: "paying", costs: { CAD: 1000 }, paid: { CAD: 1500 } },
    { shopId: "b", state: "paying", costs: { USD: 500, CAD: 500 }, paid: { USD: 500 } },
    { shopId: "c", state: "trial", costs: {}, paid: { CAD: 0 } },
  ];
  const offer = { months: 1, cents: 0, yearlyCap: 12 };
  const desk = createReferralDesk({ admins, referrals: { pairs: async () => pairs, offer: async () => offer }, now: world.clock.date });
  assert.deepEqual((await desk.list(adminClaims(world.clock))).totals, { paying: 2, costs: { CAD: 1500, USD: 500 }, paid: { CAD: 1500, USD: 500 } });
  await assert.rejects(desk.list(person("uid-lou", "lou@example.com", "Lou")), (e) => [401, 403].includes(e.status));
  const broken = createReferralDesk({ admins, referrals: { pairs: async () => { throw new Error("down"); }, offer: async () => offer }, now: world.clock.date });
  await assert.rejects(broken.list(adminClaims(world.clock)), { status: 502 });
});

test("the whole way round: an invite, two sign-ups, a paid bill, the owner's page, the offer changed in the control room", async () => {
  const world = platformWorld({ clock: fakeClock(new Date().toISOString()) });
  await seedRoom(world);
  const admin = adminClaims(world.clock);
  const kit = person("uid-kit", "kit@example.com", "Kit Kestrel");
  const invite = await world.ask(null, "GET", "/api/invite?from=kestrel");
  assert.deepEqual(invite.body.invite, { name: "Kestrel Books", offer: { months: 1, cents: 0 } });
  assert.equal((await world.ask(null, "GET", "/api/invite?from=nobody-here")).body.invite, null);
  const { body } = await world.ask(admin, "GET", "/api/control/referrals");
  assert.equal(body.totals.paying, 1);
  assert.deepEqual(body.pairs.map((p) => [p.from, p.name, p.state]).sort(), [["Kestrel Books", "Driftwood Prints", "trial"], ["Kestrel Books", "Lantern Zines", "paying"]]);
  const page = (await world.ask(kit, "POST", "/api/billing/referrals", { shopId: "kestrel" })).body.referrals;
  assert.match(page.link, /\/from\/kestrel$/);
  assert.equal(page.shops.length, 2);
  // Someone else's shop: not theirs to read.
  assert.notEqual((await world.ask(person("uid-lou", "lou@example.com", "Lou"), "POST", "/api/billing/referrals", { shopId: "kestrel" })).status, 200);
  const saved = await world.ask(admin, "POST", "/api/control/settings", { values: { "referrals.months": 2, "referrals.cents": 0, "referrals.yearlyCap": 6 } });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.deepEqual((await world.ask(admin, "GET", "/api/control/referrals")).body.offer, { months: 2, cents: 0, yearlyCap: 6 });
  assert.equal((await world.ask(null, "GET", "/api/invite?from=kestrel")).body.invite.offer.months, 2);
});

test("each referral in a line", () => {
  const now = new Date("2026-12-24T12:00:00Z"), day = () => "January 7";
  assert.equal(pairWords({ state: "paying", payingSince: "2026-09-15T12:00:00Z" }, day, now), "Paying since September");
  assert.equal(pairWords({ state: "paying", payingSince: "2025-09-15T12:00:00Z" }, day, now), "Paying since September 2025");
  assert.equal(pairWords({ state: "trial", trialEnd: "x" }, day, now), "On trial until January 7");
  assert.equal(pairWords({ state: "left" }, day, now), "Left");
});
