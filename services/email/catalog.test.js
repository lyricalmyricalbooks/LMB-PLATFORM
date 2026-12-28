// The control room's Emails page lists every automatic email (catalog.js, shopCatalog.js). These checks fail the build
// when an email is added without a line there, so the page never falls behind the app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { PAUSABLE_KINDS, PLATFORM_EMAILS, SECTIONS, TO_WORDS, previewEmail } from "./catalog.js";
import { DEFAULT_WORDS, SHOP_EMAILS, SHOP_SECTIONS, SHOP_TO_WORDS, kindKey, previewShopEmail, shopEmailChoices, shopEmailFor } from "./shopCatalog.js";
import { LOOKS, TILES } from "./look.js";
import { TEMPLATES } from "./templates.js";
import { TEMPLATES_FR } from "./templatesFr.js";
import { platformSettings } from "../settings.js";

const settings = platformSettings({});
const shopFunctions = fileURLToPath(new URL("../../apps/shop/functions/", import.meta.url));
const shopSource = (file) => fs.readFileSync(shopFunctions + file, "utf8");

test("every platform email has exactly one line in the catalog, and every line an email", () => {
  const kinds = PLATFORM_EMAILS.map((e) => e.kind);
  assert.equal(new Set(kinds).size, kinds.length, "a kind is listed twice");
  assert.deepEqual([...kinds].sort(), Object.keys(TEMPLATES).sort());
});

test("every catalog line has a name, a known section and recipient, and words for when it goes", () => {
  const sections = new Set(SECTIONS.map(([id]) => id));
  for (const e of PLATFORM_EMAILS) {
    assert.ok(e.name && e.when, `${e.kind} needs a name and when it goes`);
    assert.ok(sections.has(e.section), `${e.kind} sits in an unknown section`);
    assert.ok(TO_WORDS[e.to], `${e.kind} goes to an unknown recipient`);
    assert.equal(e.french, Boolean(TEMPLATES_FR[e.kind]));
  }
});

test("every platform email draws with its sample words, in English and in French where it has a twin", () => {
  for (const e of PLATFORM_EMAILS) {
    for (const language of e.french ? ["en", "fr"] : ["en"]) {
      const mail = previewEmail(e.kind, { settings, language });
      assert.ok(mail.subject && mail.html && mail.text, `${e.kind} (${language}) drew nothing`);
      assert.doesNotMatch(`${mail.subject}\n${mail.text}`, /\b(undefined|null|NaN)\b/, `${e.kind} (${language}) shows a missing sample`);
    }
  }
  assert.throws(() => previewEmail("no-such-email", { settings }), /no platform email/);
});

test("only friendly extras can be paused: never money, signing in, safety, notices or terms", () => {
  assert.deepEqual([...PAUSABLE_KINDS].sort(), ["first-sale-tips", "morning-note", "quiet-shop", "shop-checkup", "trial-tip", "weekly-summary"]);
  for (const kind of PAUSABLE_KINDS) assert.ok(["tips", "you"].includes(PLATFORM_EMAILS.find((e) => e.kind === kind).section));
});

