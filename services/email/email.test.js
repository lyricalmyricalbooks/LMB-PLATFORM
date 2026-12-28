// The platform email service (code plan 2.3) against a pretend Google: who an email is from, where replies go, how it
// signs in as the mailbox, retries never send twice, and the shop door checks who is asking.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createEmailService, cleanName, fromLine } from "./index.js";
import { GMAIL_SEND_SCOPE, GMAIL_SEND_URL, encodeAddress, gmailClient } from "./gmail.js";
import { handleShopEmail, hashServiceKey, serviceKeyMatches } from "./http.js";
import { PLATFORM_EMAILS, previewEmail } from "./catalog.js";
import { TEMPLATES, layout, tileHtml } from "./templates.js";
import { fakeGmailFetch, fakeSentLog , pretendEmailEnv } from "./fakes.js";
import { fakeRegistry } from "../../setup/fakes.js";
import { OWNER_WELCOME } from "../../setup/later-steps.js";

const SHOP_KEY = "shop-service-key-0123456789abcdef0123456789";

async function make({ answers, env = {}, shop = {}, shopStart } = {}) {
  const registry = fakeRegistry();
  await registry.createShop("moth-press", {
    shopId: "moth-press", pressName: "Moth Press", ownerEmail: "Owner@Example.com", status: "live", serviceKeyHash: hashServiceKey(SHOP_KEY), ...shop,
  });
  const mail = fakeGmailFetch(answers);
  const sentLog = fakeSentLog();
  const service = createEmailService({ env: { ...pretendEmailEnv(), ...env }, fetch: mail.fetch, registry, sentLog, shopStart, sleep: async () => {} });
  return { registry, mail, sentLog, service };
}

const welcome = { kind: OWNER_WELCOME, to: "owner@example.com", pressName: "Moth Press", links: { shopAdmin: "https://moth-press.web.app/admin" }, idempotencyKey: "moth-press-owner-welcome" };

test("a shop's email comes from the platform address with the press's name, and replies go to the press", async () => {
  const { mail, service } = await make();
  await service.send("moth-press", welcome);
  const [request] = mail.requests;
  assert.equal(request.url, GMAIL_SEND_URL);
  assert.equal(request.headers.Authorization, "Bearer mail-token");
  // Signed by the mail account, as the mailbox, for sending only.
  assert.deepEqual([mail.auth[0].payload.iss, mail.auth[0].payload.sub, mail.auth[0].payload.scope],
    ["platform-mail@lmb-platform-prod.iam.gserviceaccount.com", "notifications@platform.example", GMAIL_SEND_SCOPE]);
  assert.equal(request.headers["Idempotency-Key"], "moth-press-owner-welcome");
  assert.equal(request.body.from, '"Moth Press" <notifications@platform.example>');
  assert.deepEqual(request.body.reply_to, ["owner@example.com"]);
  assert.deepEqual(request.body.to, ["owner@example.com"]);
  assert.match(request.body.subject, /Moth Press is ready on Colophon/);
  assert.match(request.body.html, /href="https:\/\/moth-press\.web\.app\/admin"/);
  assert.deepEqual(request.body.tags, [{ name: "kind", value: "owner-welcome" }, { name: "shop", value: "moth-press" }, { name: "stream", value: "orders" }]);
});

test("the press's own reply-to wins, and the name and reply-to come from the registry, not the message", async () => {
  const { mail, service } = await make({ shop: { replyTo: "hello@moth.example" } });
  await service.send("moth-press", { ...welcome, pressName: "Someone Else", replyTo: "thief@x.com", from: "boss@x.com" });
  assert.equal(mail.requests[0].body.from, '"Moth Press" <notifications@platform.example>');
  assert.deepEqual(mail.requests[0].body.reply_to, ["hello@moth.example"]);
});

