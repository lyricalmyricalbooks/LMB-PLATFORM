// The papers a shopper can fetch for their own order (better customer accounts, stage 3): a receipt as a PDF, and the
// return label the shop added to an agreed return. Both ask the same proof as opening the order (canViewOrder). The
// receipt only repeats what the order says; the label is read from the shop's private folder and never has a public link.
const { pressName } = require("./shared/shopIdentity");
const { orderMoneyFmt, chargedTotalFmt, refundAmountText } = require("./emailMoney");
const { footerAddress } = require("./marketingOptOut");
const { LABEL_TYPES, returnLabelFile } = require("./returns");

const PAID = ["paid", "partially_refunded", "refunded", "refund_pending"];
const MAX_LABEL_BYTES = 10 * 1024 * 1024;

const WORDS = {
  en: { receipt: "Receipt", order: "Order", date: "Date", paid: "Paid with", billed: "Sold to", card: "Card", item: "Item", qty: "Qty", amount: "Amount", subtotal: "Subtotal", delivery: "Delivery", discount: "Discount", tax: "Tax", tip: "Tip", gift: "Gift card", total: "Total", refunded: "Refunded", page: "Page" },
  fr: { receipt: "Reçu", order: "Commande", date: "Date", paid: "Payé avec", billed: "Vendu à", card: "Carte", item: "Article", qty: "Qté", amount: "Montant", subtotal: "Sous-total", delivery: "Livraison", discount: "Rabais", tax: "Taxes", tip: "Pourboire", gift: "Carte-cadeau", total: "Total", refunded: "Remboursé", page: "Page" },
};

/** Text the built-in font can draw: accents it lacks lose only the accent; letters it has none for are left out. */
function drawable(font, text) {
  const has = (ch) => { try { font.encodeText(ch); return true; } catch { return false; } };
  return [...String(text ?? "").replace(/[\s\u00a0\u202f]+/g, " ").normalize("NFC")].map((ch) => {
    if (has(ch)) return ch;
    const plain = { ł: "l", Ł: "L", đ: "d", Đ: "D", ı: "i", "−": "-" }[ch] || ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    return [...plain].filter(has).join("");
  }).join("").trim();
}

