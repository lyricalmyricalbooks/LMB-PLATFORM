// Bookings › the day's list on paper (15 November 2026): who is coming, start by start, with a box to tick at the door.
// Drawn with the document kit, so it matches the packing slip and the invoice; opened the hidden-frame way the line sheet prints.
import type { DayListGroup } from "./bookingsView";
import { documentCss, documentFrame } from "../../shared/documentKit";

const escape = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

/** The printable page for one day. */
export function daySheetHtml(groups: readonly DayListGroup[], { title, shopName = "", attendance = false, fr = false }: { title: string; shopName?: string; attendance?: boolean; fr?: boolean }): string {
  const people = (n: number) => fr ? (n === 1 ? "personne" : "personnes") : (n === 1 ? "person" : "people");
  const count = groups.reduce((n, g) => n + g.people.length, 0);
  const person = (p: DayListGroup["people"][number]) => `<tr>
<td class="tick">${p.arrived ? (fr ? "Oui" : "Yes") : "<i></i>"}</td>
<td><strong>${escape(p.name)}</strong>${p.tag ? ` <em>${escape(p.tag)}</em>` : ""}${attendance ? "" : `<br><span>${[p.phone, p.email].filter(Boolean).map(escape).join(" · ")}</span>`}</td>
${attendance ? "" : `<td>${escape(p.payment)}</td>
<td>${[p.note ? `<p>${escape(p.note)}</p>` : "", ...p.answers.map((a) => `<p><b>${escape(a.label)}</b> ${escape(a.answer)}</p>`)].join("")}</td>`}
</tr>`;
  const group = (g: DayListGroup) => `<section class="start">
<h2><span>${escape(g.time)}</span> ${escape(g.serviceName)}${g.people.length > 1 ? ` <small>${g.people.length} ${people(g.people.length)}</small>` : ""}</h2>
<table class="doc-table"><thead><tr><th class="tick">${fr ? "Présence" : "Here"}</th><th>${fr ? "Nom" : "Name"}</th>${attendance ? "" : fr ? "<th>Paiement</th><th>Notes et réponses</th>" : "<th>Payment</th><th>Notes and answers</th>"}</tr></thead><tbody>${g.people.map(person).join("")}</tbody></table>
</section>`;
  return `<!doctype html><html lang="${fr ? "fr-CA" : "en"}"><head><meta charset="utf-8"><title>${escape(title)}</title><style>
${documentCss()}
body { font-size: 12px; }
.start { margin-top: 20px; break-inside: avoid; }
h2 { display: flex; align-items: center; gap: 10px; margin: 0 0 4px; font-size: 16px; }
h2 span { background: #1f1e1b; color: #ffffff; border-radius: 999px; padding: 4px 12px; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
h2 small { font-weight: 400; font-size: 12px; color: #55524b; }
.doc-table th { padding: 7px 10px; } .doc-table td { padding: 9px 10px; overflow-wrap: anywhere; }
.doc-table td strong { font-size: 13px; }
td span { font-size: 11px; color: #55524b; }
td p { margin: 0 0 2px; }
em { font-style: normal; font-size: 10px; font-weight: 600; background: #f0c7f9; border-radius: 99px; padding: 2px 8px; }
.tick { width: 72px; }
.tick i { display: block; width: 18px; height: 18px; border: 2px solid #1f1e1b; border-radius: 6px; }
</style></head><body>
${documentFrame({ press: { name: shopName }, title, reference: `${count} ${people(count)}`, body: groups.map(group).join("") })}
</body></html>`;
}

/** Opens the print dialog for the day's list. */
export function printDaySheet(html: string, title = "") {
  const frame = document.createElement("iframe");
  frame.title = title || (/^fr/i.test(document.documentElement.lang) ? "Liste du jour" : "Day list"); frame.style.cssText = "position:fixed;width:1px;height:1px;left:-9999px";
  frame.onload = () => { frame.contentWindow?.addEventListener("afterprint", () => frame.remove(), { once: true }); frame.contentWindow?.focus(); frame.contentWindow?.print(); };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}
