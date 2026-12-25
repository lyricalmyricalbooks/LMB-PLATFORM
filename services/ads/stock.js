// Which lines of a shop's own product list can be bought right now, read from the public file every company reads
// (apps/shop scripts: social-product-feed.csv, columns `id` and `availability`). null when it can't be read or is empty,
// so a file that is down never pauses an ad.
const CAN_BUY = new Set(["in stock", "in_stock", "available for order", "preorder", "backorder"]);

/** Lines of a CSV file, with quoted values and line breaks inside them. */
export function csvRows(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { value += '"'; i += 1; } else if (c === '"') quoted = false; else value += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(value); value = ""; } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      row.push(value); value = "";
      if (row.length > 1 || row[0]) rows.push(row);
      row = [];
    } else value += c;
  }
  row.push(value);
  if (row.length > 1 || row[0]) rows.push(row);
  return rows;
}

export async function productsInStock(feedUrl, { fetch, timeoutMs = 20000 }) {
  try {
    const response = await fetch(feedUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return null;
    const [head, ...rows] = csvRows((await response.text()).replace(/^\uFEFF/, ""));
    const id = head?.indexOf("id") ?? -1;
    const availability = head?.indexOf("availability") ?? -1;
    if (id < 0 || availability < 0 || !rows.length) return null;
    return new Set(rows.filter((r) => CAN_BUY.has(String(r[availability] ?? "").trim().toLowerCase())).map((r) => r[id]));
  } catch {
    return null;
  }
}
