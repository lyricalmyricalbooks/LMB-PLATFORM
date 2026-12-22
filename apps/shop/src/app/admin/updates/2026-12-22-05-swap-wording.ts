import type { AppUpdate } from "../appUpdates";

export default {
  id: "swap-wording",
  date: "2026-12-22",
  title: "A size swap no longer reads as a refund",
  summary: "Your stockroom history now calls a size swap a swap or return, not a refund. Matching your first item to a new stockroom link also works now.",
  links: [{ label: "Open orders", tab: "orders" }],
} satisfies AppUpdate;
