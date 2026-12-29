import type { AppUpdate } from "../appUpdates";

export default {
  id: "pickup-says-what-is-missing",
  date: "2026-12-29",
  title: "Pickup and local delivery say what is missing",
  summary: "When a pickup spot or delivery area can't be saved yet, the page now says why in plain words, right at the box. Press a line in the list to go to it. Nothing is marked while you are still filling in a new one.",
  links: [{ label: "Open Shipping", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
