// The owner's own words on Colophon's automatic emails: a line in every email that may have one, a subject on a few, each
// in its language; the email's own facts always stay; and emails that sign people in or keep them safe never take any.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLATFORM_EMAILS, emailEntry, previewEmail } from "./catalog.js";
import { LINE_KINDS, LINE_MAX, SUBJECT_KINDS, namesShop, readOwnWords, withOwnWords } from "./ownWords.js";
import { NO_COPY, createEmailService } from "./index.js";
import { fakeGmailFetch, fakeSentLog, pretendEmailEnv } from "./fakes.js";
import { fakeRegistry } from "../../setup/fakes.js";
import { platformSettings } from "../settings.js";

const settings = platformSettings({});
const WORDS = { subject: "Hello {shop} & friends", line: "Stuck? Write back <b>any</b> time.", subjectFr: "Bonjour {shop}", lineFr: "Une question? Écrivez-nous." };
const drawn = (kind, language, words = WORDS) => previewEmail(kind, { settings, language, own: (parts) => withOwnWords(parts, words, { french: language === "fr", pressName: "Moth Press" }) });

test("every email that may have a line shows it once, in both languages, and keeps all of its usual words", () => {
  for (const kind of LINE_KINDS) for (const language of emailEntry(kind).french ? ["en", "fr"] : ["en"]) {
    const usual = previewEmail(kind, { settings, language });
    const mine = drawn(kind, language);
    const line = language === "fr" ? WORDS.lineFr : WORDS.line;
    assert.equal(mine.text.split(line).length, 2, `${kind} ${language}: the line, once`);
    const kept = mine.text.split("\n\n").filter((part) => part !== line);
    assert.deepEqual(kept, usual.text.split("\n\n"), `${kind} ${language}: nothing else moved`);
    assert.ok(mine.html.includes(line.replace(/</g, "&lt;").replace(/>/g, "&gt;")), `${kind} ${language}: written safely`);
    assert.ok(!mine.html.includes("<b>any</b>"), kind);
    if (!SUBJECT_KINDS.has(kind)) continue;
    assert.equal(mine.subject, language === "fr" ? "Bonjour Moth Press" : "Hello Moth Press & friends");
    assert.ok(mine.html.includes(language === "fr" ? ">Bonjour Moth Press<" : ">Hello Moth Press &amp; friends<"), `${kind}: the top of the email says it too`);
  }
});

test("nothing kept, or nothing in that language, leaves the email exactly as it was", () => {
  for (const kind of ["owner-welcome", "bill-paid"]) {
    const usual = previewEmail(kind, { settings });
    assert.deepEqual(drawn(kind, "en", null), usual);
    assert.deepEqual(drawn(kind, "fr", { ...WORDS, subjectFr: "", lineFr: "" }), previewEmail(kind, { settings, language: "fr" }));
  }
  const nameless = withOwnWords(previewEmail("owner-welcome", { settings }), { subject: "Hi {shop}", line: "For {shop}." }, {});
  assert.equal(withOwnWords(previewEmail("owner-welcome", { settings }), { subject: "Hi {shop}" }, { pressName: "Cash $& Carry $$" }).subject, "Hi Cash $& Carry $$", "a name with signs in it stays itself");
  assert.ok(!nameless.text.includes("{shop}") && !nameless.subject.includes("{shop}"), "nobody ever reads {shop}");
});

test("sign-in, safety, legal and handwritten emails always go in their usual words", () => {
  const never = ["sign-in-link", "sign-in-code", "invite", "data-export-ready", "terms-changed", "platform-fee-changing", "support-reply", "support-note", "shop-news", "waitlist-news", "shop-notice", "press-message"];
  for (const kind of never) assert.equal(LINE_KINDS.has(kind), false, kind);
  for (const e of PLATFORM_EMAILS) if (e.section === "safety" || e.section === "notices" || e.to === "you") assert.equal(LINE_KINDS.has(e.kind), false, e.kind);
  for (const kind of NO_COPY) if (kind !== "waitlist-invite") assert.equal(LINE_KINDS.has(kind), false, kind);
  for (const kind of SUBJECT_KINDS) assert.ok(LINE_KINDS.has(kind), kind);
  assert.match(readOwnWords("sign-in-code", { line: "Hi" }).problem, /usual words/);
});

