import type { AppUpdate } from "../appUpdates";

export default {
  id: "a-normal-day-made-smoother",
  date: "2026-12-28",
  title: "Orders and new products are smoother to work through",
  summary: "Buy a label now takes you right to the parcel boxes, and the prices come into view when they arrive. A new product's page stays put after its first save. Clicking a box that holds 0 lets you type over it. A few buttons that went pale when you pointed at them are readable again, and shops that don't sell books no longer read \"book\" in small messages.",
  links: [{ label: "Open Orders", tab: "orders" }, { label: "Open Products", tab: "catalog" }],
} satisfies AppUpdate;
