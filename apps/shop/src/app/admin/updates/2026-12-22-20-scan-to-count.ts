import type { AppUpdate } from "../appUpdates";

export default {
  id: "scan-to-count",
  date: "2026-12-22",
  title: "Count your shelf by scanning",
  summary:
    "In Count stock, press Scan to count and show your phone each copy's barcode, one after another. Each scan adds one to that product, so you can count a shelf without scrolling or typing.",
  links: [{ label: "Open Inventory", tab: "inventory" }],
} satisfies AppUpdate;
