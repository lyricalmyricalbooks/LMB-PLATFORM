import type { AppUpdate } from "../appUpdates";

export default {
  id: "change-paid-order",
  date: "2026-12-24",
  title: "Change an order after it's paid",
  summary: "Open an order that hasn't left yet and choose Change order from its menu. Change how many, swap one product for another, or take something off the price. You see what the customer owes or gets back before you save. They can pay by a link in their email, and money can go back to their card or as store credit.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
