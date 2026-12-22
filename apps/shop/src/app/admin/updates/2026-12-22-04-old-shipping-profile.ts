import type { AppUpdate } from "../appUpdates";

export default {
  id: "old-shipping-profile",
  date: "2026-12-22",
  title: "Older shipping prices move into zones",
  summary: "A shipping price saved the old way now moves into zones when you open Settings > Shipping, keeping its countries, and products already on another profile stay there.",
  links: [{ label: "Open shipping", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