test("the domain and addresses are settings", async () => {
  const { mail, service } = await make({ env: { PLATFORM_DOMAIN: "colophon.example" } });
  await service.send("moth-press", welcome);
  await service.sendPlatform({ kind: OWNER_WELCOME, to: "owner@example.com", data: { links: { shopAdmin: "https://moth-press.web.app/admin" } }, idempotencyKey: "p1" });
  assert.equal(mail.requests[0].body.from, '"Moth Press" <notifications@colophon.example>');
  assert.equal(mail.requests[1].body.from, '"Colophon" <notifications@colophon.example>');
  assert.deepEqual(mail.requests[1].body.reply_to, ["support@colophon.example"]);
});

test("a press name can't break the From line", () => {
  assert.equal(cleanName('Moth "Press" <evil@x.com>\r\nBcc: a@x.com'), "Moth Press evil@x.com Bcc: a@x.com");
  assert.equal(fromLine("", "notifications@platform.example"), '"Shop" <notifications@platform.example>');
});

test("an email already sent is never sent again", async () => {
  const { mail, service } = await make();
  const first = await service.send("moth-press", welcome);
  const second = await service.send("moth-press", welcome);
  assert.equal(mail.requests.length, 1);
  assert.equal(mail.auth.length, 1, "the mail token is kept");
  assert.deepEqual(second, { id: first.id, alreadySent: true });
  assert.equal(await service.wasSent("moth-press", OWNER_WELCOME), true);
  assert.equal(await service.wasSent("moth-press", "other-kind"), false);
});

test("Gmail's slow-down answers are retried; one email goes out", async () => {
  const { mail, service } = await make({ answers: [{ status: 429, body: { error: { message: "slow down" } } }, { status: 403, body: { error: { message: "rate", errors: [{ reason: "userRateLimitExceeded" }] } } }] });
  await service.send("moth-press", welcome);
  assert.equal(mail.requests.length, 3);
  assert.equal(mail.delivered.length, 1);
});

test("a dropped connection is never retried at once (Gmail has no idempotency key), and is logged as retryable", async () => {
  const { mail, sentLog, service } = await make({ answers: ["network"] });
  await assert.rejects(service.send("moth-press", welcome), (error) => error.retryable === true && /could not be reached/.test(error.message));
  assert.equal(mail.requests.length, 1);
  assert.equal(sentLog.entries.get("moth-press-owner-welcome").retryable, true);
});

test("a refusal that a retry can't fix stops at once and is logged as failed", async () => {
  const { mail, sentLog, service } = await make({ answers: [{ status: 400, body: { error: { message: "Invalid To header", errors: [{ reason: "invalidArgument" }] } } }] });
  await assert.rejects(service.send("moth-press", welcome), (error) => error.retryable === false && /400 invalidArgument: Invalid To header/.test(error.message));
  assert.equal(mail.requests.length, 1);
  assert.equal(sentLog.entries.get("moth-press-owner-welcome").status, "failed");
  assert.equal(await service.wasSent("moth-press", OWNER_WELCOME), false);
});

test("a mailbox the Workspace admin hasn't allowed yet says so and sends nothing", async () => {
  const registry = fakeRegistry();
  await registry.createShop("moth-press", { pressName: "Moth Press", ownerEmail: "owner@example.com" });
  const google = fakeGmailFetch([], { tokenAnswer: { status: 401, body: { error: "unauthorized_client", error_description: "Client is unauthorized to retrieve access tokens using this method" } } });
  const service = createEmailService({ env: pretendEmailEnv(), fetch: google.fetch, registry, sentLog: fakeSentLog() });
  await assert.rejects(service.send("moth-press", welcome), /unauthorized_client/);
  assert.equal(google.requests.length, 0);
});

