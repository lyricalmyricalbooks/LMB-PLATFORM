import type { AppUpdate } from "../appUpdates";

export default {
  id: "photos-named-not-described",
  date: "2026-12-23",
  title: "The Helper finds the photos that still need a description",
  summary: "A new photo starts with your product's name as its description, and the Helper took that as done. It now offers to say what those photos really show, for Google and screen readers. Words you wrote yourself are left alone.",
  links: [{ label: "Ask the Helper", tab: "helper" }],
} satisfies AppUpdate;
