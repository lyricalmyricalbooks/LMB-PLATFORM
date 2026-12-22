// The control room's sign-in words (signInSteps.js): each failure says what happened and what to do next.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { googleProblem, roomRefusal } from "./signInSteps.js";
import { GOOGLE_NEEDED } from "./controlRoom.js";

test("closing the Google window says nothing; a blocked one says how to fix it", () => {
  assert.equal(googleProblem("auth/popup-closed-by-user"), null);
  assert.equal(googleProblem("auth/cancelled-popup-request"), null);
  assert.match(googleProblem("auth/popup-blocked"), /pop-ups/);
  assert.match(googleProblem("auth/multi-factor-auth-required"), /being taken off/);
  assert.match(googleProblem("auth/whatever"), /didn't finish/);
});

test("the room's refusals turn into the sign-in card's words", () => {
  assert.match(roomRefusal(GOOGLE_NEEDED), /Sign in with Google/);
  assert.match(roomRefusal("Your control-room sign-in is more than 12 hours old. Sign in again."), /12 hours/);
  assert.match(roomRefusal("The control room is for platform admins only."), /isn't a control-room account/);
  assert.equal(roomRefusal("The platform didn't answer. Try again."), null);
});

test("the sign-in card has Google and nothing after it", () => {
  const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.doesNotMatch(page, /authenticator|view-code|view-setup|two-step sign-in|qrcode/i);
  assert.doesNotMatch(app, /MultiFactor|authenticator|view-code|view-setup/i);
});

test("no technical words reach the person", () => {
  const all = ["auth/popup-blocked", "auth/network-request-failed", "auth/too-many-requests", "auth/unauthorized-domain", "auth/multi-factor-auth-required", "x"].map(googleProblem);
  for (const words of all) assert.doesNotMatch(words, /auth\/|firebase|token|MFA|TOTP|session/i, words);
});