test("nothing is sent until Google sending is switched on, and the mail account must be a service account", async () => {
  const registry = fakeRegistry();
  await registry.createShop("moth-press", { pressName: "Moth Press", ownerEmail: "owner@example.com" });
  const google = fakeGmailFetch();
  const service = createEmailService({ env: {}, fetch: google.fetch, registry, sentLog: fakeSentLog() });
  await assert.rejects(service.send("moth-press", welcome), /Email sending is off/);
  assert.equal(google.requests.length, 0);
  assert.throws(() => gmailClient({ fetch: google.fetch, token: async () => "t", account: "someone@example.com", mailbox: "a@b.example" }), /service account/);
});

test("names beyond plain letters are written the email way, and line breaks can't add headers", () => {
  assert.equal(encodeAddress('"Éditions Lune" <a@b.example>'), `=?UTF-8?B?${Buffer.from("Éditions Lune").toString("base64")}?= <a@b.example>`);
  assert.equal(encodeAddress('"Moth Press" <a@b.example>'), '"Moth Press" <a@b.example>');
});

test("no platform file uses Resend any more (only the shop copies keep it for a press's own key)", () => {
  const offenders = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        // apps/ are the shop copies, which keep their own Resend fallback for presses that bring their own key.
        // A production build also copies those same shop bundles under the three hosted shells.
        const shopBundle = /^\.\/site\/out\/public\/(app|design|demo)\/assets$/.test(path);
        if (!shopBundle && !["node_modules", ".git", ".claude"].includes(entry.name) && path !== "./apps") walk(path);
      } else if (/\.(m?js)$/.test(entry.name) && !path.endsWith(".test.js") && readFileSync(path, "utf8").includes("RESEND_API_KEY")) offenders.push(path);
    }
  };
  walk(".");
  assert.deepEqual(offenders, []);
});

test("abandoned or unknown shops, bad addresses and missing keys are refused", async () => {
  const { service, mail } = await make({ shop: { status: "abandoned" } });
  await assert.rejects(service.send("moth-press", welcome), /abandoned/);
  await assert.rejects(service.send("nobody-press", welcome), /no shop nobody-press/);
  const ok = await make();
  await assert.rejects(ok.service.send("moth-press", { ...welcome, to: "a@x.com, b@x.com" }), /one email address/);
  await assert.rejects(ok.service.send("moth-press", { ...welcome, idempotencyKey: "" }), /idempotency key/);
  await assert.rejects(ok.service.send("moth-press", { ...welcome, links: { shopAdmin: "javascript:alert(1)" } }), /https/);
  assert.equal(mail.requests.length + ok.mail.requests.length, 0);
});

test("a shop's own email (no template) needs a subject and words, and its HTML is passed as the shop wrote it", async () => {
  const { mail, service } = await make();
  await assert.rejects(service.send("moth-press", { kind: "order-confirmed", to: "reader@example.com", idempotencyKey: "o1" }), /no subject/);
  await service.send("moth-press", { kind: "order-confirmed", to: "reader@example.com", subject: "Your order", html: "<p>Thanks</p>", idempotencyKey: "o1" });
  assert.equal(mail.requests[0].body.html, "<p>Thanks</p>");
  assert.equal(mail.requests[0].body.subject, "Your order");
});

test("the shop door: the right key sends, scoped to the shop; a wrong key or unknown shop gets one answer", async () => {
  const { service, registry, sentLog, mail } = await make();
  const ask = (headers, body = { kind: "order-confirmed", to: "reader@example.com", subject: "Your order", text: "Thanks", idempotencyKey: "order-1" }) =>
    handleShopEmail({ method: "POST", headers, body }, { service, registry, sentLog });
  const good = await ask({ "X-Shop-Id": "moth-press", Authorization: `Bearer ${SHOP_KEY}` });
  assert.equal(good.status, 200);
  assert.equal(mail.requests[0].headers["Idempotency-Key"], "moth-press/order-1");
  const wrong = await ask({ "X-Shop-Id": "moth-press", Authorization: "Bearer not-the-key-0123456789abcdef0123456789" });
  const unknown = await ask({ "X-Shop-Id": "nobody-press", Authorization: `Bearer ${SHOP_KEY}` });
  assert.deepEqual(wrong, unknown);
  assert.equal(wrong.status, 401);
  assert.equal((await handleShopEmail({ method: "GET" }, { service, registry, sentLog })).status, 405);
  assert.equal(mail.requests.length, 1);
});

