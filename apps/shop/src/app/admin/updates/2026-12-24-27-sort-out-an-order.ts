import type { AppUpdate } from "../appUpdates";

export default {
  id: "sort-out-an-order",
  date: "2026-12-24",
  title: "Customers can sort out their own orders",
  summary: "On an order's page, customers can ask to return something: they tick the items, say what went wrong, and pick money back, a gift card or the same item again. They can also correct the delivery address until you pack it, ask to cancel, download a receipt and buy one item again. You still decide every return and cancellation. When you say yes to a return, you can add the label from your carrier and your customer prints it from their order page. A new Answer to a return email tells them what you decided. Returns still need to be switched on under Settings, Shipping, Returns.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
