// The sign an owner stands by the till: one sheet with a code that opens the customer's own card.
import { cardInk, type ShopCard } from "../../../shared/shopCard";
import { publicAddress } from "../overview/publicAddress";

/** Where a customer opens their card. */
export const cardLink = (settings: any): string => `${publicAddress(settings).replace(/\/+$/, "")}/account/card`;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The sheet, in the card's own colour. `print-color-adjust` keeps the colour when it is printed. */
export async function cardSignHtml(link: string, shop: string, card: Pick<ShopCard, "colour">, icon = ""): Promise<string> {
  const { default: qrcode } = await import("qrcode-generator");
  const code = qrcode(0, "M");
  code.addData(link);
  code.make();
  return `<!doctype html><meta charset="utf-8"><title>${esc(shop)}</title><style>@page{margin:14mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:Archivo,Helvetica,Arial,sans-serif}main{box-sizing:border-box;min-height:96vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12mm;padding:16mm;border-radius:12mm;background:${card.colour};color:${cardInk(card.colour)};text-align:center}.mark{width:24mm;height:24mm;border-radius:50%;object-fit:cover}h1{max-width:150mm;font-size:52pt;line-height:1;letter-spacing:-.04em;margin:0;text-wrap:balance}.code{width:88mm;height:88mm;border-radius:6mm;image-rendering:pixelated}p{font-size:20pt;margin:0;overflow-wrap:anywhere}</style><main>${icon ? `<img class="mark" alt="" src="${esc(icon)}">` : ""}<p><b>${esc(shop)}</b></p><h1>Keep our card on your phone</h1><img class="code" alt="" src="${code.createDataURL(12, 24)}"><p>Point your camera here</p></main>`;
}