test("the shop door never swaps a shop's words for a platform template of the same name", async () => {
  const { service, registry, sentLog, mail } = await make();
  const answer = await handleShopEmail(
    { method: "POST", headers: { "x-shop-id": "moth-press", authorization: `Bearer ${SHOP_KEY}` }, body: { kind: OWNER_WELCOME, to: "reader@example.com", subject: "Our news", html: "<p>News</p>", idempotencyKey: "n1" } },
    { service, registry, sentLog },
  );
  assert.equal(answer.status, 200);
  assert.equal(mail.requests[0].body.subject, "Our news");
  assert.equal(mail.requests[0].body.html, "<p>News</p>");
});

test("the shop door stops a shop at its daily limit and says a retry is fine later", async () => {
  const { service, registry, sentLog } = await make();
  const ask = (n) => handleShopEmail(
    { method: "POST", headers: { "x-shop-id": "moth-press", authorization: `Bearer ${SHOP_KEY}` }, body: { kind: "notice", to: "reader@example.com", subject: "Hi", text: "Hi", idempotencyKey: `n${n}` } },
    { service, registry, sentLog, dailyLimit: 2 },
  );
  assert.equal((await ask(1)).status, 200);
  assert.equal((await ask(2)).status, 200);
  const third = await ask(3);
  assert.equal(third.status, 429);
  assert.equal(third.body.retryable, true);
});

test("the shop door: a fault on the platform's side is worth another try, a bad email isn't", async () => {
  const { registry, sentLog, service } = await make({ env: { GMAIL_SENDING: "off" } });
  const ask = (door, patch = {}) => handleShopEmail(
    { method: "POST", headers: { "x-shop-id": "moth-press", authorization: `Bearer ${SHOP_KEY}` }, body: { kind: "order-confirmed", to: "reader@example.com", subject: "Your order", text: "Thanks", idempotencyKey: "o1", ...patch } }, door);
  const off = await ask({ service, registry, sentLog });
  assert.deepEqual([off.status, off.body.retryable], [503, true]);
  const on = await make();
  const down = await ask({ service: { send: async () => { throw new Error("14 UNAVAILABLE"); } }, registry: on.registry, sentLog: on.sentLog });
  assert.deepEqual([down.status, down.body.retryable], [503, true]);
  for (const patch of [{ to: "nobody" }, { subject: "" }, { kind: "" }]) {
    const bad = await ask({ service: on.service, registry: on.registry, sentLog: on.sentLog }, patch);
    assert.deepEqual([bad.status, bad.body.retryable], [400, false]);
  }
});

test("service keys are compared by hash and refuse short or malformed values", () => {
  assert.equal(serviceKeyMatches(SHOP_KEY, hashServiceKey(SHOP_KEY)), true);
  assert.equal(serviceKeyMatches("short", hashServiceKey("short")), false);
  assert.equal(serviceKeyMatches(SHOP_KEY, "nothex"), false);
});

