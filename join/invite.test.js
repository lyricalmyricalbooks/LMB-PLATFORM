import { test } from "node:test";
import assert from "node:assert/strict";
import { amountWords, forgetInvite, invitedFrom, inviteWords } from "./invite.js";
import { inviteDoor } from "../signup/inviteDoor.js";

const box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };

test("an invite is kept for 60 days, a newer one replaces it, and it is forgotten once used", () => {
  const storage = box();
  assert.equal(invitedFrom("", storage, 0), "");
  assert.equal(invitedFrom("?from=fern-kiln", storage, 0), "fern-kiln");
  assert.equal(invitedFrom("", storage, 59 * 86_400_000), "fern-kiln");
  assert.equal(invitedFrom("", storage, 61 * 86_400_000), "");
  assert.equal(invitedFrom("?from=harbour", storage, 0), "harbour");
  assert.equal(invitedFrom("?from=<b>", storage, 0), "harbour");
  forgetInvite(storage);
  assert.equal(invitedFrom("", storage, 0), "");
  assert.equal(invitedFrom("?from=fern-kiln", { setItem() { throw new Error("off"); } }), "fern-kiln");
});

test("the offer in words, in both languages and each country's money", () => {
  const month = { offer: { months: 1, cents: 0 }, days: 14, feeCents: 500, currency: "CAD" };
  assert.equal(inviteWords(month), "Free for 14 days, no card needed. If you stay, your first month's CA$5 fee is free too.");
  assert.equal(inviteWords({ ...month, currency: "USD" }), "Free for 14 days, no card needed. If you stay, your first month's US$5 fee is free too.");
  assert.equal(inviteWords({ ...month, french: true }), "Gratuit pendant 14 jours, sans carte. Si vous restez, les frais de 5\u00a0$\u00a0CA de votre premier mois sont aussi gratuits.");
  assert.match(inviteWords({ ...month, offer: { months: 2, cents: 0 } }), /the CA\$5 fee is free for your first 2 months too/);
  assert.match(inviteWords({ ...month, offer: { months: 0, cents: 750 } }), /CA\$7\.50 comes off your monthly fee too/);
  assert.match(inviteWords({ ...month, feeCents: 0 }), /your first month's fee is free too/);
  assert.equal(amountWords(1000, "CAD", false), "CA$10");
});

test("the short link goes to sign-up with the shop, and a wrong one to sign-up without it", () => {
  assert.equal(inviteDoor({ path: "/from/fern-kiln" }).headers.Location, "/join/?from=fern-kiln");
  assert.equal(inviteDoor({ path: "/from/Fern-Kiln/" }).headers.Location, "/join/?from=fern-kiln");
  for (const path of ["/from", "/from/", "/from/a/b", "/from///evil.example", "/from/%0d%0aX: y"]) assert.equal(inviteDoor({ path }).headers.Location, "/join/");
  assert.equal(inviteDoor({ method: "POST", path: "/from/fern-kiln" }).status, 405);
});
