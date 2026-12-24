import type { AppUpdate } from "../appUpdates";

export default {
  id: "weekly-backup-alert",
  date: "2026-12-24",
  title: "No more false backup alert",
  summary: "Your shop's own backup copy runs every week, but the alert called it overdue after two days. It now speaks up only when a week's copy really is late, or when a backup fails.",
  links: [{ label: "Open Backups", tab: "stockroom/backups" }],
} satisfies AppUpdate;
