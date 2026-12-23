// Admin › Stock › Reorder › Order more › "Email the order": an order from the shop to the people who print or make what
// it sells. Called through the admin-only sendTestEmail function (`action: "supplierOrder"`, requireAdmin), only on the
// owner's press, and sent through sendEmail (the owner's sender and reply address, logged like every other send).
// The order itself is kept in the stockroom's records by the page; this only words the email. Amounts arrive as text
// already written in the shop's money.
const { cleanRecipients, cleanSubject } = require("./emailOutbox");
const { pressName } = require("./shared/shopIdentity");

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const line = (v, max) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, max);
const MAX_LINES = 200;

class OrderProblem extends Error {}

/** Pure: the order email. Throws OrderProblem when the address or the lines are unusable. */
function buildSupplierOrder(input, { shopName = "" } = {}) {
  const from = line(input?.from, 120) || String(shopName || "").trim() || pressName(null);
  const to = cleanRecipients(String(input?.to || ""));
  if (!to || to.length !== 1) throw new OrderProblem("That isn't an email address the order can go to.");
  const lines = (Array.isArray(input?.lines) ? input.lines : []).map(l => ({ title: line(l?.title, 200), qty: Math.floor(Number(l?.qty)), amount: line(l?.amount, 40) }))
    .filter(l => l.title && Number.isFinite(l.qty) && l.qty > 0);
  if (!lines.length) throw new OrderProblem("The order needs at least one thing on it.");
  if (lines.length > MAX_LINES) throw new OrderProblem(`An order can hold ${MAX_LINES} lines. Send the rest as a second order.`);
  const number = Math.floor(Number(input?.number)) || 0;
  const supplier = line(input?.supplier, 120);
  const total = line(input?.total, 40);
  const neededBy = line(input?.neededBy, 60);
  const note = String(input?.note ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 2000);
  const subject = cleanSubject(`Order${number ? ` ${number}` : ""} from ${from}`);
  const cell = "padding:10px 0;border-bottom:1px solid #e4e1da;";
  const priced = lines.some(l => l.amount);
  const table = lines.map(l => `<tr><td style="${cell}">${esc(l.qty)} × ${esc(l.title)}</td>${priced ? `<td align="right" style="${cell}white-space:nowrap;">${esc(l.amount)}</td>` : ""}</tr>`).join("");
  const sum = priced && total ? `<tr><td style="padding:10px 0;"><strong>Total</strong></td><td align="right" style="padding:10px 0;white-space:nowrap;"><strong>${esc(total)}</strong></td></tr>` : "";
  const html = `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;line-height:1.55;">
        <p style="margin:0 0 16px;">Hello ${esc(supplier || "there")},</p>
        <p style="margin:0 0 16px;">We'd like to order:</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid #e4e1da;margin:0 0 20px;">${table}${sum}</table>
        ${neededBy ? `<p style="margin:0 0 16px;">Needed by ${esc(neededBy)}.</p>` : ""}
        ${note ? `<p style="white-space:pre-wrap;margin:0 0 16px;">${esc(note)}</p>` : ""}
        <p style="margin:0;">Thank you,<br>${esc(from)}</p>
      </div>`;
  return { to: to[0], subject, html };
}

/** Handle the action. deps: { sendEmail, secret, setupName }. Returns { status, json }. */
async function handleSupplierOrder(reqBody, { sendEmail, secret, setupName = "" }) {
  let email;
  try {
    email = buildSupplierOrder(reqBody, { shopName: setupName });
  } catch (err) {
    if (err instanceof OrderProblem) return { status: 400, json: { error: err.message } };
    throw err;
  }
  try {
    // Never queued: the page says at once whether it went, so the owner never sends the same order twice.
    await sendEmail({ to: email.to, subject: email.subject, html: email.html, secret, queue: "", about: {} });
  } catch (err) {
    console.error("supplier order not sent:", err?.message || err);
    return { status: 502, json: { error: "The order wasn't sent. Try again in a moment, or download it and send it yourself." } };
  }
  return { status: 200, json: { sent: true, to: email.to, subject: email.subject } };
}

module.exports = { buildSupplierOrder, handleSupplierOrder };
