import type { AppUpdate } from "../appUpdates";

export default {
  id: "studio-click-opens-words",
  date: "2026-12-22",
  title: "Click words in the website designer and their box opens",
  summary: "Clicking a headline or any other words on your page now opens that part's settings and brings the box for those words into view. Before, the settings of the last part you had open stayed on screen. A double click still lets you type right on the page.",
  links: [{ label: "Open the website designer", tab: "settings", settingsTab: "designer", studio: "designer?tab=sections" }],
} satisfies AppUpdate;
