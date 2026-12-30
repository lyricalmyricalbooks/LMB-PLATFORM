// Admin › Stockroom › Stockists › Mark paid › "Email a receipt": tells a stockist their payment arrived.
// Called through the admin-only sendTestEmail function (`action: "stockistReceipt"`, requireAdmin) and only when the
// owner presses the button; sent through sendEmail (the owner's sender, logged to emailLog like every other send).
// The invoice itself lives in the stockroom's records, which the page has just saved; this only words the email.
const { cleanRecipients, cleanSubject } = require("./emailOutbox");
const { pressName } = require("./shared/shopIdentity");

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const line = (v, max) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, max);

class ReceiptProblem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** Pure: the receipt email. Throws ReceiptProblem when the address or the details are unusable. */
function buildStockistReceipt(input, { shopName = "" } = {}) {
  shopName = String(shopName || "").trim() || pressName(null);
  const to = cleanRecipients(String(input?.to || ""));
  if (!to || to.length !== 1) throw new ReceiptProblem(400, "This stockist has no valid email address.");
  const invoiceNum = line(input?.invoiceNum, 60);
  const amount = line(input?.amount, 40);
  const paidOn = line(input?.paidOn, 40);
  const name = line(input?.stockistName, 120);
  if (!amount) throw new ReceiptProblem(400, "The receipt needs the amount paid.");
  const note = String(input?.note ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 1000);
  const subject = cleanSubject(`Payment received${invoiceNum ? ` for ${invoiceNum}` : ""} — ${shopName}`);
  const html = shell(shopName, `
        <p style="margin:0 0 16px;">Hi ${esc(name || "there")},</p>
        <p style="margin:0 0 16px;">Thank you, we received your payment of <strong>${esc(amount)}</strong>${invoiceNum ? ` for invoice <strong>${esc(invoiceNum)}</strong>` : ""}${paidOn ? ` on ${esc(paidOn)}` : ""}. It is marked paid.</p>
        ${note ? `<p style="white-space:pre-wrap;margin:0 0 16px;">${esc(note)}</p>` : ""}
        <p style="margin:0;">${esc(shopName)}</p>`);
  return { to: to[0], subject, html };
}

/** The shop's name as its emails sign it. */
async function readShopName(db, setupName) {
  try {
    const website = (await db.collection("settings").doc("website").get()).data() || {};
    return String(website.communications?.fromName || "").trim() || pressName(website, setupName);
  } catch (err) {
    console.warn("Stockist email: the shop's name could not be read:", err?.message || err);
    return pressName(null, setupName);
  }
}

/** Handle the action. deps: { db, sendEmail, secret, setupName }. Returns { status, json }. */
async function handleStockistReceipt(reqBody, { db, sendEmail, secret, setupName = "" }) {
  const shopName = await readShopName(db, setupName);
  let email;
  try {
    email = buildStockistReceipt(reqBody, { shopName });
  } catch (err) {
    if (err instanceof ReceiptProblem) return { status: err.status, json: { error: err.message } };
    throw err;
  }
  try {
    await sendEmail({ to: email.to, subject: email.subject, html: email.html, secret, queue: "", about: {} });
  } catch (err) {
    return { status: 502, json: { error: `The receipt was not sent: ${String(err?.message || "the email service refused it").slice(0, 300)}` } };
  }
  return { status: 200, json: { sent: true, to: email.to, subject: email.subject } };
}

/**
 * Pure: an owner-written note to one stockist (the invoice reminder, worded in the admin by the stockroom's own
 * buildReminderEmail). Plain text only: every paragraph is escaped, so nothing but words reaches the email.
 *
 * An invoice or its reminder also sends `bill` ({ title, rows: [[label, value]], total: [label, value], pay: { label, url }, more })
 * and is laid out as the shop's bill with a real Pay button. The button only ever opens this shop's own pay page
 * (`payBase`, invoicePay.js); any other https address is written out as words, as in a plain note.
 */
const PAY_TOKEN = /^[a-f0-9]{32}$/;
function buildStockistNote(input, { shopName = "", payBase = "" } = {}) {
  const to = cleanRecipients(String(input?.to || ""));
  if (!to || to.length !== 1) throw new ReceiptProblem(400, "That isn't a full email address. Check it and try again.");
  const subject = cleanSubject(line(input?.subject, 200));
  const text = String(input?.text ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 4000);
  if (!subject || !text) throw new ReceiptProblem(400, "The email needs a subject and words.");
  const asParas = (words) => words.split(/\n{2,}/).map((p) => `<p style="white-space:pre-wrap;margin:0 0 16px;">${esc(p)}</p>`).join("");
  const paras = asParas(text);
  const bill = input?.bill && typeof input.bill === "object" ? input.bill : null;
  if (bill) return { to: to[0], subject, html: billHtml(bill, { paras, asParas, shopName: String(shopName || "").trim() || pressName(null), payBase }) };
  return { to: to[0], subject, html: shell(String(shopName || "").trim() || pressName(null), paras) };
}

