import type { AppUpdate } from "../appUpdates";

export default {
  id: "studio-one-panel",
  date: "2026-12-22",
  title: "A calmer website designer, with one panel on the left",
  summary: "The designer now opens on your page. Click anything and the list on the left turns into its settings: the few you change most come first, and the rest wait under More choices. One button takes you back to the page. Move, duplicate, hide and delete sit on the part itself, so nothing shows twice.",
  links: [{ label: "Open the website designer", tab: "settings", settingsTab: "designer", studio: "designer?tab=sections" }],
} satisfies AppUpdate;
