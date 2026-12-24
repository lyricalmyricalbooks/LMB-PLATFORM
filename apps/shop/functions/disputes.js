// A customer's bank takes a payment back and asks the shop for its side (Orders › an order › the bank's card). Action
// `answerDispute`: "read" gathers what the shop can show, "file" keeps a photo or PDF for the answer, "send" sends it,
// "giveUp" lets the customer keep the money.
//
// The bank reads one answer only, so everything is read again from the provider before it is sent, and nothing is sent
// that the order's own records don't hold. What was sent stays on the order:
//   orders/{id}.disputeAnswer = { files: [{ id, kind, name, size }], sentAt?, by?, words?, proof?: [ids] }
// The order's money is only ever changed by applyOrderRefund, when the bank decides against the shop (index.js).
const { shopDate } = require("./paymentGuards");

/** The bank wants the shop's side. `warning_…` is a question before any money is taken. */
const WAITING = ["needs_response", "warning_needs_response"];
const WITH_BANK = ["under_review", "warning_under_review"];
// Fees Stripe takes to answer (docs.stripe.com, checked 24 December 2026), given back when the shop wins. Card payments
// only, never for a question; other currencies aren't guessed.
const ANSWER_FEE = { usd: 1500, cad: 1500 };
/** What a file shows, and where the bank looks for it. One of each. */
const FILE_KINDS = { signature: "customer_signature", parcel: "shipping_documentation", messages: "customer_communication", receipt: "receipt", work: "service_documentation", other: "uncategorized_file" };
const MAX_FILES_BYTES = 4_500_000;
const MAX_WORDS = 5000;

class DisputeError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const text = (value, max) => String(value ?? "").trim().slice(0, max);
const iso = value => {
  const d = value?.toDate ? value.toDate() : value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
};
const day = value => (iso(value) ? shopDate(new Date(iso(value))) : "");
const money = (minor, currency) => `${(minor / 100).toFixed(2)} ${String(currency || "").toUpperCase()}`;
const sameCode = (a, b) => { const plain = v => String(v || "").replace(/[^a-z0-9]/gi, "").toUpperCase(); return !!plain(a) && plain(a) === plain(b); };
const addressLine = a => [a?.street || a?.line1, a?.line2, a?.city, a?.state, a?.zip || a?.postal_code, a?.country].map(v => text(v, 200)).filter(Boolean).join(", ");