test("every billing email renders for the press, links to the account page and escapes the press's name", () => {
  const settings = { platformName: "Colophon" };
  const data = { planName: "Shop", price: "$39.00", date: "14 November 2026", nextTry: "17 November 2026", link: "https://platform.example/account/billing?shop=moth-press" };
  for (const kind of ["sign-in-link", "trial-ending", "card-needed", "payment-failed", "subscription-cancelled", "subscription-ended", "plan-changed", "card-expiring", "payment-needs-confirming", "payment-received"]) {
    for (const hasCard of [false, true]) {
      const parts = TEMPLATES[kind]({ ...data, hasCard }, { settings, pressName: "Moth <b>Press</b>" });
      assert.ok(parts.subject && parts.text && parts.html, kind);
      assert.match(parts.html, /href="https:\/\/platform\.example\/account\/billing\?shop=moth-press"/, kind);
      assert.doesNotMatch(parts.html, /<b>Press/, kind);
    }
  }
  assert.throws(() => TEMPLATES["card-needed"]({ link: "http://x.example" }, { settings, pressName: "P" }), /https/);
  // The control room's reminder can carry the owner's own line: it comes first, after the greeting, and is escaped.
  for (const kind of ["payment-failed", "payment-needs-confirming"]) {
    const parts = TEMPLATES[kind]({ ...data, note: "Hi Sam, <i>quick</i> nudge." }, { settings, pressName: "Moth Press" });
    assert.match(parts.text, /^Hello,\n\nHi Sam, <i>quick<\/i> nudge\.\n\n/, kind);
    assert.match(parts.html, /Hi Sam, &lt;i&gt;quick&lt;\/i&gt; nudge\./, kind);
  }
});

test("the past-due email says what the card provider needs in plain words and links only to the shop's admin", () => {
  const settings = { platformName: "Colophon" };
  const parts = TEMPLATES["payments-past-due"]({ provider: "Stripe", needs: ["your bank details", "your date of birth"], link: "https://moth-press.web.app/admin#settings/payments/methods" }, { settings, pressName: "Moth <b>Press</b>" });
  assert.equal(parts.subject, "Stripe has paused payments for Moth <b>Press</b>");
  assert.match(parts.text, /Stripe still needs your bank details and your date of birth for Moth <b>Press<\/b>/);
  assert.match(parts.text, /press Continue with Stripe under Payments/);
  assert.match(parts.html, /href="https:\/\/moth-press\.web\.app\/admin#settings\/payments\/methods"/);
  assert.doesNotMatch(parts.html, /<b>Press/);
  assert.throws(() => TEMPLATES["payments-past-due"]({ needs: [], link: "https://x.example" }, { settings, pressName: "P" }), /names nothing/);
});

test("every platform email ends with Colophon's name, mailing address and a contact; shop emails are left alone (15.8)", async () => {
  const env = { PLATFORM_DOMAIN: "colophon.example", PLATFORM_MAILING_ADDRESS: "PO Box 12, Example City ON A1A 1A1" };
  const { mail, service } = await make({ env });
  const data = { links: { shopAdmin: "https://moth-press.web.app/admin" } };
  await service.sendPlatform({ kind: OWNER_WELCOME, to: "owner@example.com", data, idempotencyKey: "p1" });
  await service.sendPlatform({ kind: OWNER_WELCOME, to: "owner@example.com", data, idempotencyKey: "p2" });
  const line = "Colophon, PO Box 12, Example City ON A1A 1A1. Contact: support@colophon.example.";
  for (const request of mail.requests) {
    assert.ok(request.body.text.endsWith(line), "the text ends with the identity line, once");
    assert.equal(request.body.text.split(line).length, 2);
    assert.ok(request.body.html.includes("PO Box 12, Example City ON A1A 1A1"));
  }
  await service.send("moth-press", { ...welcome, idempotencyKey: "s1" });
  assert.ok(!mail.requests.at(-1).body.text.includes("PO Box 12"), "a press's own emails carry the press's words, not Colophon's address");
  // Without an address the line still names the product and the contact.
  const bare = await make({});
  await bare.service.sendPlatform({ kind: OWNER_WELCOME, to: "owner@example.com", data, idempotencyKey: "p3" });
  assert.ok(bare.mail.requests[0].body.text.endsWith("Colophon. Contact: support@platform.example."));
});

