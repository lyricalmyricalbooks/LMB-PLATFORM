import type { AppUpdate } from "../appUpdates";

export default {
  id: "tidier-lists-2026-12-06",
  date: "2026-12-06",
  title: "Tidier lists: Orders, Customers, Reviews, Collections and Stockists",
  summary: "Orders: an order's total no longer touches its Paid tag. Customers: a town and country stay on one line. Reviews: dates read \"Dec 6, 2026\" instead of a timestamp with seconds, and the Pending tag only shows in All, where reviews are mixed. Collections no longer repeats the page's own sentence. Stockists: a shorter line under the title, every tile has its small line, the overdue note sits above the list, and the list no longer repeats the page title.",
  links: [{ label: "Open Reviews", tab: "reviews" }],
} satisfies AppUpdate;
