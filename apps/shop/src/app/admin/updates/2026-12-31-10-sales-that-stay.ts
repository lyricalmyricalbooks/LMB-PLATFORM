import type { AppUpdate } from "../appUpdates";

export default {
  id: "sales-that-stay",
  date: "2026-12-31",
  title: "Stock, refunds and delivery prices add up",
  summary: "A sale you record by hand stays, even when a stockist sold the same thing at the same price. A refund's tax no longer comes off your sales, a cost that repeats is counted once, and changes made offline on two devices are both kept. Delivery is never shown as free with a price beside it.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
