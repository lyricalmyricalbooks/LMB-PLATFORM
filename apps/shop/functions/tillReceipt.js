// A receipt emailed to a buyer from the Fair till (Stockroom › Sell in person). The sale itself is recorded on the
// owner's device and in the stock records; this only sends what the till shows. Owner and staff only, and limited so
// the shop's address can't be used to send mail in bulk. Tested in tillReceipt.test.js.
const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const clean = (value, max) => String(value ?? "").replace(/[\r\n<>]/g, " ").trim().slice(0, max);
const amount = value => (Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) < 1e7 ? Math.round(Number(value) * 100) / 100 : null);

/** The sale as the till sends it, checked; null when it can't be a receipt. */
function readReceipt(body) {
  const email = String(body?.email ?? "").trim();
  if (email.length > 254 || !EMAIL.test(email)) return { problem: "Check the email address." };
  const currency = /^[A-Z]{3}$/.test(body?.currency) ? body.currency : "";
  const lines = (Array.isArray(body?.lines) ? body.lines : []).slice(0, 100)
    .map(line => ({ title: clean(line?.title, 160), qty: Math.floor(Number(line?.qty) || 0), amount: amount(line?.amount) }))
    .filter(line => line.title && line.qty > 0 && line.amount !== null);
  const total = amount(body?.total);
  const tip = amount(body?.tip) || 0;
  if (!currency || !lines.length || total === null) return { problem: "That sale can't be sent as a receipt." };
  return { email, currency, lines, total, tip, method: clean(body?.method, 40) };
}

function receiptWords({ currency, lines, total, tip, method }, { shopName, escapeHtml, day }) {
  const money = n => new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(n);
  const row = (name, value, strong = false) => `<tr><td style="padding:6px 0;${strong ? "font-weight:700;border-top:1px solid #ddd;" : ""}">${name}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;${strong ? "font-weight:700;border-top:1px solid #ddd;" : ""}">${value}</td></tr>`;
  const inner = `<h1 style="margin:0 0 4px;font-size:22px;">Your receipt</h1><p style="margin:0 0 18px;">Thank you for shopping with ${escapeHtml(shopName)}. ${escapeHtml(day)}${method ? ` · Paid by ${escapeHtml(method)}` : ""}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${lines.map(l => row(`${escapeHtml(l.title)} × ${l.qty}`, money(l.amount))).join("")}${tip ? row("Tip", money(tip)) : ""}${row("Total", money(total + tip), true)}</table>`;
  return { subject: `Your receipt from ${shopName}`, inner };
}

function tillReceiptActions({ db, requireAdmin, hitLimit, limit, brand, sendEmail, escapeHtml, risoLayout, secret, zone, now = () => new Date() }) {
  // Action "tillReceipt": { email, currency, total, tip?, method?, lines: [{ title, qty, amount }] }
  async function handleTillReceipt(req, res) {
    if (!(await requireAdmin(req, res))) return;
    const sale = readReceipt(req.body);
    if (sale.problem) return res.status(400).json({ error: sale.problem });
    try {
      if (!(await hitLimit(db, "tillReceipt", req, limit))) return res.status(429).json({ error: "That's a lot of receipts in a row. Wait a few minutes, then try again." });
      const look = await brand();
      const day = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: zone() }).format(now());
      const { subject, inner } = receiptWords(sale, { shopName: look.shopName, escapeHtml, day });
      const sent = await sendEmail({ to: sale.email, subject, html: risoLayout(inner, look), secret: secret(), queue: "tillReceipt" });
      if (sent === false) return res.status(502).json({ error: "The receipt didn't send. Try again." });
      res.json({ ok: true });
    } catch (err) {
      console.error("Till receipt failed:", err);
      res.status(500).json({ error: "The receipt didn't send. Try again." });
    }
  }
  return { handleTillReceipt };
}

module.exports = { tillReceiptActions, readReceipt, receiptWords };
