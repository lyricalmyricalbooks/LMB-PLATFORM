import type { AppUpdate } from "../appUpdates";

export default {
  id: "stockroom-tidy",
  date: "2026-11-30",
  title: "Tidier stockroom pages",
  summary:
    "Stockists has its Add a stockist button by the title and every tile lines up. The bank feed no longer hides words behind the category box. All sales says how much the best channel sold, To-do's rows line up with their headings and says Open stockists, and the till's empty cart breathes. A page that couldn't load now shows a plain card with a Try again button.",
  links: [{ label: "Inventory", tab: "inventory" }],
} satisfies AppUpdate;
