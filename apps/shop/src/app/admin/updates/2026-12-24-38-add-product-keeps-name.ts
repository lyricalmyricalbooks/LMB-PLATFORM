import type { AppUpdate } from "../appUpdates";

export default {
  id: "add-product-keeps-name",
  date: "2026-12-24",
  title: "Add product keeps the name you type",
  summary: "Type a product's name in the first window, such as Fig and cedar candle, and the page opens with it filled in. The list beside the page now takes you to Price and Stock, and the customs form shows only under Shipping & delivery.",
  links: [{ label: "Open Products", tab: "catalog" }],
} satisfies AppUpdate;
