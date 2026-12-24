import type { AppUpdate } from "../appUpdates";

export default {
  id: "skipped-question-saves",
  date: "2026-12-24",
  title: "What do you sell? saves for every new shop",
  summary: "If you skipped this question when you signed up, Continue on Home could refuse to save. It works now, and nothing is ticked for you until you choose. If a step can't save, the message says which one. On a phone the top bar says how many steps are left instead of just Open, and the last question before you open is easier to read.",
  links: [{ label: "Open Home", tab: "overview" }],
} satisfies AppUpdate;
