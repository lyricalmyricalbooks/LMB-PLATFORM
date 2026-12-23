// "I already sell online" (approved design, 23 December 2026): the products of an old shop, read before the new one
// exists. The old shop's address (signup/frontDoor.js readOldShop, services/moving/oldShop.js) or a product file comes
// back as rows; the owner unticks what stays behind; and what is left is kept as the new shop's product file
// (startImport, keepImport), which its "Add your first product" page then offers. No prices or stock are changed here.

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 2000;

/** The rows of a CSV file, quotes and line breaks inside cells included (pure). */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const src = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const csvCell = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
// A cell that a spreadsheet would run as a sum is written with a leading ' (oldShop.js); people read it without.
const shown = (v) => String(v ?? "").trim().replace(/^'(?=[=+\-@])/, "");

/**
 * The products in a file laid out one line per edition (Handle, Title, Variant Price, Image Src…):
 * [{ handle, title, price, photo }], or null when the file is laid out another way and can only come whole.
 */
export function productsIn(csv) {
  const [head, ...rows] = parseCsv(csv);
  const at = (name) => (head ?? []).findIndex((h) => h.trim().toLowerCase() === name);
  const handle = at("handle"), title = at("title"), price = at("variant price"), photo = at("image src");
  if (handle < 0 || title < 0) return null;
  const found = new Map();
  for (const row of rows) {
    const id = (row[handle] ?? "").trim();
    if (!id) continue;
    const was = found.get(id) ?? { handle: id, title: "", price: null, photo: "" };
    const amount = Number.parseFloat(shown(row[price]));
    const link = shown(row[photo]);
    found.set(id, {
      handle: id, title: was.title || shown(row[title]),
      price: was.price ?? (Number.isFinite(amount) ? amount : null),
      photo: was.photo || (/^https:\/\//i.test(link) ? link : ""),
    });
  }
  const list = [...found.values()].filter((p) => p.title);
  return list.length ? list : null;
}

/** The same file without the products left behind (pure). */
export function withoutProducts(csv, handles) {
  if (!handles.size) return csv;
  const [head, ...rows] = parseCsv(csv);
  const handle = head.findIndex((h) => h.trim().toLowerCase() === "handle");
  return [head, ...rows.filter((r) => !handles.has((r[handle] ?? "").trim()))].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

/** Sends a product file and keeps it for the new shop. Throws plain words when it couldn't be kept. */
export async function keepFile({ name, csv, rows, press, api, send = fetch, failed = "Your products couldn't be sent. Try again." }) {
  const { pressId } = press;
  const file = new Blob([csv], { type: "text/csv" });
  const { upload, uploadId } = await api("POST", "/press/import", { pressId, size: file.size, bindUpload: true });
  let sent;
  try { sent = await send(upload.url, { method: upload.method || "PUT", headers: upload.headers || {}, body: file }); } catch { throw new Error(failed); }
  if (!sent.ok) throw new Error(failed);
  await api("POST", "/press/import/kept", { pressId, name, rows, uploadId });
}