test("what is typed is tidied, and web addresses, long lines and stray brackets are refused in plain words", () => {
  assert.deepEqual(readOwnWords("bill-paid", { line: "  Thank\n you  ", subject: "Mine" }).words, { subject: "", line: "Thank you", subjectFr: "", lineFr: "" }, "a bill keeps its own subject");
  assert.equal(readOwnWords("bill-paid", { line: "  " }).words, null);
  assert.match(readOwnWords("bill-paid", { line: "See https://x.example/a" }).problem, /web addresses/);
  assert.match(readOwnWords("bill-paid", { line: "See colophon.com" }).problem, /web addresses/);
  assert.match(readOwnWords("bill-paid", { line: "See photos.pro/x" }).problem, /web addresses/);
  assert.equal(readOwnWords("bill-paid", { lineFr: "Merci.Me voilà." }).problem, undefined);
  assert.equal(readOwnWords("bill-paid", { line: "Thank you.It means a lot, e.g. to me." }).problem, undefined);
  assert.match(readOwnWords("bill-paid", { line: "x".repeat(LINE_MAX + 1) }).problem, /under 280 letters/);
  assert.match(readOwnWords("owner-welcome", { line: "Hi {name}" }).problem, /Only \{shop\}/);
  assert.equal(namesShop("owner-welcome"), true);
  assert.equal(namesShop("waitlist-invite"), false);
  assert.match(readOwnWords("waitlist-invite", { line: "Hi {shop}" }).problem, /isn’t about one shop/);
});

async function service(ownWords) {
  const registry = fakeRegistry();
  await registry.createShop("moth-press", { shopId: "moth-press", status: "live", pressName: "Moth Press", ownerEmail: "owner@example.com", language: "fr+en" });
  const gmail = fakeGmailFetch();
  const email = createEmailService({ env: pretendEmailEnv(), fetch: gmail.fetch, registry, sentLog: fakeSentLog(), ownWords });
  return { email, gmail };
}
const welcome = { kind: "owner-welcome", to: "owner@example.com", idempotencyKey: "w1", links: { shopAdmin: "https://moth.example/admin" } };

test("a real send carries the words, by either way in, French part and English part each in its own", async () => {
  const { email, gmail } = await service(async (kind) => (kind === "owner-welcome" ? WORDS : null));
  await email.send("moth-press", welcome);
  await email.sendPlatform({ kind: "owner-welcome", to: "owner@example.com", shopId: "moth-press", language: "fr", idempotencyKey: "w2", data: { pressName: "Moth Press", links: welcome.links } });
  await email.sendPlatform({ kind: "sign-in-code", to: "owner@example.com", idempotencyKey: "w3", data: { code: "418203" } });
  const [first, second, code] = gmail.delivered;
  for (const line of [WORDS.line, WORDS.lineFr]) if (first.text.includes("----- English -----")) assert.ok(first.text.includes(line));
  assert.ok(first.text.includes(WORDS.line) || first.text.includes(WORDS.lineFr));
  assert.equal(second.subject, "Bonjour Moth Press");
  assert.ok(second.text.includes(WORDS.lineFr) && !second.text.includes(WORDS.line));
  assert.ok(!code.text.includes(WORDS.line));
});

test("words that can't be read never hold an email up", async () => {
  const { email, gmail } = await service(async () => { throw new Error("no answer"); });
  await email.send("moth-press", welcome);
  assert.equal(gmail.delivered.length, 1);
  assert.match(gmail.delivered[0].text, /Moth Press/);
});