function wrap(font, text, size, width) {
  const out = [];
  let line = "";
  for (let word of text.split(" ")) {
    // One very long word is cut rather than run off the page.
    while (font.widthOfTextAtSize(word, size) > width && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
      if (line) { out.push(line); line = ""; }
      out.push(word.slice(0, n));
      word = word.slice(n);
    }
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** What the receipt says, as plain rows (tested without opening the PDF). */
function receiptFacts(order, website, { fallbackName = "", zone = "UTC", fr = false } = {}) {
  const w = fr ? WORDS.fr : WORDS.en;
  const money = (n) => orderMoneyFmt(n, order);
  const n = (v) => Number(v) || 0;
  const cards = Array.isArray(order.giftCardRedemptions) && order.giftCardRedemptions.length
    ? order.giftCardRedemptions.map((r) => ({ last4: r?.last4, amount: n(r?.minor) / 100 })) : n(order.giftCardAmount) > 0 ? [{ amount: n(order.giftCardAmount) }] : [];
  const refunded = ["partially_refunded", "refunded"].includes(order.paymentStatus) && order.refund?.provider !== "dispute";
  const a = order.customer?.address || {};
  const method = String(order.paymentMethod || "");
  return {
    words: w,
    shop: pressName(website, fallbackName),
    shopLines: [footerAddress(website?.location), String(website?.info?.email || "").trim()].filter(Boolean),
    number: String(order.orderId || order.id || ""),
    date: new Intl.DateTimeFormat(fr ? "fr-CA" : "en-CA", { dateStyle: "long", timeZone: zone }).format(new Date(order.paidAt || order.createdAt || Date.now())),
    paidWith: /^(stripe|square)$/i.test(method) ? w.card : method,
    customer: [order.customer?.name, order.customer?.email, a.street && [a.street, a.unit].filter(Boolean).join(", "), a.street && [a.city, a.state, a.zip].filter(Boolean).join(" "), a.street && a.country].filter(Boolean).map(String),
    items: (order.items || []).filter(Boolean).map((i) => ({ title: [i.title, i.variantName].filter(Boolean).join(", "), quantity: n(i.quantity) || 1, amount: money(n(i.price) * (n(i.quantity) || 1)) })),
    sums: [
      [w.subtotal, money(order.subtotal)],
      ...(n(order.discount) > 0 ? [[w.discount, `-${money(order.discount)}`]] : []),
      ...(n(order.shipping) > 0 ? [[w.delivery, money(order.shipping)]] : []),
      ...(n(order.tax) > 0 ? [[w.tax, money(order.tax)]] : []),
      ...(n(order.tip) > 0 ? [[w.tip, money(order.tip)]] : []),
      ...cards.map((c) => [`${w.gift}${c.last4 ? ` ${c.last4}` : ""}`, `-${money(c.amount)}`]),
    ],
    total: chargedTotalFmt(order),
    refunded: refunded && (order.refund || order.paymentStatus === "refunded") ? refundAmountText(order) : "",
  };
}

async function receiptPdf(facts) {
  // Loaded when someone asks for a receipt, so checkout never waits for it.
  const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
  const doc = await PDFDocument.create();
  const [plain, bold] = [await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold)];
  const ink = rgb(0.1, 0.09, 0.08), soft = rgb(0.4, 0.38, 0.36), hair = rgb(0.86, 0.85, 0.83);
  const W = 612, H = 792, M = 56, R = W - M;
  const w = facts.words;
  doc.setTitle(drawable(plain, `${w.receipt} ${facts.number}`));
  doc.setAuthor(drawable(plain, facts.shop));
  let page, y;
  const put = (text, x, { font = plain, size = 10.5, color = ink, right = false, at = y } = {}) => {
    const t = drawable(font, text);
    if (t) page.drawText(t, { x: right ? x - font.widthOfTextAtSize(t, size) : x, y: at, size, font, color });
  };
  const rule = (x = M, at = y) => page.drawLine({ start: { x, y: at }, end: { x: R, y: at }, thickness: 0.75, color: hair });
  const heads = () => { put(w.item, M, { size: 9, color: soft }); put(w.qty, 440, { size: 9, color: soft, right: true }); put(w.amount, R, { size: 9, color: soft, right: true }); y -= 12; rule(); y -= 22; };
  const fresh = () => { page = doc.addPage([W, H]); y = H - M - 14; };
  const room = (need, table) => { if (y - need < M + 20) { fresh(); if (table) heads(); } };

  fresh();
  for (const line of wrap(bold, drawable(bold, facts.shop), 22, 300).slice(0, 2)) { put(line, M, { font: bold, size: 22 }); y -= 26; }
  const titleY = H - M - 14;
  put(w.receipt, R, { size: 22, right: true, at: titleY });
  for (const text of facts.shopLines) for (const line of wrap(plain, drawable(plain, text), 10.5, 320)) { put(line, M, { color: soft }); y -= 15; }
  y -= 26; rule(); y -= 24;
  const top = y;
  put(w.billed, M, { size: 9, color: soft }); y -= 16;
  for (const text of facts.customer) for (const line of wrap(plain, drawable(plain, text), 10.5, 250)) { put(line, M); y -= 15; }
  let right = top;
  for (const [label, value] of [[w.order, facts.number], [w.date, facts.date], [w.paid, facts.paidWith]].filter(([, v]) => v)) {
    put(label, 360, { size: 9, color: soft, at: right }); put(value, R, { right: true, at: right }); right -= 18;
  }
  y = Math.min(y, right) - 28;
  heads();
  for (const item of facts.items) {
    const lines = wrap(plain, drawable(plain, item.title), 10.5, 330);
    room(lines.length * 15 + 16, true);
    put(String(item.quantity), 440, { right: true }); put(item.amount, R, { right: true });
    for (const line of lines.length ? lines : [""]) { put(line, M); y -= 15; }
    y -= 4; rule(); y -= 19;
  }
  room(facts.sums.length * 18 + 70, false);
  y -= 6;
  for (const [label, value] of facts.sums) { put(label, 360, { color: soft }); put(value, R, { right: true }); y -= 18; }
  y += 4; rule(360); y -= 22;
  put(w.total, 360, { font: bold, size: 13 }); put(facts.total, R, { font: bold, size: 13, right: true }); y -= 22;
  if (facts.refunded) { put(w.refunded, 360, { color: soft }); put(`-${facts.refunded}`, R, { right: true }); }
  const pages = doc.getPages();
  if (pages.length > 1) pages.forEach((p, i) => { page = p; put(`${facts.number} · ${w.page} ${i + 1} / ${pages.length}`, R, { size: 9, color: soft, right: true, at: 34 }); });
  return Buffer.from(await doc.save());
}

function orderPaperActions({ db, hitLimit, LIMITS, canViewOrder, orderRequestKey, orderRequestIdentity, bucket, shopName, zone }) {
  async function open(req, res) {
    const { orderId } = req.body || {};
    if (typeof orderId !== "string" || !orderId || orderId.length > 64 || orderId.includes("/")) { res.status(400).json({ error: "not_found" }); return null; }
    if (!(await hitLimit(db, "track", req, LIMITS.track))) { res.status(429).json({ error: "too_many" }); return null; }
    const snap = await db.collection("orders").doc(orderId).get();
    const order = snap.exists ? snap.data() : null;
    if (!canViewOrder(order, { key: orderRequestKey(req), identity: await orderRequestIdentity(req) })) { res.status(403).json({ error: "access_required" }); return null; }
    return { orderId, order };
  }
  const file = (res, bytes, type, name) => {
    res.set("Content-Type", type);
    res.set("Content-Disposition", `attachment; filename="${name}"`);
    res.set("Cache-Control", "private, no-store");
    return res.status(200).send(bytes);
  };
  const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 60);

  // Action "orderReceipt": { orderId, lang? }
  async function handleOrderReceipt(req, res) {
    try {
      const found = await open(req, res);
      if (!found) return;
      const { orderId, order } = found;
      if (!PAID.includes(order.paymentStatus)) return res.status(409).json({ error: "not_paid" });
      const website = (await db.collection("settings").doc("website").get()).data() || {};
      const facts = receiptFacts({ ...order, id: orderId }, website, { fallbackName: shopName(), zone: zone(), fr: /^fr/i.test(String(req.body.lang || "")) });
      return file(res, await receiptPdf(facts), "application/pdf", `receipt-${safe(facts.number)}.pdf`);
    } catch (err) {
      console.error("Receipt failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }

  // Action "returnLabel": { orderId }
  async function handleReturnLabel(req, res) {
    try {
      const found = await open(req, res);
      if (!found) return;
      const { orderId, order } = found;
      const ops = order.returnProgress?.label ? (await db.collection("order-operations").doc(orderId).get()).data() : null;
      const label = order.returnProgress?.state === "approved" ? returnLabelFile(orderId, ops?.returnCase?.label) : null;
      if (!label) return res.status(404).json({ error: "no_label" });
      const stored = bucket().file(label.path);
      const [meta] = await stored.getMetadata();
      if (Number(meta?.size) > MAX_LABEL_BYTES) return res.status(409).json({ error: "failed" });
      const [bytes] = await stored.download();
      return file(res, bytes, label.type, `return-label-${safe(order.orderId || orderId)}.${LABEL_TYPES[label.type]}`);
    } catch (err) {
      console.error("Return label failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }
  return { handleOrderReceipt, handleReturnLabel };
}

module.exports = { orderPaperActions, receiptFacts, receiptPdf, drawable };
