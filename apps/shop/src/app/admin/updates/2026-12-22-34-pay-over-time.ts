import type { AppUpdate } from "../appUpdates";

export default {
  id: "pay-over-time",
  date: "2026-12-22",
  title: "A pay-over-time line under the price",
  summary: "Turn it on in the website designer under Product page. It uses the plans you have switched on in Stripe (Klarna, Afterpay or Affirm) and shows only when the shopper and the price qualify. It is off until you turn it on.",
  links: [{ label: "Open the website designer", tab: "settings", settingsTab: "designer", studio: "designer?tab=sections" }],
} satisfies AppUpdate;
