import type { AppUpdate } from "../appUpdates";

export default {
  id: "order-more",
  date: "2026-12-23",
  title: "Order more, and tick it off when it arrives",
  summary: "Reorder now writes the order for you from what is running low. Email it to your printer or maker, then type how many came and your count goes up by itself.",
  links: [{ label: "Reorder", tab: "inventory" }],
} satisfies AppUpdate;
