import type { AppUpdate } from "../appUpdates";

export default {
  id: "photo-words-that-finish",
  date: "2026-12-24",
  title: "Photo descriptions end properly and fit",
  summary: "When the Helper described a photo at length, its words could stop half way and show a red length warning. They now end where a phrase ends and stay inside the length shown.",
  links: [{ label: "Ask the Helper", tab: "helper" }],
} satisfies AppUpdate;
