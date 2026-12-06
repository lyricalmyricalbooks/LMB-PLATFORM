import type { AppUpdate } from "../appUpdates";

export default {
  id: "check-kinds-2026-12-03",
  date: "2026-12-03",
  title: "Check the kinds of the products you already have",
  summary: "Products saved before product kinds existed got a suggested kind from their type and name. The Products page now says how many are waiting, and Check kinds lists them all in one place: change any that are wrong, then confirm them at once. Books aren't listed, because they follow their format on their own.",
  links: [{ label: "Products", tab: "catalog" }],
} satisfies AppUpdate;
