import type { AppUpdate } from "../appUpdates";

export default {
  id: "pickup-anywhere",
  date: "2026-12-24",
  title: "Pickup starts from your own address",
  summary: "Local pickup now uses your shop's town and postal or ZIP code, anywhere in Canada or the United States. Offer it to everyone, to people near you, or only to the areas you list. Example addresses, times and sample emails no longer mention Toronto.",
  links: [{ label: "Open pickup", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
