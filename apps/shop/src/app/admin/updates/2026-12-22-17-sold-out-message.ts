import type { AppUpdate } from "../appUpdates";

export default {
  id: "sold-out-message",
  date: "2026-12-22",
  title: "A plainer message when something sells out at checkout",
  summary: "If the last one sells while a shopper is paying, checkout now says it has just sold out and to take it out of their bag. It no longer adds \"check your order status\", since nothing was charged.",
  links: [{ label: "Open Products", tab: "catalog" }],
} satisfies AppUpdate;