const FONT = "font-family:Archivo,'Helvetica Neue',Arial,sans-serif;color:#1f1e1b;";

/** The shop's look around any words to a business: its name on the mint tile, then a white card. */
function shell(shopName, inner) {
  return `<div style="background:#efede8;padding:24px 12px;"><div style="${FONT}max-width:560px;margin:0 auto;font-size:16px;line-height:1.55;">
    <div style="background:#a9e8c6;border-radius:24px;padding:22px 28px;font-size:19px;font-weight:700;">${esc(shopName)}</div>
    <div style="background:#ffffff;border-radius:24px;padding:28px;margin-top:12px;">${inner}
    </div></div></div>`;
}

/** The bill's layout: tables and inline styles, so every mail app draws it. */
function billHtml(bill, { paras, asParas, shopName, payBase }) {
  const font = FONT;
  const pair = (v) => [line(v?.[0], 300), line(v?.[1], 40)];
  const row = ([label, value], strong) => `<tr><td style="${font}font-size:16px;line-height:1.4;padding:14px 12px 14px 0;border-top:1px solid #e4e1da;${strong ? "font-weight:700;" : ""}">${esc(label)}</td><td align="right" style="${font}font-size:16px;line-height:1.4;padding:14px 0;border-top:1px solid #e4e1da;white-space:nowrap;vertical-align:top;${strong ? "font-weight:700;" : ""}">${esc(value)}</td></tr>`;
  const rows = (Array.isArray(bill.rows) ? bill.rows : []).slice(0, 200).map(pair).filter(([label]) => label).map((r) => row(r, false)).join("");
  const total = Array.isArray(bill.total) ? row(pair(bill.total), true) : "";
  const url = String(bill.pay?.url || "");
  const mine = !!payBase && url.startsWith(payBase) && PAY_TOKEN.test(url.slice(payBase.length));
  const button = mine ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;"><tr><td align="center" bgcolor="#1f1e1b" style="border-radius:999px;background:#1f1e1b;"><a href="${esc(url)}" style="${font}display:block;padding:18px 24px;font-size:17px;font-weight:600;line-height:1.3;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(line(bill.pay?.label, 60) || "Pay by card")}</a></td></tr></table>`
    // A link from the older stockroom is the card company's own address: written out as words, never as a button.
    : /^https:\/\/[^\s"'<>]{4,500}$/i.test(url) ? asParas(`${line(bill.pay?.label, 60) || "Pay by card"}: ${url}`) : "";
  const more = String(bill.more ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 4000);
  const title = line(bill.title, 120);
  return shell(shopName, `
      ${title ? `<h1 style="${font}font-size:28px;line-height:1.2;letter-spacing:-.02em;font-weight:700;margin:0 0 16px;">${esc(title)}</h1>` : ""}
      ${paras}
      ${rows || total ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 4px;border-bottom:1px solid #e4e1da;">${rows}${total}</table>` : ""}
      ${button}
      ${more ? `<div style="margin-top:20px;">${asParas(more)}</div>` : ""}
      <p style="margin:18px 0 0;font-size:14px;color:#67635b;">Questions? Reply to this email and it reaches ${esc(shopName)}.</p>`);
}

async function handleStockistNote(reqBody, { db, sendEmail, secret, setupName = "", siteUrl = "" }) {
  let email;
  try {
    email = buildStockistNote(reqBody, { shopName: await readShopName(db, setupName), payBase: siteUrl ? `${siteUrl}/track?invoicePay=` : "" });
  } catch (err) {
    if (err instanceof ReceiptProblem) return { status: err.status, json: { error: err.message } };
    throw err;
  }
  try {
    await sendEmail({ to: email.to, subject: email.subject, html: email.html, secret, queue: "", about: {} });
  } catch (err) {
    return { status: 502, json: { error: `The email was not sent: ${String(err?.message || "the email service refused it").slice(0, 300)}` } };
  }
  return { status: 200, json: { sent: true, to: email.to } };
}

module.exports = { shell, buildStockistReceipt, handleStockistReceipt, buildStockistNote, handleStockistNote, ReceiptProblem };
