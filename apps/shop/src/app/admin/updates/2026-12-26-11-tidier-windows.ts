import type { AppUpdate } from "../appUpdates";
export default {
  id: "tidier-windows",
  date: "2026-12-26",
  title: "Pop-up windows, tidied one by one",
  summary: "We looked at about a hundred pop-up windows and fixed the ones with flaws. Changing a price from the product list now shows the product's own photo. Long questions on the product page no longer run past the edge of their window. Block time shows first names when several bookings share an hour, so none are cut in half. A sale's details skip what wasn't recorded, and say You or your team. Social posts, the activity list, sent emails and backups now go by your shop's own clock, so a post you schedule while travelling goes out at the shop's time. Checked with a sample shop.",
  links: [{ label: "Open Products", tab: "catalog" }],
} satisfies AppUpdate;
