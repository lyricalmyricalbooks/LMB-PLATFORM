// One email with many receipts inside it (Gmail's "Forward as attachment"): each is handed over as its own.
import test from "node:test";
import assert from "node:assert/strict";
import { fakeRegistry } from "../../setup/fakes.js";
import { hashServiceKey } from "../email/http.js";
import { bestFile, createReceiptMail, missedFiles } from "./index.js";
import { attachedEmails, parseMessage } from "./mailbox.js";
import { headerText, parseEmailFile } from "./mime.js";
import { orderFacts, receiptLink, sentThroughDrive, skipReason } from "./signals.js";
import { emailFile, fakeReceiptGmail, gmailBatch, gmailMessage } from "./fakes.js";

const ENV = { RECEIPT_MAIL: "on", GMAIL_ACCOUNT: "platform-mail@lmb-platform-prod.iam.gserviceaccount.com", PLATFORM_DOMAIN: "colophon.example" };
const KEY = "moth-press-service-key-0123456789abcdef";
const PDF = { name: "invoice-118.pdf", type: "application/pdf", bytes: Buffer.from("%PDF-1.4 pretend invoice") };

async function build() {
  const registry = fakeRegistry();
  for (const id of ["moth-press", "fern-goods"]) await registry.createShop(id, { shopId: id, status: "live", serviceKeyHash: hashServiceKey(KEY) });
  const google = fakeReceiptGmail();
  const receipts = createReceiptMail({ env: ENV, fetch: google.fetch, token: async () => "server-token", registry, now: () => new Date("2026-11-12T16:00:00Z") });
  const call = (op, args = {}, shop = "moth-press") => receipts.shopCall({ headers: { "X-Shop-Id": shop, Authorization: `Bearer ${KEY}` }, body: { op, args } });
  const pull = (have = []) => call("receipts.pull", { have, split: true });
  return { registry, google, call, pull, address: (await call("receipts.start")).address };
}
const receipt = (n, extra = {}) => ({ from: `Shop ${n} <hello@shop${n}.example>`, subject: `Receipt ${n}`, date: `Tue, 0${n} Feb 2026 10:00:00 -0500`, text: `Total $${n}0.00`, ...extra });

test("one email with five receipts inside is handed over as five, three at a time, each with its own sender, day and file", async () => {
  const w = await build();
  w.google.add(gmailBatch({ id: "18f00000000000a1", to: w.address, emails: [receipt(1, { files: [PDF] }), receipt(2), receipt(3), receipt(4), receipt(5)] }));
  const first = await w.pull();
  assert.deepEqual(first.emails.map((e) => [e.id, e.from, e.subject, e.receivedAt.slice(0, 10), e.text]), [1, 2, 3].map((n) => [`18f00000000000a1_${n}`, `Shop ${n} <hello@shop${n}.example>`, `Receipt ${n}`, `2026-02-0${n}`, `Total $${n}0.00`]));
  assert.deepEqual(first.emails[0].batch, { id: "18f00000000000a1", of: 5 });
  assert.equal(Buffer.from(first.emails[0].file.data, "base64").toString(), PDF.bytes.toString());
  assert.equal(first.more, true);
  const second = await w.pull(first.emails.map((e) => e.id));
  assert.deepEqual(second.emails.map((e) => e.id), ["18f00000000000a1_4", "18f00000000000a1_5"]);
  assert.equal(second.more, false);
  assert.equal(w.google.opened.raw, 1, "the big email is fetched once, not once per three");
  assert.equal((await w.registry.getShop("moth-press")).receiptMail.handed, 5, "each receipt counts towards the day");
  assert.equal((await w.call("receipts.file", { id: "18f00000000000a1_1" })).file.name, "invoice-118.pdf");
});

test("a very big forward is handed over whole, and one too big to take apart asks for fewer at a time", async () => {
  const w = await build();
  const many = (n) => Array.from({ length: n }, (_, i) => ({ from: "Shop <a@shop.example>", subject: `Receipt ${i + 1}`, text: "Total $4.00" }));
  w.google.add(gmailBatch({ id: "18f00000000000b1", to: w.address, emails: many(250) }));
  assert.deepEqual((await w.pull()).emails[0].batch, { id: "18f00000000000b1", of: 250 });
  const other = await build();
  other.google.add(gmailBatch({ id: "18f00000000000b2", to: other.address, emails: many(1001) }));
  const { emails } = await other.pull();
  assert.deepEqual(emails.map((e) => [e.id, e.drive, e.batch, e.file]), [["18f00000000000b2", true, undefined, undefined]]);
});

