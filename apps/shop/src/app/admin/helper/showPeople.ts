// The helper's answers about people and one order (functions/shopDo/customers.js customer.show, orders.js order.show):
// read, matched and shown in the owner's browser. The AI is never told who anyone is, so nothing here goes back to it.
import { fmt } from "@stockroom/money.js";
import { readBookingsBetween } from "../bookingsApi";
import { buildCustomers, withBookings, withMovedCustomers, type CustomerRow } from "../customerInsights";
import { quietCustomers } from "../customerBoard";
import { chargedOf, formatMinor } from "../orderLines";
import { queueOf } from "../fulfillment";
import { SHOP_CURRENCY } from "../moneySign";
import { getOrdersCached } from "../ordersCache";
import { adminApi } from "../api";
import { orderNow } from "./finishOrders";
import { dayText, matches, n, type Rec, type Row, showing, stop } from "./stockroomFind";

const money = (amount: number) => fmt(amount, SHOP_CURRENCY);
const MOST = 8, DAY = 86_400_000;
const few = (rows: Row[]): Row[] => (rows.length > MOST ? [...rows.slice(0, MOST), ["And", `${rows.length - MOST} more, on the Customers page`]] : rows);
/** Two people with one name are told apart by their address. */
const named = (list: { c: CustomerRow; says: string }[]): Row[] => {
  const nameOf = (c: CustomerRow) => c.name.trim() || c.email;
  return few(list.map(({ c, says }) => [list.some((o) => o.c !== c && nameOf(o.c) === nameOf(c)) ? c.email : nameOf(c), says]));
};
const day = (at: number) => dayText(new Date(at).toLocaleDateString("en-CA"));
const visits = (c: CustomerRow) => (c.bookings || []).filter((b) => b.status === "confirmed");

async function everyone(): Promise<CustomerRow[]> {
  const now = Date.now();
  const [orders, bookings, notes] = await Promise.all([getOrdersCached(), readBookingsBetween(new Date(now - 365 * DAY).toISOString(), new Date(now + 183 * DAY).toISOString()).catch(() => []), adminApi.listCustomerNotes().catch(() => [])]);
  return withBookings(withMovedCustomers(buildCustomers(orders as Rec[]), notes), bookings);
}
const worth = (c: CustomerRow) => [c.orderCount ? `${money(c.totalSpent)}, ${n(c.orderCount, "order")}` : "", visits(c).length ? n(visits(c).length, "booking") : ""].filter(Boolean).join(", ") || "Nothing bought here yet";

const VIEWS: Record<string, (people: CustomerRow[], args: Rec) => Row[]> = {
  best(people) {
    const buyers = people.filter((c) => c.orderCount || visits(c).length);
    if (!buyers.length) return [["Customers", "Nobody has bought yet"]];
    return named(buyers.sort((a, b) => b.totalSpent - a.totalSpent || visits(b).length - visits(a).length || b.lastOrderAt - a.lastOrderAt).map((c) => ({ c, says: worth(c) })));
  },
  quiet(people) {
    const list = quietCustomers(people);
    return list.length ? named(list.map((c) => ({ c, says: `Last order ${day(c.lastOrderAt)}, ${money(c.totalSpent)} in all` }))) : [["Gone quiet", "Nobody: everyone ordered in the last six months"]];
  },
  new(people) {
    const list = people.filter((c) => c.orderCount && Date.now() - c.firstOrderAt < 30 * DAY).sort((a, b) => b.firstOrderAt - a.firstOrderAt);
    return list.length ? named(list.map((c) => ({ c, says: `First order ${day(c.firstOrderAt)}, ${money(c.totalSpent)}` }))) : [["New in the last 30 days", "Nobody"]];
  },
  bought(people, { productId }) {
    const list = people.flatMap((c) => {
      const orders = c.orders.filter((o) => o.paymentStatus === "paid" && (o.items || []).some((i: Rec) => (i.id ?? i.bookId) === productId));
      const copies = orders.reduce((sum, o) => sum + (o.items as Rec[]).filter((i) => (i.id ?? i.bookId) === productId).reduce((k, i) => k + (Number(i.quantity) || 1), 0), 0);
      return orders.length ? [{ c, last: Date.parse(orders[0].createdAt) || 0, copies }] : [];
    }).sort((a, b) => b.last - a.last);
    return list.length ? named(list.map(({ c, last, copies }) => ({ c, says: `${copies} bought, ${day(last)}` }))) : [["Bought on your website", "Nobody yet"]];
  },
  person(people, { who }) {
    const said = String(who).trim().toLowerCase(), found = said.includes("@") ? people.filter((c) => c.key === said) : matches(people, said, (c) => c.name);
    if (!found.length) return stop(`I can't find ${who} among your customers.`);
    if (found.length > 1) return [["Which one", `${found.length} people fit that name. Ask again with an email address`], ...named(found.map((c) => ({ c, says: `${c.email}, ${worth(c)}` })))];
    const [c] = found, next = visits(c).filter((b) => Date.parse(b.start) > Date.now()).at(-1);
    return [["Name", c.name || "Not given"], ["Email", c.email], ...([c.city, c.country].some(Boolean) ? [["Lives in", [c.city, c.country].filter(Boolean).join(", ")] as Row] : []), ["Bought", worth(c)],
      ...c.orders.slice(0, 5).map((o): Row => [`Order ${o.orderId || o.id}`, `${dayText(String(o.createdAt || ""))}, ${totalOf(o)}${o.paymentStatus === "refunded" ? ", refunded" : ""}`]), ...(next ? [["Next booking", dayText(next.start)] as Row] : [])];
  },
};
const totalOf = (o: Rec) => { const { currency, minor } = chargedOf(o); return formatMinor(minor, currency); };

export const showCustomers = showing(async (args) => VIEWS[args.about](await everyone(), args));

const PAID: Record<string, string> = { paid: "Paid", refunded: "Refunded", refund_pending: "Being refunded" };
export const showOrder = showing(async ({ orderId }) => {
  const o = await orderNow(orderId), a = o.shippingAddress || o.customer?.address || {}, where = [[a.street, a.unit].filter(Boolean).join(", "), a.city, a.state, a.zip, a.country].filter(Boolean).join(", ");
  return [["Placed", dayText(String(o.createdAt || ""))], ["Who", [o.customer?.name, o.customer?.email].filter(Boolean).join(", ") || "Not given"], ["Total", `${totalOf(o)}, ${(PAID[o.paymentStatus] || "Not paid").toLowerCase()}`],
    ["Where it stands", o.status === "cancelled" ? "Cancelled" : queueOf(o)], ...(where ? [["Going to", where] as Row] : []), ...(o.trackingNumber ? [["Tracking number", [o.trackingCarrier, o.trackingNumber].filter(Boolean).join(", ")] as Row] : []), ...(o.orderNote ? [["Their note", String(o.orderNote)] as Row] : [])];
});
