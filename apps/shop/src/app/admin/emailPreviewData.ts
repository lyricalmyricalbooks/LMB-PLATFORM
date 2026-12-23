import { MONEY_SIGN, SHOP_CURRENCY } from "./moneySign";
// Settings › Notifications › Live preview › "Preview with a real order" (pure, tested).
// Turns a recent order into the placeholder values the server would send, and draws the
// order table in the chosen email theme (light newsprint / dark Riso Noir).
import { risoLine, risoLines, risoPalette, risoTotal } from "./emailTheme";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function money(value: unknown, currency: string = SHOP_CURRENCY): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  const prefix = currency.toUpperCase() === "CAD" ? "CA$" : currency.toUpperCase() === "USD" ? "US$" : currency.toUpperCase() === "EUR" ? "€" : `${currency.toUpperCase()} `;
  return `${prefix}${n.toFixed(2)}`;
}

// Match functions/emailMoney.js. The captured total can differ from rounded lines.
function previewAmounts(order: any) {
  const currency = String(order?.checkoutCurrency || order?.expectedCurrency || SHOP_CURRENCY).toUpperCase();
  const rate = Number(order?.exchangeRate);
  const convert = currency !== SHOP_CURRENCY && Number.isFinite(rate) && rate > 0;
  const line = (value: number) => convert ? money(value * rate, currency) : money(value);
  const minor = Number(order?.expectedAmountMinor);
  const total = order?.expectedCurrency && order.expectedAmountMinor != null && Number.isFinite(minor)
    ? money(minor / 100, String(order.expectedCurrency)) : line(order ? order.total : 45);
  return { line, total };
}

/** Placeholder values from a real order. Missing details stay out, so the sample value shows. */
export function orderPreviewVars(order: any): Record<string, string> {
  if (!order) return {};
  const { total } = previewAmounts(order);
  const out: Record<string, string> = {};
  const put = (key: string, value: unknown) => { const text = String(value ?? "").trim(); if (text) out[key] = text; };
  put("customer_name", order.customer?.name);
  put("email", order.customer?.email);
  put("order_id", order.orderId || order.id);
  put("total_price", total);
  put("payment_method", order.paymentMethod);
  put("shipping_method", order.shippingMethod);
  put("tracking_carrier", order.trackingCarrier);
  put("tracking_number", order.trackingNumber);
  put("status", order.fulfillmentStatus);
  return out;
}

/** The order lines' own words in a French email (functions/emailFrench.js PHRASES_FR). */
const TABLE_WORDS_FR: Record<string, string> = { Subtotal: "Sous-total", Shipping: "Livraison", Total: "Total" };

/** An order's lines and totals, the same tile the server draws (functions/index.js orderLinesTile); risoLayout colours it. */
export function previewItemsTable(order: any, language: "en" | "fr" = "en"): string {
  const say = (text: string) => (language === "fr" ? TABLE_WORDS_FR[text] ?? text : text);
  const { line, total } = previewAmounts(order);
  const items: any[] = order?.items?.length ? order.items : [{ title: "Visions of Toronto - Limited Edition", quantity: 1, price: 35 }];
  const subtotal = order ? order.subtotal : 35;
  const shipping = order ? order.shipping : 10;

  const photos: string[] = items.map((i) => String(i.photo || ""));
  const pictures = photos.some(Boolean);
  return risoLines(
    items.map((i, at) => risoLine({
      picture: photos[at], pictures,
      words: `${esc(i.title || i.name || "Book")}${i.variantName ? ` <span style="color:#888;font-weight:400;">(${esc(i.variantName)})</span>` : ""}<div style="color:#888;font-size:13px;font-weight:400;">×${Number(i.quantity) || 1}</div>`,
      amount: line((Number(i.price) || 0) * (Number(i.quantity) || 1)),
    })).join(""),
    risoTotal(say("Subtotal"), line(subtotal), { pictures }) + risoTotal(say("Shipping"), line(shipping), { pictures }) + risoTotal(say("Total"), total, { sum: true, pictures }),
  );
}

