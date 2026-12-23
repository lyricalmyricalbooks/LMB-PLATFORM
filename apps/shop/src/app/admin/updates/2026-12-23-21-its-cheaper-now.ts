import type { AppUpdate } from "../appUpdates";

export default {
  id: "its-cheaper-now",
  date: "2026-12-23",
  title: "Tell people when something they saved costs less",
  summary: "When you lower a price, the product page shows how many people saved it and offers to email them. Nothing goes out unless you press the button, and each person hears at most once a month. It's off until you turn it on.",
  links: [{ label: "Turn on the email", tab: "settings", settingsTab: "notifications" }],
} satisfies AppUpdate;
