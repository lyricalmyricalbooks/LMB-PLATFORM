import type { AppUpdate } from "../appUpdates";

export default {
  id: "pages-open-at-the-top",
  date: "2026-12-23",
  title: "Every page opens at its top",
  summary: "Going to another page after scrolling down a long list now shows that page from its title, not halfway down. Closing an order or a product takes you back to the same place in the list.",
  links: [{ label: "Open Orders", tab: "orders" }, { label: "Open Products", tab: "catalog" }],
} satisfies AppUpdate;