/** The proof this order really holds, each { id, …facts }. The page words them; `evidenceFor` sends them. */
function proofOf(order, { charge = null, messages = [], policy = "" } = {}) {
  const proof = [], card = charge?.payment_method_details?.card || null, to = order.customer?.address || null;
  if (order.deliveredAt || order.shippedAt) proof.push({ id: "delivery", delivered: day(order.deliveredAt), sent: day(order.shippedAt), carrier: text(order.trackingCarrier, 80), tracking: text(order.trackingNumber, 100) });
  else if (order.collectedAt) proof.push({ id: "collected", on: day(order.collectedAt) });
  const downloads = Object.values(order.downloadCounts || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
  if (downloads) proof.push({ id: "downloads", count: downloads });
  const count = (order.items || []).reduce((sum, item) => sum + (Number(item?.quantity) || 1), 0);
  if (count) proof.push({ id: "receipt", count });
  // The bank itself checked the card's postal code, and the parcel went to that same one.
  if (to && card?.checks?.address_postal_code_check === "pass" && card.checks.address_line1_check !== "fail" && sameCode(charge.billing_details?.address?.postal_code, to.zip)) {
    proof.push({ id: "address", city: [to.city, to.state].map(v => text(v, 80)).filter(Boolean).join(", ") });
  }
  if (card?.three_d_secure?.result === "authenticated") proof.push({ id: "checked" });
  if (messages.length) proof.push({ id: "messages", list: messages });
  if (policy) proof.push({ id: "policy", policy });
  const back = Number(order.refundedAmountMinor) || 0;
  if (back > 0 && order.paymentStatus !== "refunded") proof.push({ id: "refund", minor: back });
  return proof;
}

/** What goes to the bank: the owner's words first, then each chosen proof in the field the bank reads it from. */
function evidenceFor(order, { words, proof, files = [], charge, currency, priced = currency }) {
  const has = id => proof.find(p => p.id === id), out = {}, more = [words];
  if (order.customer?.name) out.customer_name = text(order.customer.name, 200);
  if (order.customer?.email) out.customer_email_address = text(order.customer.email, 254);
  const receipt = has("receipt");
  if (receipt) {
    out.product_description = [`Order ${text(order.orderId, 60)}, ${day(order.paidAt || order.createdAt)}:`, ...(order.items || []).slice(0, 100).map(i => `${Number(i.quantity) || 1} x ${text(i.title, 200)}${i.variantName ? ` (${text(i.variantName, 80)})` : ""}, ${money(Math.round((Number(i.price) || 0) * 100), priced)} each`)].join("\n");
    const billing = addressLine(charge?.billing_details?.address);
    if (billing) out.billing_address = billing;
  }
  const delivery = has("delivery");
  if (delivery) {
    const to = addressLine(order.customer?.address);
    if (to) out.shipping_address = to;
    if (delivery.sent) out.shipping_date = delivery.sent;
    if (delivery.carrier) out.shipping_carrier = delivery.carrier;
    if (delivery.tracking) out.shipping_tracking_number = delivery.tracking;
    if (delivery.delivered) more.push(`Delivered on ${delivery.delivered}.`);
  }
  if (has("collected")) more.push(`Collected in person on ${has("collected").on}.`);
  if (has("downloads")) out.access_activity_log = `The files in this order were downloaded ${has("downloads").count} time${has("downloads").count === 1 ? "" : "s"}.`;
  if (has("address")) more.push("The order went to the postal code the card is registered at. The card's bank confirmed that postal code when the customer paid.");
  if (has("checked")) more.push("The card's own bank confirmed the cardholder (3-D Secure) when the customer paid.");
  if (has("refund")) more.push(`Already refunded on this order: ${money(has("refund").minor, currency)}.`);
  if (has("policy")) out.refund_policy_disclosure = `The returns policy on our website on the day of this order:\n\n${has("policy").policy}`;
  if (has("messages")) more.push(`Messages from the customer:\n\n${has("messages").list.map(m => `${m.on}, customer: ${m.text}${m.replies.map(r => `\n${r.on}, shop: ${r.text}`).join("")}`).join("\n\n")}`);
  out.uncategorized_text = more.filter(Boolean).join("\n\n");
  for (const file of files) if (FILE_KINDS[file.kind]) out[FILE_KINDS[file.kind]] = file.id;
  return out;
}

function fileFrom(body, kept) {
  const kind = String(body?.kind || ""), data = String(body?.data || "");
  if (!Object.hasOwn(FILE_KINDS, kind)) throw new DisputeError("Choose what the file shows.");
  if (!data || data.length > Math.ceil(MAX_FILES_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new DisputeError("Choose a photo or PDF under 4.5 MB.");
  const bytes = Buffer.from(data, "base64");
  const type = bytes.subarray(0, 4).toString("latin1") === "%PDF" ? "application/pdf" : bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : bytes.subarray(1, 4).toString("latin1") === "PNG" ? "image/png" : "";
  if (!type) throw new DisputeError("Banks only read photos (JPEG or PNG) and PDF files.");
  if (kept.filter(f => f.kind !== kind).reduce((sum, f) => sum + (Number(f.size) || 0), 0) + bytes.length > MAX_FILES_BYTES) throw new DisputeError("Banks take 4.5 MB of files in all. Remove one, or choose a smaller file.");
  const end = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[type];
  return { kind, type, bytes, name: text(body.name, 100) || `file.${end}`, sendAs: `${kind}.${end}` };
}

/** The action. deps: { db, requireAdmin, payments, publicErrorMessage, applyOrderRefund, shopCurrency, now? }. */
function disputeActions({ db, requireAdmin, payments, publicErrorMessage, applyOrderRefund, shopCurrency, now = () => new Date() }) {
  const orderRef = id => db.collection("orders").doc(id);

  // The returns policy as it stood when the customer paid (change-history keeps each change's words).
  async function policyOn(at) {
    const [settings, changes] = await Promise.all([
      db.collection("settings").doc("website").get(),
      db.collection("change-history").where("kind", "==", "policy").where("key", "==", "returns").limit(200).get(),
    ]);
    const next = changes.docs.map(d => d.data()).filter(c => String(c.at) > at).sort((a, b) => (String(a.at) < String(b.at) ? -1 : 1))[0];
    return text(next ? next.before : settings.data()?.policies?.returns, 20_000);
  }
  async function messagesOf(order, since) {
    const email = text(order.customer?.email, 254).toLowerCase();
    if (!email) return [];
    const snap = await db.collection("contactMessages").where("email", "==", email).limit(100).get();
    return snap.docs.map(d => d.data()).map(m => ({ at: iso(m.createdAt), m })).filter(({ at }) => at && at >= since)
      .sort((a, b) => (a.at < b.at ? -1 : 1)).slice(-20)
      .map(({ at, m }) => ({ on: day(at), text: text(m.message, 2000), replies: (Array.isArray(m.replies) ? m.replies : []).slice(-10).map(r => ({ on: day(r?.at), text: text(r?.body, 2000) })) }));
  }
  async function gather(order, charge) {
    const paidAt = iso(order.paidAt || order.createdAt);
    const [messages, policy] = await Promise.all([messagesOf(order, iso(order.createdAt) || paidAt), policyOn(paidAt)]);
    return proofOf(order, { charge, messages, policy });
  }
  const viewOf = (order, { dispute, charge }, proof) => {
    const asking = String(dispute.status).startsWith("warning_"), card = charge?.payment_method_details?.type;
    // Some card networks add their own fee and their own form: those are answered on the provider's page.
    const special = dispute.reason === "noncompliant" || !!dispute.enhanced_eligibility_types?.length && dispute.enhanced_eligibility_types.includes("visa_compliance");
    const fee = ANSWER_FEE[String(dispute.currency).toLowerCase()];
    return {
      status: dispute.status, reason: dispute.reason || "general", amountMinor: dispute.amount, currency: String(dispute.currency || "").toUpperCase(), asking,
      dueAt: dispute.evidence_details?.due_by ? new Date(dispute.evidence_details.due_by * 1000).toISOString() : "",
      canAnswer: WAITING.includes(dispute.status) && !special && dispute.evidence_details?.past_due !== true, elsewhere: special,
      withBank: WITH_BANK.includes(dispute.status), late: dispute.evidence_details?.past_due === true,
      feeMinor: asking || (card && card !== "card") ? 0 : fee ?? null, proof,
      files: (order.disputeAnswer?.files || []).map(({ kind, name, size }) => ({ kind, name, size })),
      sentAt: order.disputeAnswer?.sentAt || "", sentWith: order.disputeAnswer?.sentAt ? (order.disputeAnswer.proof || []).length + (order.disputeAnswer.files || []).length : 0,
    };
  };
  const record = (id, make) => db.runTransaction(async tx => {
    const snap = await tx.get(orderRef(id));
    if (snap.exists) tx.update(orderRef(id), make(snap.data()));
  });
  const event = (order, message, actor, at) => [...(order.activity || []), { type: "event", message, createdAt: at, actor }];

  async function handleAnswerDispute(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    const orderId = String(req.body?.orderId || ""), op = req.body?.op, by = adminUser.email || adminUser.uid || "admin";
    try {
      if (!/^[\w-]{1,128}$/.test(orderId)) throw new DisputeError("Missing order.");
      if (!["read", "file", "dropFile", "send", "giveUp"].includes(op)) throw new DisputeError("Unknown request.");
      const snap = await orderRef(orderId).get();
      if (!snap.exists) throw new DisputeError("This order can't be found.", 404);
      const order = snap.data(), kept = order.disputeAnswer?.files || [];
      if (op === "dropFile") {
        await record(orderId, current => ({ disputeAnswer: { ...current.disputeAnswer, files: (current.disputeAnswer?.files || []).filter(f => f.kind !== req.body.kind) } }));
        return res.status(200).json({ ok: true });
      }
      const file = op === "file" ? fileFrom(req.body, kept) : null;
      const answer = await payments.withDispute(orderId, order, async found => {
        const { dispute, charge } = found, open = WAITING.includes(dispute.status) && !dispute.evidence_details?.past_due;
        if (op === "read") return viewOf(order, found, await gather(order, charge));
        if (!open) throw new DisputeError("The bank isn't waiting for an answer any more. Reload the page.", 409);
        if (op === "file") {
          const id = await found.addFile({ name: file.sendAs, type: file.type, data: file.bytes });
          await record(orderId, current => ({ disputeAnswer: { ...current.disputeAnswer, files: [...(current.disputeAnswer?.files || []).filter(f => f.kind !== file.kind), { id, kind: file.kind, name: file.name, size: file.bytes.length }] } }));
          return { ok: true };
        }
        const at = now().toISOString();
        if (op === "giveUp") {
          if (String(dispute.status).startsWith("warning_")) throw new DisputeError("No money has been taken yet. Refund the order instead.", 409);
          const closed = await found.giveUp();
          await record(orderId, current => ({ disputeStatus: closed.status, disputeId: dispute.id, updatedAt: at, activity: event(current, "You let the customer keep the money their bank took back.", by, at) }));
          if (closed.status === "lost") await applyOrderRefund(orderId, { provider: "dispute", amountMinor: closed.amount, currency: closed.currency, status: "succeeded", restock: false, actor: by, note: "not contested" });
          return { status: closed.status };
        }
        const words = text(req.body.words, MAX_WORDS);
        if (!words) throw new DisputeError("Write a few words for the bank first.");
        const view = viewOf(order, found, []);
        if (!view.canAnswer) throw new DisputeError("This one has to be answered on your payment provider's page.", 409);
        // Only what the order holds now, and only what the owner left ticked.
        const chosen = Array.isArray(req.body.proof) ? req.body.proof : [];
        const proof = (await gather(order, charge)).filter(p => chosen.includes(p.id));
        const sent = await found.answer(evidenceFor(order, { words, proof, files: kept, charge, currency: dispute.currency, priced: shopCurrency() }));
        await record(orderId, current => ({
          disputeStatus: sent.status, disputeId: dispute.id, updatedAt: at,
          disputeAnswer: { ...current.disputeAnswer, files: kept, sentAt: at, by, words, proof: proof.map(p => p.id) },
          activity: event(current, "Your answer went to the customer's bank.", by, at),
        }));
        return { status: sent.status, sentAt: at };
      });
      if (!answer) throw new DisputeError("The bank's question can't be found for this payment.", 404);
      return res.status(200).json(answer);
    } catch (err) {
      if (err instanceof DisputeError) return res.status(err.status).json({ error: err.message });
      if (err?.code === "dispute_evidence_page_limit_exceeded") return res.status(400).json({ error: "The PDF has too many pages for the bank. Send only the pages that matter, under 50 in all." });
      console.error("Answering a bank failed:", err);
      return res.status(500).json({ error: publicErrorMessage(err, "We couldn't reach the bank's question. Please try again.") });
    }
  }
  return { handleAnswerDispute };
}

/** The shop's email when a bank asks ("opened") or decides ("closed"): { subject, html }, or null when nothing changed for it. */
function disputeNews({ type, dispute, order, orderId, link, amount, escapeHtml: esc }) {
  const who = text(order.customer?.name, 120).split(/\s+/)[0] || "Your customer", number = order.orderId || orderId;
  const due = dispute.evidence_details?.due_by ? new Date(dispute.evidence_details.due_by * 1000).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" }) : "";
  const asking = String(dispute.status).startsWith("warning_");
  let subject, body, button = "Open the order";
  if (type === "charge.dispute.created") {
    subject = asking ? `${who}'s bank is asking about order ${number}` : `${who}'s bank took back ${amount}`;
    body = asking ? `The bank hasn't taken any money. It wants to know more about order ${number} before it decides.` : `The bank is holding the money for order ${number} while it asks for your side.`;
    body += due ? ` Answer by ${due}, or the customer keeps it.` : "";
    button = "Answer the bank";
  } else if (type === "charge.dispute.closed" && dispute.status === "won") {
    subject = `You won: ${amount} is yours again`;
    body = `${who}'s bank agreed with you about order ${number}. The money comes back with your next payout.`;
  } else if (type === "charge.dispute.closed" && dispute.status === "lost") {
    subject = `${who}'s bank decided on order ${number}`;
    body = `The customer keeps the ${amount}. The order now shows as refunded.`;
  } else if (type === "charge.dispute.closed" && dispute.status === "warning_closed") {
    subject = `${who}'s bank has no more questions about order ${number}`;
    body = "No money was taken.";
  } else return null;
  subject = subject.replace(/[\r\n]+/g, " ").slice(0, 180);
  return { subject, html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;line-height:1.55;"><h2 style="margin:0 0 16px;">${esc(subject)}</h2><p style="margin:0 0 16px;">${esc(body)}</p><p style="margin:0;"><a href="${esc(link)}">${button}</a></p></div>` };
}

module.exports = { disputeActions, disputeNews, proofOf, evidenceFor, FILE_KINDS };
