import type { AppUpdate } from "../appUpdates";

export default {
  id: "money-adds-up",
  date: "2026-12-30",
  title: "Discounts, tax and refunds add up in more cases",
  summary: "Checking out a client at the desk now charges sales tax on add-ons, and a discount lowers the tax too. Changing an order gives back what the customer really paid for that item, even when an offer only covered some of the order. Refunds on orders paid in another currency use that order's own rate. A gift at a fair no longer counts as a sale. Records you already have stay as they are.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