test("a receipt from inside never bins the rest; the whole email goes when its own id is done", async () => {
  const w = await build();
  w.google.add(gmailBatch({ id: "18f00000000000a2", to: w.address, emails: [receipt(1), receipt(2)] }));
  assert.deepEqual(await w.call("receipts.done", { ids: ["18f00000000000a2_1"] }), { done: 0 });
  assert.equal(w.google.box.size, 1);
  assert.deepEqual(await w.call("receipts.done", { ids: ["18f00000000000a2"] }), { done: 1 });
  assert.deepEqual(w.google.binned, ["18f00000000000a2"]);
});

test("the wall is the outer email's headers: an attached email naming another shop's address opens nothing for that shop", async () => {
  const w = await build();
  const fern = (await w.call("receipts.start", {}, "fern-goods")).address;
  w.google.add(gmailBatch({ id: "18f00000000000a3", to: w.address, emails: [receipt(1, { to: fern })], headers: { "X-Note": fern } }));
  assert.deepEqual((await w.call("receipts.pull", { have: [], split: true }, "fern-goods")).emails, []);
  await assert.rejects(w.call("receipts.file", { id: "18f00000000000a3_1" }, "fern-goods"), /no longer in the receipts mailbox/);
  assert.equal((await w.pull()).emails.length, 1);
});

test("a shop not updated yet still gets the email as one", async () => {
  const w = await build();
  w.google.add(gmailBatch({ id: "18f00000000000a4", to: w.address, note: "Two bills, $30.00", emails: [receipt(1), receipt(2)] }));
  const { emails } = await w.call("receipts.pull", { have: [] });
  assert.deepEqual(emails.map((e) => [e.id, e.batch]), [["18f00000000000a4", undefined]]);
});

test("the day's limit counts each receipt and says so, so the page can tell the owner the rest come tomorrow", async () => {
  const w = await build();
  const row = await w.registry.getShop("moth-press");
  await w.registry.updateShop("moth-press", { receiptMail: { ...row.receiptMail, day: "2026-11-12", handed: 149 } });
  w.google.add(gmailBatch({ id: "18f00000000000a5", to: w.address, emails: [receipt(1), receipt(2)] }));
  const pulled = await w.pull();
  assert.deepEqual([pulled.emails.length, pulled.more, pulled.limited], [1, false, true]);
});

test("the owner's own photo or PDF sent along with other emails is kept as one more receipt", async () => {
  const w = await build();
  const message = gmailBatch({ id: "18f00000000000a6", to: w.address, emails: [receipt(1)] });
  message.payload.parts.push({ mimeType: "application/pdf", filename: "taxi.pdf", body: { data: PDF.bytes.toString("base64url"), size: PDF.bytes.length } });
  w.google.add(message);
  assert.deepEqual((await w.pull()).emails.map((e) => [e.id, e.file?.name]), [["18f00000000000a6_0", "taxi.pdf"], ["18f00000000000a6_1", undefined]]);
});

test("attached emails Gmail already opened are used as they are, without fetching the whole email", async () => {
  const w = await build();
  const message = gmailBatch({ id: "18f00000000000a7", to: w.address, emails: [receipt(1)] });
  message.payload.parts.at(-1).parts = [parseEmailFile(Buffer.from(emailFile(receipt(1))))];
  w.google.add(message);
  assert.equal((await w.pull()).emails[0].subject, "Receipt 1");
  assert.equal(w.google.opened.raw, 0);
});

