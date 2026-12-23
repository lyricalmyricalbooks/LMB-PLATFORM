import type { AppUpdate } from "../appUpdates";

export default {
  id: "pop-ups-with-pictures",
  date: "2026-12-23",
  title: "Pop-ups you can read at a glance",
  summary: "Every pop-up and side panel now opens with a small coloured picture of what it is about: a bin before something is deleted, a gift for gift cards, a van for shipping. A customer's pop-up shows their initials and a product's shows its photo. The plain grey boxes your browser used to show are gone from your shop, the stockroom, your account and sign-up.",
  links: [
    { label: "Open Customers", tab: "customers" },
    { label: "Open Gift cards", tab: "giftCards" },
    { label: "Open Team", tab: "settings", settingsTab: "team" },
  ],
} satisfies AppUpdate;
