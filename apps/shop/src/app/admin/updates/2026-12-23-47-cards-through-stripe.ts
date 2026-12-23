import type { AppUpdate } from "../appUpdates";

export default {
  id: "cards-through-stripe",
  date: "2026-12-23",
  title: "Card payments go through Stripe",
  summary: "Every shop now takes cards through its own Stripe account, so there is one less thing to choose when you set up. Square is no longer offered. PayPal and paying by hand work as before.",
  links: [{ label: "Open Payments", tab: "settings", settingsTab: "payments" }],
} satisfies AppUpdate;