test("an email file: encoded words, quoted-printable, character sets, folded headers and an .eml sent as a plain file", () => {
  assert.equal(headerText("=?utf-8?B?UmXDp3U=?= =?iso-8859-1?Q?_caf=E9?="), "Reçu café");
  const file = (text) => Buffer.from(text.replace(/\n/g, "\r\n"), "latin1");
  const inner = "From: Caf\xe9 <a@cafe.example>\nSubject: =?utf-8?Q?Re=C3=A7u?=\n =?utf-8?Q?_n=C2=BA_7?=\nContent-Type: text/plain; charset=iso-8859-1\nContent-Transfer-Encoding: quoted-printable\n\nTotal: 12,50 =80 pay=E9 =\nmerci\n";
  const parsed = parseMessage({ id: "m", payload: parseEmailFile(file(inner)) });
  assert.equal(parsed.subject, "Reçu nº 7");
  assert.match(parsed.text, /payé merci/);
  const outer = parseEmailFile(file(`Content-Type: multipart/mixed;\n boundary=b1\n\n--b1\nContent-Type: application/octet-stream; name="bill.eml"\nContent-Transfer-Encoding: base64\n\n${file(inner).toString("base64")}\n--b1--\n`));
  assert.equal(attachedEmails(outer).length, 1);
  assert.equal(attachedEmails(outer)[0].parts[0].headers.find((h) => h.name === "Subject").value, "Reçu nº 7");
  // Broken input never throws.
  for (const bad of ["", "no headers at all", "Content-Type: multipart/mixed; boundary=x\n\n--x\n--x\n", "Content-Type: multipart/mixed\n\nabc"]) assert.doesNotThrow(() => parseEmailFile(file(bad)));
});

test("a long hostile email is read in good time", () => {
  const started = Date.now();
  const deep = Array.from({ length: 400 }, (_, i) => `Content-Type: multipart/mixed; boundary=b${i}\r\n\r\n--b${i}\r\n`).join("");
  parseEmailFile(Buffer.from(deep));
  parseEmailFile(Buffer.from(`Content-Type: multipart/mixed; boundary=b\r\n\r\n${"--b\r\n".repeat(200_000)}`));
  parseEmailFile(Buffer.from(`Content-Type: text/plain; ${"a=\"".repeat(20_000)}\r\n\r\nx`));
  const digits = "9".repeat(12_000);
  skipReason({ subject: digits, text: `${digits} total ${digits}` });
  receiptLink("<a ".repeat(50_000));
  receiptLink("<a href=x>view ".repeat(20_000));
  orderFacts(`schema.org ${"application/ld+json>".repeat(20_000)}`);
  assert.ok(Date.now() - started < 3000, `${Date.now() - started} ms`);
});

test("set aside unread: a delivery notice or an email with no amount; a file or an amount is always read", () => {
  assert.equal(skipReason({ subject: "Your order has shipped", text: "Total $40.00" }), "notice");
  assert.equal(skipReason({ subject: "Spring newsletter", text: "Our 2026 fair opens at 10" }), "no-amount");
  assert.equal(skipReason({ subject: "Your order has shipped", text: "", hasFile: true }), "");
  assert.equal(skipReason({ subject: "Your order", text: "Thanks!", total: "42.50" }), "", "the amount is only in the hidden order facts");
  for (const text of ["Total $42.50", "12,50 €", "CAD 18", "Amount charged: 1,204.00"]) assert.equal(skipReason({ subject: "Order", text }), "", text);
});

test("an order's hidden facts, a receipt behind a button and a forward through Google Drive are named", () => {
  const html = `<script type="application/ld+json">{"@context":"http://schema.org","@type":"Order","merchant":{"@type":"Organization","name":"Paper Supply Co"},"orderNumber":"A-118","priceCurrency":"CAD","price":"1,042.50","orderDate":"2026-02-03T10:00:00-05:00"}</script><p>Thanks</p>`;
  assert.deepEqual(orderFacts(html), { vendor: "Paper Supply Co", total: "1042.50", currency: "CAD", number: "A-118", date: "2026-02-03" });
  assert.equal(orderFacts("<p>schema.org</p>"), null);
  assert.equal(receiptLink('<a href="https://pay.example/r/1?a=1&amp;b=2" style="x"><b>View your receipt</b></a>'), "https://pay.example/r/1?a=1&b=2");
  assert.equal(receiptLink('<a href="javascript:alert(1)">View receipt</a><a href="https://x.example">Our shop</a>'), "");
  assert.equal(sentThroughDrive({ text: "https://drive.google.com/file/d/abc/view" }), true);
  assert.equal(parseMessage(gmailMessage({ id: "m", to: "a@b.example", html })).order.number, "A-118");
});

