import type { AppUpdate } from "../appUpdates";

export default {
  id: "gift-tick",
  date: "2026-12-22",
  title: "A “This is a gift” tick at checkout",
  summary: "Turn it on in the website designer under Checkout. Shoppers can tick that the order is a gift and add a message. The packing slip greets the person receiving it, prints the message and shows no prices, and the order page and your order email say it is a gift. It is off until you turn it on.",
  links: [{ label: "Open the website designer", tab: "settings", settingsTab: "designer", studio: "designer?tab=sections" }],
} satisfies AppUpdate;
