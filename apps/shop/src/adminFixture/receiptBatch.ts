// The receipt finder with a big email of made-up receipts (`?on=receiptfinder&receipts=batch`), three of them fitting costs
// the busy shop has no receipt for; `receipts=reading` brings them in a few at a time. In memory; nothing is sent or read.
import { stockroomApi } from "../app/admin/stockroom/stockroomData";
import type { InboxView, ReceiptInboxApi, WaitingReceipt } from "../app/admin/stockroom/receiptInboxApi";
import { receiptUploads } from "../app/admin/stockroom/receiptUpload";

const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
const slip = (r: WaitingReceipt) => {
  const f = r.facts || {}, tax = Number(f.tax) || 0, total = Number(f.total) || 0;
  const row = (y: number, a: string, b: string, bold = false) => `<text x="30" y="${y}" font-weight="${bold ? 700 : 400}">${a}</text><text x="370" y="${y}" text-anchor="end" font-weight="${bold ? 700 : 400}">${b}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="920" viewBox="0 0 400 460" font-family="Helvetica, Arial, sans-serif" font-size="14" fill="#222"><rect width="400" height="460" fill="#fff"/><text x="30" y="52" font-size="20" font-weight="700">${(f.vendor || "").replace("&", "&amp;")}</text><text x="30" y="76" fill="#666">Receipt ${f.number || ""}</text><text x="30" y="96" fill="#666">${f.date || ""}</text><path d="M30 126h340M30 318h340" stroke="#bbb" stroke-dasharray="4 4"/>${row(162, (f.what || "").replace("&", "&amp;"), (total - tax).toFixed(2))}${row(212, "Subtotal", (total - tax).toFixed(2))}${row(242, "HST", tax.toFixed(2))}${row(288, "Total", total.toFixed(2), true)}<text x="30" y="352" fill="#666">Paid by card</text></svg>`;
};

