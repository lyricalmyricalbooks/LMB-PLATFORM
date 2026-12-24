/** Opens the print window for a whole document page, in a hidden frame that goes away once it is printed. */
export function printPage(html: string, title: string): void {
  const frame = document.createElement("iframe");
  frame.title = title; frame.style.cssText = "position:fixed;width:1px;height:1px;left:-9999px";
  frame.onload = () => { frame.contentWindow?.addEventListener("afterprint", () => frame.remove(), { once: true }); frame.contentWindow?.focus(); frame.contentWindow?.print(); };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}
