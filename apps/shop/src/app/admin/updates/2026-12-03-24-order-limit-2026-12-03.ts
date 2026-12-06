import type { AppUpdate } from "../appUpdates";

export default {
  id: "order-limit-2026-12-03",
  date: "2026-12-03",
  title: "Limit per order",
  summary: "Set the most a shopper can buy of a product in one order, or of one size or colour. The product page says \"Limit 2 per order\", the bag stops at it (sizes of one product count together), and checkout refuses any order over it, so a drop or a small batch reaches more people. Orders you make yourself with a payment link, and stockist orders, aren't limited.",
  links: [{ label: "Products", tab: "catalog" }],
} satisfies AppUpdate;
