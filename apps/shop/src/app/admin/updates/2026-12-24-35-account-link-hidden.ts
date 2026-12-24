import type { AppUpdate } from "../appUpdates";

export default {
  id: "account-link-hidden",
  date: "2026-12-24",
  title: "Know when customers can't find their account",
  summary: "Some website designs leave the Account link out of the header. When yours does, Settings, Customer accounts now tells you and takes you to the designer to show it.",
  links: [{ label: "Open Customer accounts", tab: "settings", settingsTab: "accounts" }],
} satisfies AppUpdate;