export type PreviewProduct = { title: string; price: string; photo: string; /** An older price, struck out. */ was?: string; note?: string };

/** Up to three products from the shop for a preview, those with a photo first, keeping the order given. Empty in an empty shop. */
export function previewProducts(books: any[], priceText: (book: any) => string): PreviewProduct[] {
  const live = (books || []).filter((b) => b && b.title && (!b.status || b.status === "published") && b.comingSoon !== true);
  const photoOf = (b: any) => (Array.isArray(b.photos) ? b.photos : []).find((p: any) => /^https:|^data:|^\//.test(String(p?.url || "")) && p.type !== "video")?.url || "";
  return [...live.filter(photoOf), ...live.filter((b) => !photoOf(b))].slice(0, 3).map((b) => ({ title: String(b.title).slice(0, 200), price: priceText(b), photo: photoOf(b) }));
}

/** The product as the email shows it; the same markup as functions/stillThinking.js productCard (parity test). */
export function previewProductCard({ title, price, photo, was, note }: PreviewProduct, theme?: string, url = "#"): string {
  const p = risoPalette(theme);
  const picture = photo
    ? `<tr><td align="center" style="padding:24px 24px 0;"><a href="${esc(url)}"><img src="${esc(photo)}" alt="${esc(title)}" width="200" style="display:block;width:200px;max-width:100%;height:auto;border:0;border-radius:10px;" /></a></td></tr>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${p.sunken}" style="margin:8px 0 0;background:${p.sunken};border-radius:20px;border-collapse:separate;">${picture}`
    + `<tr><td align="center" style="padding:18px 24px 24px;"><a href="${esc(url)}" style="color:${p.text};text-decoration:none;font-size:18px;font-weight:600;line-height:1.35;">${esc(title)}</a>`
    + `${was ? `<br/><span style="font-size:20px;line-height:1.7;"><s style="color:${p.muted};font-size:15px;">${esc(was)}</s>&nbsp; <strong style="color:${p.text};">${esc(price)}</strong></span>` : price ? `<br/><span style="color:${p.muted};font-size:15px;">${esc(price)}</span>` : ""}`
    + `${note ? `<br/><span style="color:${p.muted};font-size:13px;">${esc(note)}</span>` : ""}</td></tr></table>`;
}

/** A product as if its price had just come down by about a quarter: the sample "It's cheaper now" (functions/priceDrop.js sampleValues). */
export function sampleDrop(product: PreviewProduct): { was: string; off: string } {
  const sign = product.price.match(/^[^\d]*/)?.[0].replace(/^From /, "") || MONEY_SIGN;
  const price = Number(product.price.replace(/[^\d.]/g, "")) || 0;
  const off = Math.max(1, Math.round(price * 0.25));
  return { was: `${sign}${(price + off).toFixed(2)}`, off: `${sign}${off}` };
}

/** Up to three products side by side; the same markup as functions/bringBack.js productRow (parity test). */
export function previewProductRow(products: PreviewProduct[], theme?: string, url = "#"): string {
  const p = risoPalette(theme);
  const width = Math.floor(100 / Math.max(1, products.length));
  const cells = products.map(({ title, photo, price }) => `<td valign="top" align="center" width="${width}%" style="padding:16px 6px;">`
    + `${photo ? `<a href="${esc(url)}"><img src="${esc(photo)}" alt="${esc(title)}" width="150" style="display:block;width:100%;max-width:150px;height:auto;border:0;border-radius:8px;margin:0 auto 12px;" /></a>` : ""}`
    + `<a href="${esc(url)}" style="color:${p.text};text-decoration:none;font-size:14px;font-weight:600;line-height:1.35;">${esc(title)}</a>`
    + `${price ? `<br/><span style="color:${p.muted};font-size:13px;">${esc(price)}</span>` : ""}</td>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${p.sunken}" style="margin:8px 0 0;background:${p.sunken};border-radius:20px;border-collapse:separate;"><tr><td style="padding:6px 10px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table></td></tr></table>`;
}