test("a file too big or of a kind we can't open is named, and never hides one that fits", async () => {
  const w = await build();
  const big = { name: "scan.pdf", type: "application/pdf", bytes: Buffer.alloc(5 * 1024 * 1024 + 1) };
  const heic = { name: "IMG_2041.HEIC", type: "application/octet-stream", bytes: Buffer.alloc(30_000) };
  const photo = { name: "photo.jpg", type: "image/jpeg", bytes: Buffer.alloc(30_000) };
  const add = (id, files, text = "") => w.google.add(gmailMessage({ id, to: w.address, text, files }));
  add("18f0000000000001", [big]); add("18f0000000000002", [heic]); add("18f0000000000003", [big, photo]);
  const emails = [...(await w.pull()).emails];
  const of = (id) => emails.find((e) => e.id === id);
  assert.deepEqual(of("18f0000000000001").missed, [{ name: "scan.pdf", why: "big" }]);
  assert.equal(of("18f0000000000001").skip, "no-amount", "nothing in it to read, so it costs nothing");
  assert.deepEqual(of("18f0000000000002").missed, [{ name: "IMG_2041.HEIC", why: "type" }]);
  assert.equal(of("18f0000000000003").file.name, "photo.jpg");
  assert.deepEqual(of("18f0000000000003").missed, [{ name: "scan.pdf", why: "big" }]);
  add("18f0000000000004", [PDF, heic]); add("18f0000000000005", [PDF, { name: "invite.ics", type: "text/calendar", bytes: Buffer.from("x") }]);
  const next = (await w.pull(emails.map((e) => e.id))).emails;
  assert.deepEqual(next.map((e) => [e.file.name, e.missed]), [["invoice-118.pdf", undefined], ["invoice-118.pdf", undefined]]);
});

test("a photo we can't open, sent along with forwarded emails, is still mentioned", async () => {
  const w = await build();
  const heic = { name: "IMG_1.heic", type: "image/heic", bytes: Buffer.alloc(30_000) };
  w.google.add(gmailBatch({ id: "18f00000000000c9", to: w.address, emails: [receipt(1)], files: [heic] }));
  const { emails } = await w.pull();
  assert.deepEqual(emails.map((e) => [e.id, e.missed]), [["18f00000000000c9_0", [{ name: "IMG_1.heic", why: "type" }]], ["18f00000000000c9_1", undefined]]);
});

test("a second PDF that may be another cost is named; terms, and an invoice beside its receipt, are not", () => {
  const pdf = (name, size = 1000) => ({ name, type: "application/pdf", size });
  const more = (...names) => { const files = names.map((n) => pdf(n)), kept = bestFile(files); return [kept.name, ...missedFiles({ files }, kept).map((f) => `${f.why}:${f.name}`)]; };
  assert.deepEqual(more("INV-1.pdf", "INV-2.pdf"), ["INV-1.pdf", "more:INV-2.pdf"]);
  assert.deepEqual(more("invoice.pdf", "invoice.pdf"), ["invoice.pdf", "more:invoice.pdf"]);
  assert.deepEqual(more("Invoice-A1.pdf", "Receipt-77.pdf"), ["Invoice-A1.pdf"]);
  assert.deepEqual(more("Facture_12.pdf", "Reçu_12.pdf"), ["Facture_12.pdf"]);
  assert.deepEqual(more("Invoice-1.pdf", "Receipt-1.pdf", "Invoice-2.pdf", "Receipt-2.pdf"), ["Invoice-1.pdf", "more:Invoice-2.pdf"]);
  assert.deepEqual(more("Terms_and_Conditions.pdf", "Invoice-9.pdf", "packing slip.pdf"), ["Invoice-9.pdf"]);
  assert.deepEqual(more("Terms.pdf"), ["Terms.pdf"]);
  assert.deepEqual(missedFiles({ files: [pdf("a.pdf"), { name: "logo.png", type: "image/png", size: 50_000 }] }, pdf("a.pdf")), []);
});
