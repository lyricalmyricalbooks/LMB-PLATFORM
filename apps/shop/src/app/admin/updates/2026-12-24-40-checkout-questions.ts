import type { AppUpdate } from "../appUpdates";

export default {
  id: "checkout-questions",
  date: "2026-12-24",
  title: "Ask your own questions at checkout",
  summary: "Ask for a delivery day, a name to engrave, how to wrap it, or anything else you need. Pick which days can be chosen and which products a question is for. The answers show at the top of the order, on the packing slip and in the emails.",
  links: [{ label: "Open Checkout questions", tab: "settings", settingsTab: "questions" }],
} satisfies AppUpdate;
