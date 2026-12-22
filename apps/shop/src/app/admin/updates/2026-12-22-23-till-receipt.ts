import type { AppUpdate } from "../appUpdates";

export default {
  id: "till-receipt",
  date: "2026-12-22",
  title: "Email a receipt from the Till",
  summary:
    "After a sale in the Till, at a fair or in your shop, press Email a receipt and type the buyer's address. They get a tidy list of what they bought and what they paid.",
  links: [{ label: "Open the Till", tab: "stockroom/pos" }],
} satisfies AppUpdate;
