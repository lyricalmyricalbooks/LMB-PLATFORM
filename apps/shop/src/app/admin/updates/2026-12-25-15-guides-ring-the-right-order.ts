import type { AppUpdate } from "../appUpdates";

export default {
  id: "guides-ring-the-right-order",
  date: "2026-12-25",
  title: "The order guides point at an order you can use",
  summary: "“Refund an order” now rings an order that has been paid, and “Send an order” one that is ready to pack, instead of whichever came second. When there is none, the guide says so.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
