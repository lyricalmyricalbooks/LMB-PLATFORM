import type { AppUpdate } from "../appUpdates";

export default {
  id: "studio-starter-defaults-2026-12-01",
  date: "2026-12-01",
  title: "Studio knows which settings came with your starter website",
  summary: "Studio's style settings now count only the changes you made yourself, not the ones your starter website came with. When you change one, “Use Larder's value” (or your starter's name) puts the starter's choice back, instead of a plain default that could break the look. Settings that only show once a switch is on, like the announcement bar's colours, now say so with a button to turn it on.",
  links: [{ label: "Online store", tab: "design" }],
} satisfies AppUpdate;
