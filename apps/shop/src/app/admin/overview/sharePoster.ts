// The open shop's link, and a sheet for the window with a code to scan.

/** The shop's own address with nothing after it, or nothing when it isn't a web address. */
export function publicLink(address: string) {
  try {
    const link = new URL(address);
    if (!["https:", "http:"].includes(link.protocol) || link.username || link.password) return "";
    link.search = "";
    link.hash = "";
    return link.href;
  } catch { return ""; }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One sheet for the window: the shop's name, a code to scan and the address. */
export async function posterHtml(url: string, name: string, scan: string): Promise<string> {
  const { default: qrcode } = await import("qrcode-generator");
  const code = qrcode(0, "M");
  code.addData(url);
  code.make();
  return `<!doctype html><meta charset="utf-8"><title>${esc(name)}</title><style>@page{margin:18mm}body{margin:0;min-height:96vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-family:Archivo,Helvetica,Arial,sans-serif}h1{font-size:64pt;line-height:1;letter-spacing:-.04em;margin:0 0 16mm;overflow-wrap:anywhere}img{width:95mm;height:95mm;image-rendering:pixelated}p{font-size:22pt;margin:12mm 0 0;overflow-wrap:anywhere}</style><h1>${esc(name)}</h1><img alt="" src="${code.createDataURL(12, 0)}"><p>${esc(scan)}<br><b>${esc(url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</b></p>`;
}

/** Prints a page of its own without leaving the shop. */
export function printPage(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow?.addEventListener("afterprint", () => frame.remove());
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  };
  document.body.append(frame);
}
