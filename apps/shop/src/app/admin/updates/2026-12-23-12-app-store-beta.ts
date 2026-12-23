import type { AppUpdate } from "../appUpdates";

export default {
  id: "app-store-beta",
  date: "2026-12-23",
  title: "A new app store (Beta)",
  summary: "Every app now has its own page: what it does, how to connect it, and what it gets from your shop. Connected shows how each app is doing, with any that need you first. Google, Clarity and ad tracking are in there too, and their settings stay where they were.",
  links: [{ label: "Open Apps", tab: "settings", settingsTab: "apps" }],
} satisfies AppUpdate;
