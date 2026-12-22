// Orders › Buy labels › Print all: the bought labels of several orders as one PDF, so a day's labels print in one go.
// The links are read from the shop's own orders (never from the request) and only Shippo's hosts are fetched.
const { PDFDocument } = require("pdf-lib");

const MAX_LABELS = 50;
const MAX_BYTES = 5 * 1024 * 1024;

/** A label link Shippo hands out. Anything else on an order (typed or sent by another app) is not fetched. */
function isShippoLabel(url) {
  let u;
  try { u = new URL(String(url || "")); } catch { return false; }
  const host = u.hostname.toLowerCase();
  return u.protocol === "https:" && !u.port && !u.username
    && (host === "goshippo.com" || host.endsWith(".goshippo.com") || /^shippo-delivery[a-z0-9-]*\.s3([.-][a-z0-9-]+)?\.amazonaws\.com$/.test(host));
}

/** One page per PDF page, or one page for a picture label (Shippo accounts can be set to PNG). */
async function joinLabels(files) {
  const out = await PDFDocument.create();
  for (const bytes of files) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50) {
      const png = await out.embedPng(bytes);
      // A 4x6 inch label, the picture fitted inside it.
      const page = out.addPage([288, 432]);
      const { width, height } = png.scaleToFit(288, 432);
      page.drawImage(png, { x: (288 - width) / 2, y: (432 - height) / 2, width, height });
    } else {
      const doc = await PDFDocument.load(bytes);
      for (const page of await out.copyPages(doc, doc.getPageIndices())) out.addPage(page);
    }
  }
  return Buffer.from(await out.save());
}

async function labelSheet(db, orderIds, fetchImpl = fetch) {
  const ids = [...new Set((Array.isArray(orderIds) ? orderIds : []).filter((id) => typeof id === "string" && id && !id.includes("/")))];
  if (!ids.length || ids.length > MAX_LABELS) return { status: 400, error: `Choose 1 to ${MAX_LABELS} orders.` };
  const files = [];
  for (const id of ids) {
    const order = (await db.collection("orders").doc(id).get()).data() || {};
    if (!isShippoLabel(order.labelUrl)) return { status: 409, error: `Order ${order.orderId || id} has no label that can be joined. Print it from the order.` };
    const response = await fetchImpl(order.labelUrl, { redirect: "error" });
    const bytes = response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
    if (!bytes || bytes.length > MAX_BYTES) return { status: 502, error: `Couldn't fetch the label for ${order.orderId || id}. Print the labels one by one.` };
    files.push(bytes);
  }
  try { return { status: 200, pdf: await joinLabels(files) }; }
  catch { return { status: 502, error: "The labels couldn't be joined. Print them one by one." }; }
}

module.exports = { labelSheet, joinLabels, isShippoLabel, MAX_LABELS };
