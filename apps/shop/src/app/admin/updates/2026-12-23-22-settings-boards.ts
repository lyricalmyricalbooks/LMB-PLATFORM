import type { AppUpdate } from "../appUpdates";

export default {
  id: "settings-boards",
  date: "2026-12-23",
  title: "Settings pages that show how your shop stands",
  summary: "Your shop, Payments, Sales tax, Shipping, Team, Plan and billing, Security and Your data now open with the answer: whether you can take real payments, what tax you collect, where you ship and what your next bill is made of. The Settings list has a small picture for each page, and your shop's name is easy to read again in the night look.",
  links: [
    { label: "Open Settings", tab: "settings", settingsTab: "general" },
    { label: "Open Payments", tab: "settings", settingsTab: "payments" },
    { label: "Open Shipping", tab: "settings", settingsTab: "shipping" },
  ],
} satisfies AppUpdate;
