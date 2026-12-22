import type { AppUpdate } from "../appUpdates";

export default {
  id: "fix-stock-from-order",
  date: "2026-12-22",
  title: "Fix a stock count without leaving the order",
  summary:
    "Under each item on an order, press Count wrong? A side panel shows the count, you type what is really on the shelf, and the order stays right where it was. There is an Undo.",
  links: [{ label: "Orders", tab: "orders" }],
} satisfies AppUpdate;