test("a launch or waitlist email is refused until Colophon has a mailing address, and says how to stop (15.8)", async () => {
  const invite = { kind: "waitlist-invite", to: "newcomer@example.com", data: { link: "https://colophon.example/join/" }, idempotencyKey: "w1" };
  const bare = await make({});
  await assert.rejects(bare.service.sendPlatform(invite), /PLATFORM_MAILING_ADDRESS is needed/);
  assert.equal(bare.mail.requests.length, 0);
  const { mail, service } = await make({ env: { PLATFORM_MAILING_ADDRESS: "PO Box 12, Example City ON A1A 1A1" } });
  await service.sendPlatform(invite);
  assert.match(mail.requests[0].body.text, /Reply STOP and we'll take you off the list at once/);
  assert.match(mail.requests[0].body.text, /PO Box 12, Example City/);
});

test("a shop's own platform emails speak of what it sells; a books shop's are unchanged (plan 12.18)", async () => {
  const { registry, mail, service } = await make();
  const send = (key) => service.sendPlatform({ kind: "shop-closed", to: "owner@example.com", shopId: "moth-press", data: { pressName: "Moth Press", date: "1 March", link: "https://platform.example/account" }, idempotencyKey: key });
  await send("c1");
  assert.match(mail.requests.at(-1).body.text, /your books, orders, customers and stock/);
  await registry.saveProfile("moth-press", { sells: "clothing" });
  await send("c2");
  assert.match(mail.requests.at(-1).body.text, /your products, orders, customers and stock/);
  // The shop's own name is never changed.
  assert.match(mail.requests.at(-1).body.subject, /^Moth Press is closed/);
});

test("a later Settings change of what the shop sells reaches its platform emails, before the sign-up answer (plan 12.18)", async () => {
  let start = { sells: "music" };
  const { registry, mail, service } = await make({ shopStart: async (shopId) => (shopId === "moth-press" ? start : null) });
  await registry.saveProfile("moth-press", { sells: "books" });
  const send = (key) => service.sendPlatform({ kind: "shop-closed", to: "owner@example.com", shopId: "moth-press", data: { pressName: "Moth Press", date: "1 March", link: "https://platform.example/account" }, idempotencyKey: key });
  await send("s1");
  assert.match(mail.requests.at(-1).body.text, /your products, orders, customers and stock/);
  // Changed back to books in Settings: the books words return.
  start = { sells: "books" };
  await send("s2");
  assert.match(mail.requests.at(-1).body.text, /your books, orders, customers and stock/);
  // The shop's own records can't be read: the profile's answer is used, and the email still goes.
  start = null;
  await registry.saveProfile("moth-press", { sells: "clothing" });
  const failing = await make({ shopStart: async () => { throw new Error("shop database unreachable"); } });
  await failing.registry.saveProfile("moth-press", { sells: "clothing" });
  await failing.service.sendPlatform({ kind: "shop-closed", to: "owner@example.com", shopId: "moth-press", data: { pressName: "Moth Press", date: "1 March", link: "https://platform.example/account" }, idempotencyKey: "s3" });
  assert.match(failing.mail.requests.at(-1).body.text, /your products, orders, customers and stock/);
});

test("a French shop that doesn't sell books gets its French platform emails in its words too (plan 12.18)", async () => {
  const { registry, mail, service } = await make();
  const send = (kind, data, key) => service.sendPlatform({ kind, to: "owner@example.com", shopId: "moth-press", language: "fr", data: { pressName: "Moth Press", ...data }, idempotencyKey: key });
  const closed = { date: "1 March", on: "2027-03-01", link: "https://platform.example/account" };
  await send("shop-closed", closed, "fr1");
  assert.match(mail.requests.at(-1).body.text, /vos livres, commandes/);
  await registry.saveProfile("moth-press", { sells: "clothing" });
  await send("shop-closed", closed, "fr2");
  assert.match(mail.requests.at(-1).body.text, /vos produits, commandes/);
  await send("shop-deletion-warning", { ...closed, days: 30 }, "fr3");
  assert.match(mail.requests.at(-1).body.text, /supprimés : produits, commandes/);
  await send("quiet-shop", { link: "https://shop.example/admin", helpLink: "https://platform.example/help/" }, "fr4");
  assert.match(mail.requests.at(-1).body.text, /ajoutez un nouveau produit/);
  await send("payments-moved", { to: "platform" }, "fr5");
  assert.match(mail.requests.at(-1).body.text, /Vos produits, vos commandes/);
  await send("data-export-ready", { link: "https://platform.example/export", until: "2027-03-01", asked: "owner" }, "fr6");
  assert.match(mail.requests.at(-1).body.text, /contient vos produits, commandes/);
  for (const r of mail.requests.slice(1)) assert.doesNotMatch(r.body.text, /\blivres?\b|maison d'édition/, r.body.subject);
  // The shop's own name is never changed.
  assert.match(mail.requests.at(-1).body.subject, /Moth Press/);
});

test("a platform email keeps what it said for the control room, except emails that carry a way in", async () => {
  const { sentLog, service } = await make();
  await service.sendPlatform({ kind: "first-sale-tips", to: "owner@example.com", shopId: "moth-press", idempotencyKey: "tips-1", data: { pressName: "Moth Press" } });
  const tips = await sentLog.get("tips-1");
  assert.match(tips.subject, /first order/);
  assert.match(tips.text, /Share your shop/);
  await service.sendPlatform({ kind: "sign-in-code", to: "owner@example.com", shopId: "moth-press", idempotencyKey: "code-1", data: { code: "123456", minutes: 10 } });
  const code = await sentLog.get("code-1");
  assert.equal(code.copy, "withheld");
  assert.equal(code.text, undefined);
});

test("an email that already asks for a reply doesn't ask again in its footer; a code email shows the code large", () => {
  const settings = { platformName: "Colophon" };
  const tips = TEMPLATES["first-sale-tips"]({}, { settings, pressName: "Moth Press" });
  assert.equal((tips.text.match(/reply to this email/gi) ?? []).length, 1);
  assert.match(tips.text, /\n\nSent by Colophon\.$/);
  const plain = TEMPLATES["payment-failed"]({ price: "$39.00", nextTry: "17 November 2026", link: "https://platform.example/b" }, { settings, pressName: "Moth Press" });
  assert.match(plain.text, /Sent by Colophon\. Reply to this email if you need a hand\.$/);
  const code = TEMPLATES["sign-in-code"]({ code: "042917" }, { settings });
  assert.match(code.html, /font-size:32px[^>]*>042917<\/div>/);
  assert.doesNotMatch(plain.html, /font-size:32px/);
});

test("email body: links can be tapped, references keep their dash, typed breaks stay, the second button is outlined", () => {
  const parts = layout({
    subject: "Your receipt (COL-0042)",
    paragraphs: ["Turn it off here: https://platform.example/off?a=1&b=2. Thanks.", "First line\nSecond <b>line</b>", "• One thing"],
    buttons: [["Main", "https://platform.example/a"], ["Other", "https://platform.example/b"]],
  });
  assert.match(parts.html, /<a href="https:\/\/platform\.example\/off\?a=1&amp;b=2"[^>]*>https:\/\/platform\.example\/off\?a=1&amp;b=2<\/a>\. Thanks\./);
  assert.match(parts.html, /<span style="white-space:nowrap">COL-0042<\/span>/);
  assert.match(parts.html, /First line<br>Second &lt;b&gt;line&lt;\/b&gt;/);
  assert.match(parts.html, /text-indent:-16px[^>]*>•&nbsp;&nbsp;One thing/);
  assert.match(parts.html, /background:#1f1e1b;color:#ffffff[^>]*>Main</);
  assert.match(parts.html, /border:2px solid #1f1e1b;color:#1f1e1b[^>]*>Other</);
  assert.equal(parts.text.includes("<"), true); // the plain part is the words as written, untouched
});

test("a time a job wrote down reads as people write it, in every email that carries one", () => {
  const settings = { platformName: "Colophon", platformUrl: "https://platform.example", supportEmail: "help@platform.example" };
  const context = { settings, pressName: "Moth Press" };
  const at = "2026-12-28T15:04:12.345Z";
  assert.match(TEMPLATES["new-device"]({ browser: "Chrome on a Mac", at }, context).text, /Chrome on a Mac, on December 28, 2026 at 3:04 PM \(UTC\)\./);
  assert.match(TEMPLATES["recovery-approved"]({ oldEmail: "old@example.com", newEmail: "new@example.com", holdUntil: at }, context).text, /It will move after December 28, 2026 at 3:04 PM \(UTC\)\./);
  const samples = PLATFORM_EMAILS.map((e) => [e.kind, previewEmail(e.kind, { settings }).text]);
  assert.deepEqual(samples.filter(([, text]) => /\d{4}-\d{2}-\d{2}T\d{2}/.test(text)), []);
});

test("a list keeps its room before the words after it, and an amount the title already says isn't said twice", () => {
  const { html } = layout({ subject: "List", paragraphs: ["Before", "• One", "✓ Two", "After"] });
  assert.match(html, /margin:0 0 8px;[^>]*>•&nbsp;&nbsp;One/);
  assert.match(html, /margin:0 0 16px;[^>]*>✓&nbsp;&nbsp;Two/);
  assert.doesNotMatch(tileHtml("You don't need to pay $7.40", { figure: "$7.40" }), /font-size:44px/);
  assert.match(tileHtml("Your receipt", { figure: "$7.40" }), /font-size:44px[^>]*>\$7\.40</);
});

test("retryable Gmail failures queue into outbox and drainOutbox delivers them later", async () => {
  let clock = Date.parse("2026-12-06T12:00:00Z");
  let failSend = true;
  const outboxMap = new Map();
  const outbox = {
    async put(id, item) { outboxMap.set(id, item); },
    async listDue(nowIso, limit) { return [...outboxMap.values()].filter((x) => x.status === "waiting" && x.nextAt <= nowIso).slice(0, limit); },
    async remove(id) { outboxMap.delete(id); },
  };
  const sentLogMap = new Map();
  const sentLog = {
    async get(k) { return sentLogMap.get(k) ?? null; },
    async put(k, v) { sentLogMap.set(k, v); },
    async findSent() { return null; },
  };
  const fetch = async (url) => {
    if (url.includes("iamcredentials")) return { ok: true, status: 200, json: async () => ({ signedJwt: "jwt" }) };
    if (url.includes("oauth2.googleapis.com")) return { ok: true, status: 200, json: async () => ({ access_token: "tok", expires_in: 3600 }) };
    if (failSend) return { ok: false, status: 503, json: async () => ({ error: { status: "UNAVAILABLE", message: "busy" } }) };
    return { ok: true, status: 200, json: async () => ({ id: "gmail-ok" }) };
  };
  const emailSvc = createEmailService({
    env: { GMAIL_SENDING: "on", PLATFORM_PROJECT: "lmb-platform-test", PLATFORM_MAILING_ADDRESS: "123 Example Street, Toronto, ON" },
    fetch,
    token: async () => "meta",
    registry: { getShop: async () => ({ shopId: "moth-press", pressName: "Moth Press", ownerEmail: "owner@example.com" }) },
    sentLog,
    outbox,
    now: () => new Date(clock),
    sleep: async () => {},
  });
  await assert.rejects(() => emailSvc.sendPlatform({ kind: "payment-failed", to: "owner@example.com", idempotencyKey: "k-outbox-1", data: { price: "$5", nextTry: "tomorrow", link: "https://platform.example" } }));
  assert.equal(outboxMap.size, 1);

  failSend = false;
  clock += 6 * 60_000;
  const drained = await emailSvc.drainOutbox();
  assert.deepEqual(drained, { sent: 1, retry: 0, failed: 0 });
  assert.equal(outboxMap.size, 0);
});
