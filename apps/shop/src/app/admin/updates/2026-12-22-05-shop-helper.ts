import type { AppUpdate } from "../appUpdates";

export default {
  id: "shop-helper",
  date: "2026-12-22",
  title: "A shop helper, in testing",
  summary: "We're trying AI help on our test shops first: a switch and a monthly limit in Plan & billing, charged at cost. It stays off unless an owner turns it on, and your shop doesn't have it yet.",
  links: [{ label: "Open Plan & billing", tab: "settings", settingsTab: "plan" }],
} satisfies AppUpdate;
