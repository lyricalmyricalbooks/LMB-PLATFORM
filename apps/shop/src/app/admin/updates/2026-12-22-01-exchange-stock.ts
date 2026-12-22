import type { AppUpdate } from "../appUpdates";

export default {
  id: "exchange-stock",
  date: "2026-12-22",
  title: "Size swaps now count correctly",
  summary: "Swapping a returned item for another size now moves the copies in your stockroom too. A swap is also refused when another shopper is paying for the last one.",
  links: [{ label: "Open orders", tab: "orders" }],
} satisfies AppUpdate;
