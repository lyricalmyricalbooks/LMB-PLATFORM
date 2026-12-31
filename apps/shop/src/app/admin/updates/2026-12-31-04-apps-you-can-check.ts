import type { AppUpdate } from "../appUpdates";

export default {
  id: "apps-you-can-check",
  date: "2026-12-31",
  title: "See what each app got, and send again",
  summary: "An app's page now lists the orders it got lately. If one didn't go, it says why, and one press sends it again. When an app stops, your alerts say so. The app store also finds apps by everyday words, like newsletter or labels.",
  links: [{ label: "Open Apps", tab: "settings", settingsTab: "apps" }],
} satisfies AppUpdate;
