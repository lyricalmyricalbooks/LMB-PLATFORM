import type { AppUpdate } from "../appUpdates";

export default {
  id: "scan-tracking-number",
  date: "2026-12-22",
  title: "Scan a shipping label instead of typing its number",
  summary:
    "When you mark an order as shipped with your own label, press Scan the label instead and point your phone at the label's long barcode. The tracking number fills in for you, so there is nothing to retype.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
