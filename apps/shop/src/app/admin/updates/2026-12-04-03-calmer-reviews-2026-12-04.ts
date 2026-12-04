import type { AppUpdate } from "../appUpdates";

export default {
  id: "calmer-reviews-2026-12-04",
  date: "2026-12-04",
  title: "A calmer Reviews page, and one bell for alerts",
  summary: "The four tiles at the top of Reviews (Waiting, Published, Hidden and All) are now the filters, so the row of tabs that repeated the same counts is gone. On a phone the tiles sit in one short row you can swipe, so your reviews start on the first screen. Approve and Reject for ticked reviews appear only once you tick one. On a laptop the bell at the top now carries your alert count and opens them first, above what's new, so the separate alerts pill is gone. This is the start of a wider tidy-up of the whole admin.",
  links: [{ label: "Reviews", tab: "reviews" }, { label: "Home", tab: "overview" }],
} satisfies AppUpdate;