test("every editable shop email is in the shop catalog, with the shop's own default words", () => {
  const source = shopSource("index.js");
  const start = source.indexOf("const DEFAULT_NOTIFICATIONS = {");
  assert.ok(start > 0, "the shop's DEFAULT_NOTIFICATIONS moved: update this check");
  const end = source.indexOf("\n};", start);
  const defaults = Function("REVIEW_REQUEST_TEMPLATE", "STILL_THINKING_TEMPLATE", "PRICE_DROP_TEMPLATE", "LAUNCH_JOINED_TEMPLATE", "LAUNCH_EARLY_TEMPLATE", "LAUNCH_OUT_TEMPLATE", "FIRST_HELLO_TEMPLATE", "MISSED_YOU_TEMPLATE", "cartReminderWords", "WELCOME_OFFER_WORDS", "BIRTHDAY_WORDS", `return ${source.slice(start + "const DEFAULT_NOTIFICATIONS = ".length, end + 2)}`)(readTemplate("reviewRequests.js", "REVIEW_REQUEST_TEMPLATE"), readTemplate("stillThinking.js", "STILL_THINKING_TEMPLATE"), readTemplate("priceDrop.js", "PRICE_DROP_TEMPLATE"), readTemplate("launches.js", "LAUNCH_JOINED_TEMPLATE"), readTemplate("earlyAccess.js", "LAUNCH_EARLY_TEMPLATE"), readTemplate("launches.js", "LAUNCH_OUT_TEMPLATE"), readTemplate("bringBack.js", "FIRST_HELLO_TEMPLATE"), readTemplate("bringBack.js", "MISSED_YOU_TEMPLATE"), createRequire(import.meta.url)("../../apps/shop/functions/shared/cartReminders.js"), createRequire(import.meta.url)("../../apps/shop/functions/shared/welcomeOffer.js").WELCOME_OFFER_WORDS, createRequire(import.meta.url)("../../apps/shop/functions/shared/birthdayTreat.js").BIRTHDAY_WORDS);
  delete defaults.brand;
  assert.deepEqual(Object.keys(DEFAULT_WORDS).sort(), Object.keys(defaults).sort());
  for (const [key, words] of Object.entries(defaults)) {
    assert.equal(DEFAULT_WORDS[key].subject, words.subject, `${key}'s subject changed in the shop: copy it here`);
    assert.equal(DEFAULT_WORDS[key].body, words.body, `${key}'s words changed in the shop: copy them here`);
    assert.equal(Boolean(DEFAULT_WORDS[key].off), words.enabled === false, `${key} is on or off by default differently`);
    assert.ok(SHOP_EMAILS.some((e) => e.template === key), `${key} has no line in the shop catalog`);
  }
});

function readTemplate(file, name) {
  const source = shopSource(file);
  const start = source.indexOf(`const ${name} = `);
  const end = source.indexOf("\n};", start);
  return Function(`return ${source.slice(start + `const ${name} = `.length, end + 2)}`)();
}

test("every shop alert switch is in the shop catalog", () => {
  const editor = fs.readFileSync(fileURLToPath(new URL("../../apps/shop/src/app/admin/customerEmail.tsx", import.meta.url)), "utf8");
  const switches = /shopAlerts: \{([^}]*)\}/.exec(editor)[1].match(/\b[a-zA-Z]+(?=\??:)/g);
  assert.deepEqual([...new Set(switches)].sort(), SHOP_EMAILS.filter((e) => e.alert).map((e) => e.alert).sort());
});

