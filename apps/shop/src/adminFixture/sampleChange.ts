// Orders › an order › Change order, answered without a server: the sum is worked out the plain way (no tax, no discount).
// `&change=waiting`, `expired` or `stuck` starts Dana's order with a change already made; `refused` always says no.
import { changeApi, ChangeRefused, type ChangeAsk, type ChangeSum } from "../app/admin/orderChange/changeApi";

const cents = (n: unknown) => Math.round((Number(n) || 0) * 100);
export function sampleChange(kind: string, orders: any[], products: any[]): Partial<typeof changeApi> {
  const dana = orders.find((o) => o.customer?.name?.startsWith("Dana") && o.paymentStatus === "paid" && o.status === "paid");
  if (dana) dana.paypalCaptureId ||= "sample";
  if (dana && ["waiting", "expired", "stuck"].includes(kind)) {
    const coffee = products.find((p) => p.id === "kombucha") || products[0];
    orders.push({ id: "changed-1", orderId: "1164-2", shipsWith: dana.id, source: "payment_link", paymentStatus: "unpaid", status: "pending_payment", customer: dana.customer, createdAt: new Date().toISOString(),
      items: [{ id: coffee.id, title: coffee.title, quantity: 1, price: 18, photoUrl: coffee.photoUrl || coffee.photos?.[0]?.url }, { ...dana.items[1], quantity: 1 }],
      paymentLink: { expiresAt: new Date(Date.now() + (kind === "expired" ? -1 : 13) * 86_400_000).toISOString() } });
    dana.partialRestockedItems = [{ index: 2, quantity: 1 }];
    Object.assign(dana, { refundedAmountMinor: 1600, refundedQuietMinor: 1600 });
    dana.changes = [{ id: "c1", at: new Date().toISOString(), state: kind === "stuck" ? "working" : "done", off: [{ index: 2, quantity: 1 }], on: [{ id: coffee.id, quantity: 1, price: 18 }, { id: dana.items[1].id, quantity: 1, price: 11 }],
      offMinor: 1600, takeOffMinor: 0, onMinor: 2900, netMinor: 1300, settle: "link", addedOrderId: "changed-1" }];
  }
  const work = (orderId: string, ask: ChangeAsk): ChangeSum => {
    if (kind === "refused") throw new ChangeRefused("That takes off more than the customer paid. Lower the amount.");
    const o = orders.find((x) => x.id === orderId);
    let offMinor = 0, onMinor = 0;
    for (const l of ask.lines) { const i = o.items[l.index], d = l.quantity - i.quantity; if (d < 0) offMinor -= d * cents(i.price); else onMinor += d * cents(i.price); }
    for (const a of ask.added) onMinor += a.quantity * cents(products.find((p) => p.id === a.id)?.retailPrice ?? products.find((p) => p.id === a.id)?.price);
    const paidMinor = cents(o.total), netMinor = onMinor - offMinor - ask.takeOffMinor;
    return { offMinor, takeOffMinor: ask.takeOffMinor, onMinor, netMinor, paidMinor, newTotalMinor: paidMinor + netMinor, currency: "CAD" };
  };
  const soon = <T,>(make: () => T) => new Promise<T>((ok, no) => setTimeout(() => { try { ok(make()); } catch (e) { no(e); } }, 150));
  return {
    preview: (id, ask) => soon(() => work(id, ask)),
    save: (id, ask) => soon(() => ({ changeId: ask.changeId, addedOrderId: null, netMinor: work(id, ask).netMinor, emailed: true })),
    finish: () => soon(() => ({ changeId: "c1", addedOrderId: null, netMinor: 0 })),
    callOff: () => soon(() => ({ changeId: "c1", addedOrderId: null, netMinor: 0 })),
  };
}
