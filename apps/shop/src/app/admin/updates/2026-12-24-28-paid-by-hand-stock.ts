import type { AppUpdate } from "../appUpdates";

export default {
  id: "paid-by-hand-stock",
  date: "2026-12-24",
  title: "Orders paid by hand always count against stock",
  summary: "When you marked an order paid that came in cash, by e-transfer or by bank, while too few were left or while another shopper was checking out with the last ones, the items were never taken out of stock and nothing told you. They are now always counted, and the order is flagged as oversold so you can restock or write to the customer. The items are also no longer set aside for another half hour after you mark the order paid. Checked with made-up orders.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
