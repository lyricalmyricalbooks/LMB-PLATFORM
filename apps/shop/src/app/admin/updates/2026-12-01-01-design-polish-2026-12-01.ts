import type { AppUpdate } from "../appUpdates";

export default {
  id: "design-polish-2026-12-01",
  date: "2026-12-01",
  title: "Tidier messages, orders and settings",
  summary: "Drop-down boxes such as a team member's role show their arrow again, so they no longer look like text boxes. Messages show dates like \"Dec 1, 2026, 8:42 a.m.\" and their buttons line up down the list. An order's prices read in the page's own type, and Home's to-do buttons sit on one row. A page that couldn't load shows a clear Try again button in a plain card.",
  links: [{ label: "Messages", tab: "messages" }, { label: "Team", tab: "settings", settingsTab: "team" }],
} satisfies AppUpdate;
