import type { AppUpdate } from "../appUpdates";

export default {
  id: "thank-you-offer",
  date: "2026-12-22",
  title: "Offer one more thing after an order",
  summary: "The thank-you page can offer one product from the Goes well with picks of what was just bought. It goes in the same parcel and is paid as a second small order. It is off until you turn it on in the website designer under Checkout.",
  links: [{ label: "Open the website designer", tab: "settings", settingsTab: "designer", studio: "designer?tab=sections" }],
} satisfies AppUpdate;
