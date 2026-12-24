// One gift card on paper, to hand over or slip in an envelope. Plain black on white so any printer does it well.
import { printDaySheet } from "./bookingsDaySheet";
import { shopDayLabel } from "./discountDescribe";
import { formatMinor } from "./giftCardsAdmin";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export type PaperCard = { amountMinor: number; to: string; message: string; from: string; code: string; expiresOn?: string };

export function giftCardHtml(c: PaperCard): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Gift card</title><style>
@page{margin:18mm}body{margin:0;font:16px/1.45 Archivo,Arial,sans-serif;color:#000}
.card{max-width:150mm;margin:0 auto;padding:12mm;border:1.5px solid #000;border-radius:8mm}
.top{display:flex;justify-content:space-between;font-weight:600}h1{margin:14mm 0 4mm;font-size:52px;line-height:1;letter-spacing:-.03em}
p{margin:0 0 4mm;white-space:pre-wrap;overflow-wrap:anywhere}.code{margin:10mm 0 3mm;font:600 24px/1.2 "DM Mono",Menlo,monospace;letter-spacing:.04em}
small{font-size:13px}</style></head><body><div class="card">
<div class="top"><span>${esc(c.from)}</span><span>Gift card</span></div>
<h1>${esc(formatMinor(c.amountMinor))}</h1>${c.to ? `<p>For ${esc(c.to)}</p>` : ""}${c.message.trim() ? `<p>${esc(c.message.trim())}</p>` : ""}
<div class="code">${esc(c.code)}</div><small>Type this code at checkout to use it.${c.expiresOn ? ` It works until ${esc(shopDayLabel(c.expiresOn))}.` : ""}</small>
</div></body></html>`;
}

export const printGiftCard = (c: PaperCard) => printDaySheet(giftCardHtml(c), "Gift card");
