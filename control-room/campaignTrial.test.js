// A campaign's longer free trial, all the way: somebody joins the waiting list by its link, is invited after it has ended,
// and gets the days it promised, in the email and when their shop starts. And the pages say a visitor's real days.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createInvites, inviteId } from "../waitlist/invites.js";
import { goOf } from "./growth.js";
import { trialAt } from "./marketingWords.js";
import { fakeInviteStore } from "./fakes.js";
import { createSignup } from "../signup/signup.js";
import { createApi } from "../signup/api.js";
import { fakeAuth, fakeSignupStores, fakeVerifyIdToken } from "../signup/fakes.js";
import { fakeRegistry } from "../setup/fakes.js";
import { fakePlatformEmail } from "../services/billing/fakes.js";
import { platformSettings } from "../services/settings.js";
import { TERMS_VERSION } from "../terms/terms.js";
import { TEMPLATES } from "../services/email/templates.js";

const ADA = { uid: "uid-ada", email: "ada@example.com", email_verified: true };
const BEN = { uid: "uid-ben", email: "ben@example.com", email_verified: true };
const campaign = { trialLog: [{ at: "2026-11-01T00:00:00.000Z", days: 60 }, { at: "2026-11-10T00:00:00.000Z", days: 0 }] };
const LIST = [
  { email: "ada@example.com", source: "join:starter:juniper-catalogue:go:potters", lastSignedUpAt: "2026-11-05T00:00:00.000Z" },
  { email: "ben@example.com", source: "by=campaign&go=potters", lastSignedUpAt: "2026-11-12T00:00:00.000Z" },
];

test("invited off the waiting list after the campaign ended: the days it promised the day they joined", async () => {
  const settings = platformSettings({});
  const email = fakePlatformEmail();
  let down = true;
  const promised = async (id) => {
    if (down) throw new Error("no answer");
    const row = LIST.find((one) => inviteId(one.email) === id);
    return goOf(row) ? { go: goOf(row), days: trialAt(campaign, Date.parse(row.lastSignedUpAt)) } : null;
  };
  const invites = createInvites({ invites: fakeInviteStore(), email, settings, promised, now: () => new Date("2026-12-01T00:00:00Z") });
  await assert.rejects(invites.invite({ by: "admin@example.com", to: ADA.email }), /no answer/);
  assert.equal(email.list().length, 0, "no email that promises too little");
  down = false;
  for (const to of [ADA.email, BEN.email, "new@example.com"]) await invites.invite({ by: "admin@example.com", to });
  const [ada, ben, other] = email.list().map((sent) => ({ link: sent.data.link, text: TEMPLATES["waitlist-invite"](sent.data, { settings }).text }));
  assert.match(ada.text, /first 60 days are free/);
  assert.match(ada.link, /\/join\/\?go=potters$/);
  for (const one of [ben, other]) { assert.match(one.text, /first 14 days are free/); assert.match(one.link, /\/join\/$/); }

  const trials = [];
  const signup = createSignup({ ...fakeSignupStores(), registry: fakeRegistry(), email, auth: fakeAuth(), settings, invites, live: async () => ({ signupOpen: false, signupDailyCap: 10 }),
    billing: { startTrial: async (asked) => { trials.push(asked.trialDays); return { status: "trialing" }; } } });
  for (const who of [ADA, BEN]) await signup.start(who, { pressName: `${who.email[0]} Press`, plan: "both", country: "CA", termsAccepted: true, termsVersion: TERMS_VERSION, trialDays: 90 });
  assert.deepEqual(trials, [60, undefined], "and never what the page sends");
});

test("the pages say the days this visitor gets: the campaign's while it runs, never fewer than usual", async () => {
  const gives = { potters: 60, tiny: 7 };
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), live: async () => ({ trialDays: 21 }), trialOf: async (go) => { if (go === "broken") throw new Error("no answer"); return gives[go] ?? 0; }, log: () => {} });
  const days = async (query) => (await api({ method: "GET", path: `/api/plans${query}`, headers: {} })).body.trialDays;
  assert.deepEqual([await days("?go=potters"), await days("?go=tiny"), await days("?go=broken"), await days("")], [60, 21, 21, 21]);
});
