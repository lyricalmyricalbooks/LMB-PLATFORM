// A QR code on a page of its own, ready to print: a large picture, its name and the address under it. Used by
// Stockroom › QR codes and Marketing › Campaign links.
import { qrPicture } from "./stockroom/qrCodesStore";

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** False when the browser blocked the window. `name` is left out where only the owner should see it. */
export async function printQr({ name = "", url, shown = url }: { name?: string; url: string; /** The address as people would type it. */ shown?: string }): Promise<boolean> {
  const sheet = window.open("", "_blank");
  if (!sheet) return false;
  const picture = await qrPicture(url, 12);
  // A printed code must be black on white whatever the admin's look, so this page sets its own plain colours.
  sheet.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escape(name || shown)}</title>
<style>body{margin:0;font-family:system-ui,sans-serif;color:#000;background:#fff;display:grid;place-items:center;min-height:100vh;text-align:center}
img{width:70vmin;max-width:420px;image-rendering:pixelated}h1{font-size:28px;margin:24px 0 8px}p{margin:0;font-size:14px;word-break:break-all}</style></head>
<body><main><img src="${picture}" alt="">${name ? `<h1>${escape(name)}</h1>` : ""}<p>${escape(shown)}</p></main>
<script>window.onload=function(){window.print()}</script></body></html>`);
  sheet.document.close();
  return true;
}
