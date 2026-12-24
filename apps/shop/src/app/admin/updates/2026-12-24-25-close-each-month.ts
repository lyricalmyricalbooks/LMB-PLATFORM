import type { AppUpdate } from "../appUpdates";

export default {
  id: "close-each-month",
  date: "2026-12-24",
  title: "Close a month when its books are right",
  summary: "On the Tax & Bookkeeping Overview, pick a month to see what it still needs, then close it. Nothing in a closed month can be added, changed or removed by mistake, and you can open it again any time. Website orders that arrive late still come in, and the month tells you it changed.",
  links: [{ label: "Open Tax & Bookkeeping", tab: "stockroom/books" }],
} satisfies AppUpdate;