test("every email name the shop's server logs belongs to a line in the shop catalog", () => {
  const files = fs.readdirSync(shopFunctions).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"));
  const logged = new Set();
  for (const file of files) {
    const s = shopSource(file);
    for (const m of s.matchAll(/queue:\s*["']([A-Za-z_-]+)["']/g)) logged.add(m[1]);
    for (const m of s.matchAll(/sendOrderEmailOnce\([^,]+,\s*["'`]([A-Za-z_-]+)/g)) logged.add(m[1]);
    for (const m of s.matchAll(/sendEmail\(\{/g)) {
      const call = s.slice(m.index, m.index + 600);
      // Every quoted name in the call's `kind:` (a choice like `kind === "reminder" ? "booking-reminder" : "booking-reply"` too).
      const expression = /\bkind:\s*([^,\n}]+)/.exec(call.slice(0, call.indexOf("})") > 0 ? call.indexOf("})") : 600))?.[1] ?? "";
      for (const [, compared, name] of expression.matchAll(/(===\s*)?["']([A-Za-z_-]+)["']/g)) if (!compared) logged.add(name);
    }
  }
  assert.ok(logged.size > 20, "the shop's email calls weren't found: update this check");
  const unknown = [...logged].filter((k) => !shopEmailFor(k));
  assert.deepEqual(unknown, [], `add these to a line's kinds in shopCatalog.js: ${unknown.join(", ")}`);
});

test("every email in the shop catalog is still sent by the shop's server", () => {
  const files = fs.readdirSync(shopFunctions).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js"));
  const source = files.map((file) => shopSource(file)).join("\n");
  const camel = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  const snake = (name) => name.replace(/-/g, "_");
  const gone = SHOP_EMAILS.flatMap((e) => e.kinds.map((k) => [e.id, k.replace(/_$/, "")]))
    .filter(([, k]) => ![k, camel(k), snake(k)].some((name) => source.includes(`"${name}`) || source.includes(`'${name}`) || source.includes(`\`${name}`)))
    .map(([id, k]) => `${id} (${k})`);
  assert.deepEqual(gone, [], "these catalog lines name emails the shop no longer sends: remove or rename them");
});

test("the shop catalog's lines are well formed and its previews fill every blank", () => {
  const ids = SHOP_EMAILS.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  const sections = new Set(SHOP_SECTIONS.map(([id]) => id));
  const kinds = SHOP_EMAILS.flatMap((e) => e.kinds.map(kindKey));
  assert.equal(new Set(kinds).size, kinds.length, "a logged name belongs to two lines");
  for (const e of SHOP_EMAILS) {
    assert.ok(e.name && e.when && sections.has(e.section) && SHOP_TO_WORDS[e.to], `${e.id} is incomplete`);
    if (!e.template) continue;
    const mail = previewShopEmail(e.id);
    assert.ok(mail.subject && mail.body);
    assert.doesNotMatch(`${mail.subject} ${mail.body}`, /\{\{/, `${e.id} left a blank unfilled`);
  }
  assert.equal(previewShopEmail("new-order"), null);
});

test("a shop's choices read as ids only: off, and written in its own words", () => {
  assert.deepEqual(shopEmailChoices(null), { off: ["carrier-delivery-update", "review-request", "welcome-offer", "abandoned-cart-second", "abandoned-cart-last", "still-thinking", "price-drop", "first-hello", "missed-you", "birthday-treat"], own: [] });
  const choices = shopEmailChoices({
    order_confirmation: { subject: "Thanks! {{order_id}}", enabled: false },
    shipping_confirmation: { subject: DEFAULT_WORDS.shipping_confirmation.subject },
    review_request: { enabled: true },
    shopAlerts: { lowStock: false },
    new_order_admin: { enabled: false },
  });
  assert.deepEqual(choices.off, ["order-confirmed", "carrier-delivery-update", "welcome-offer", "abandoned-cart-second", "abandoned-cart-last", "still-thinking", "price-drop", "first-hello", "missed-you", "birthday-treat", "new-order", "low-stock"]);
  assert.deepEqual(choices.own, ["order-confirmed"]);
  assert.ok(!shopEmailChoices({ shopAlerts: { newOrder: true }, new_order_admin: { enabled: false } }).off.includes("new-order"));
});

test("every email has a look, and every picture it names is there", () => {
  for (const { kind } of PLATFORM_EMAILS) {
    const look = LOOKS[kind];
    assert.ok(look, `${kind} has no look (look.js)`);
    assert.ok(TILES[look[0]], `${kind}: ${look[0]} is no tile`);
    assert.ok(fs.existsSync(new URL(`../../site/mail/${look[1]}.png`, import.meta.url)), `${kind}: site/mail/${look[1]}.png is missing`);
  }
  assert.deepEqual(Object.keys(LOOKS).filter((kind) => !PLATFORM_EMAILS.some((e) => e.kind === kind)), []);
});

test("the top tile takes its kind's colour, picture and amount, and works with no picture", () => {
  const bill = previewEmail("bill-paid", { settings }).html;
  assert.match(bill, /\/mail\/receipt\.png/);
  assert.match(bill, /font-size:44px[^>]*>\$7\.40</);
  assert.ok(previewEmail("payment-failed", { settings }).html.includes(TILES.apricot));
  assert.ok(previewEmail("payment-failed", { settings, language: "fr" }).html.includes(TILES.apricot));
  assert.doesNotMatch(previewEmail("bill-paid", { settings: { ...settings, platformUrl: "javascript:x" } }).html, /<img/);
});