export function showReceiptBatch(api: ReceiptInboxApi, address: string, slowly: boolean) {
  let n = 0;
  const mail = (vendor: string, what: string, ago: number, total: string, tax: string, more: Partial<WaitingReceipt> & { facts?: any } = {}): WaitingReceipt => ({
    id: `m1_${n += 1}`, batch: "m1", from: `${vendor} <hello@${vendor.toLowerCase().replace(/[^a-z]/g, "")}.example>`, subject: `Your receipt from ${vendor}`, receivedAt: `${day(ago)}T1${n % 10}:00:00.000Z`,
    looksLike: true, hasFile: true, fileName: "receipt.svg", snippet: "", ...more, facts: more.facts === null ? null : { vendor, what, date: day(ago), total, tax, currency: "CAD", number: String(4400 + n), taxNumber: "123456789 RT0001", kind: "Materials & Supplies", ...more.facts },
  });
  let all: WaitingReceipt[] | null = null, shown = slowly ? 0 : 99;
  let view: InboxView = { available: true, on: true, address, checkedAt: new Date().toISOString(), gmailCode: null, waiting: [], senders: [{ from: "news@fair.example", rule: "never" }], turnedDown: [] };
  const load = async () => {
    if (all) return all;
    const costs = (((await stockroomApi.load()).taxCenter?.businessExpenses || []) as any[]).filter((e) => !e.receipt && !e.receiptFiles?.length && !e.receiptExempt && e.vendor && e.id && String(e.date) > day(200)).slice(0, 3);
    all = [
      mail("Northside Clay", "Stoneware clay, 6 boxes", 30, "279.60", "32.17"), mail("Kiln Parts Direct", "Kiln elements", 39, "209.00", "24.04", { facts: { kind: "Equipment & Tools" } }),
      mail("Paper & Box Co.", "Mailer boxes, 100", 46, "133.00", "15.30", { facts: { kind: "Packaging Materials" } }), mail("Example Post", "Postage, 9 parcels", 52, "123.50", "14.21", { facts: { kind: "Shipping & Postage" }, hasFile: false }),
      mail("Winter Makers Fair", "Table deposit", 59, "120.00", "", { facts: { kind: "Events & Exhibitions" } }), mail("Lamp & Shade", "Studio lamp", 63, "64.40", "7.41", { facts: { kind: "Equipment & Tools" } }), mail("Example Cloud", "Photo storage", 71, "14.99", "1.72", { facts: { kind: "Software & Subscriptions" } }),
      ...costs.map((e) => mail(e.vendor, e.desc, 1, Number(e.amount).toFixed(2), "", { receivedAt: `${e.date}T10:00:00.000Z`, facts: { date: e.date, currency: e.currency || "CAD" } })),
      mail("Harbour Glaze Supply", "Glaze, 2 colours", 75, "155.94", "17.94", { said: "138.00" }), mail("Brush House", "Brushes, 12", 80, "118.65", "13.65", { facts: { taxNumber: "" } }),
      mail("Studio Heat", "", 84, "", "", { facts: null, skip: "no-amount", link: "https://pay.example/r/7718", hasFile: false, subject: "View your receipt" }),
      mail("Framing Studio", "", 87, "", "", { facts: null, skip: "no-amount", hasFile: false, subject: "Fwd: receipt photo", missed: [{ name: "IMG_2041.HEIC", why: "type" }] }), mail("Print House", "Catalogue, 200 copies", 90, "412.45", "47.45", { hasFile: false, missed: [{ name: "invoice-scan.pdf", why: "big" }] }),
      mail("Paper Supply House", "Packing paper, 4 rolls", 93, "86.40", "9.94", { missed: [{ name: "Invoice-2208.pdf", why: "more" }] }),
      mail("Example Post", "", 20, "", "", { facts: null, skip: "notice", hasFile: false, subject: "Your parcel is on its way" }), mail("Example Bank", "", 25, "", "", { facts: null, skip: "notice", hasFile: false, subject: "New sign-in to your account" }),
      mail("Paper Fair News", "", 33, "", "", { looksLike: false, facts: {}, hasFile: false, subject: "Table bookings open next week" }), mail("Northside Clay", "Stoneware clay, 6 boxes", 30, "279.60", "32.17", { facts: { number: "4401" } }),
    ];
    return all;
  };
  const answer = async () => { const list = await load(); const more = shown < list.length; return (view = { ...view, waiting: list.slice(0, shown), more, reading: more ? { read: shown, of: list.length } : null }); };
  Object.assign(api, {
    status: answer, check: async () => { await new Promise((r) => setTimeout(r, 300)); shown += 3; view = { ...view, checkedAt: new Date().toISOString() }; return answer(); },
    start: async () => { view = { ...view, on: true }; return answer(); }, stop: async () => { view = { ...view, on: false }; return answer(); }, codeSeen: answer, newAddress: answer,
    done: async (id: string) => { all = (all || []).filter((r) => r.id !== id); }, doneAll: async (ids: string[]) => { all = (all || []).filter((r) => !ids.includes(r.id)); },
    words: async (id: string) => { const r = all?.find((x) => x.id === id); return `Hello,\n\nThank you for your order.\n\n${r?.facts?.what || "Your receipt is ready to view."}\n${r?.facts?.total ? `Total paid: CA$${r.facts.total}` : ""}`; },
    read: async (id: string) => { all = (all || []).map((r) => (r.id === id ? { ...r, skip: "", looksLike: true } : r)); return answer(); },
    sender: async (from: string, rule: string) => { view = { ...view, senders: [...(view.senders || []).filter((s) => s.from !== from), ...(rule ? [{ from, rule: rule as "never" }] : [])] }; return answer(); },
    file: async (id: string) => new File([slip(all!.find((r) => r.id === id)!)], "receipt.svg", { type: "image/svg+xml" }),
  });
  receiptUploads.upload = async (file) => URL.createObjectURL(file);
}
