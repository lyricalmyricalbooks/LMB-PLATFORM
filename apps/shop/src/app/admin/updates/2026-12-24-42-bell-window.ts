import type { AppUpdate } from "../appUpdates";

export default {
  id: "bell-window",
  date: "2026-12-24",
  title: "Every alert has its own button",
  summary: "Press the bell: each alert now opens the place that fixes it, and you can see when your shop was last checked. Hiding an alert works on all your devices and it comes back if the problem is still there, the next day if it's urgent or after a week. You're also told before a Stripe deadline, and what's new can be searched.",
  links: [{ label: "Open Home", tab: "overview" }],
} satisfies AppUpdate;
