// The shopper's note or gift message on the shop's own order emails, so it is seen before the parcel is packed.
"use strict";

const { answersHtml } = require("./checkoutAnswers");

const escape = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function orderNoteHtml(order) {
  const note = typeof order?.orderNote === "string" ? order.orderNote.trim().slice(0, 500) : "";
  const lines = (text) => escape(text).replace(/\r?\n/g, "<br>");
  const gift = order?.gift === true ? String(order.giftMessage || "").trim().slice(0, 500) : null;
  const po = typeof order?.poNumber === "string" ? order.poNumber.trim().slice(0, 40) : "";
  return (po ? `<p><strong>Their order number:</strong> ${escape(po)}</p>` : "")
    + (gift === null ? "" : `<p><strong>This order is a gift.</strong> Leave prices out of the parcel.${gift ? `<br>Message to print on the packing slip: ${lines(gift)}` : ""}</p>`)
    + (note ? `<p><strong>Note or gift message from the customer:</strong><br>${lines(note)}</p>` : "")
    + answersHtml(order);
}

module.exports = { orderNoteHtml };
