// The shopper's note or gift message on the shop's own order emails, so it is seen before the parcel is packed.
"use strict";

const escape = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function orderNoteHtml(order) {
  const note = typeof order?.orderNote === "string" ? order.orderNote.trim().slice(0, 500) : "";
  return note ? `<p><strong>Note or gift message from the customer:</strong><br>${escape(note).replace(/\r?\n/g, "<br>")}</p>` : "";
}

module.exports = { orderNoteHtml };
