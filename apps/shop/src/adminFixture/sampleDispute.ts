// Orders › an order whose customer's bank took the money back, answered without a server. `&bank=arrived` (the default
// when the parameter is there), `asking`, `bare`, `sent`, `late`, `elsewhere` or `down` starts Dana's order that way.
import { BankRefused, disputeApi, type BankQuestion } from "../app/admin/dispute/disputeApi";

export function sampleDispute(kind: string, orders: any[]): Partial<typeof disputeApi> {
  const dana = orders.find((o) => o.customer?.name?.startsWith("Dana") && o.paymentStatus === "paid" && o.status === "paid");
  if (!kind || !dana) return {};
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
  const cents = Math.round(dana.total * 100);
  Object.assign(dana, { disputeStatus: kind === "sent" ? "under_review" : kind === "asking" ? "warning_needs_response" : "needs_response", disputeId: "du_sample", stripePaymentIntentId: "pi_sample",
    ...(kind === "bare" ? {} : { status: "completed", fulfillmentStatus: "delivered", shippedAt: day(-19), deliveredAt: day(-15), trackingCarrier: "Canada Post", trackingNumber: "7023210039414604" }) });
  const q: BankQuestion = {
    status: dana.disputeStatus, reason: kind === "bare" ? "general" : "product_not_received", amountMinor: cents, currency: "CAD", dueAt: day(15), asking: kind === "asking",
    canAnswer: !["sent", "late", "elsewhere"].includes(kind), elsewhere: kind === "elsewhere", late: kind === "late", withBank: kind === "sent", feeMinor: kind === "asking" ? 0 : 1500,
    proof: kind === "bare" ? [{ id: "receipt", count: 3 }] : [
      { id: "delivery", delivered: day(-15).slice(0, 10), sent: day(-19).slice(0, 10), carrier: "Canada Post", tracking: "7023210039414604" }, { id: "receipt", count: 3 }, { id: "address", city: "Vancouver, BC" },
      { id: "messages", list: [{ on: day(-14).slice(0, 10), text: "It came today, thank you! The jam is lovely.", replies: [{ on: day(-14).slice(0, 10), text: "So glad. Enjoy it!" }] }, { on: day(-9).slice(0, 10), text: "Do you have the same one in a bigger jar?", replies: [] }] },
      { id: "policy", policy: "Returns within 30 days." }],
    files: [], sentAt: kind === "sent" ? day(0) : "", sentWith: kind === "sent" ? 5 : 0,
  };
  const soon = <T,>(make: () => T) => new Promise<T>((ok, no) => setTimeout(() => { try { ok(make()); } catch (e) { no(e); } }, 150));
  return {
    read: () => soon(() => { if (kind === "down") throw new BankRefused("We couldn't reach the bank's question. Please try again."); return structuredClone(q); }),
    addFile: (_id, f) => soon(() => { q.files = [...q.files.filter((x) => x.kind !== f.kind), { kind: f.kind, name: f.name, size: f.data.length }]; return { ok: true as const }; }),
    dropFile: (_id, k) => soon(() => { q.files = q.files.filter((x) => x.kind !== k); return { ok: true as const }; }),
    send: (_id, a) => soon(() => { Object.assign(q, { status: "under_review", withBank: true, canAnswer: false, sentAt: new Date().toISOString(), sentWith: a.proof.length + q.files.length }); dana.disputeStatus = "under_review"; return { status: "under_review" }; }),
    giveUp: () => soon(() => { Object.assign(dana, { disputeStatus: "lost", paymentStatus: "refunded", status: "refunded" }); return { status: "lost" }; }),
  };
}
