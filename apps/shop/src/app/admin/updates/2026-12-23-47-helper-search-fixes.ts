import type { AppUpdate } from "../appUpdates";

export default {
  id: "helper-search-fixes",
  date: "2026-12-23",
  title: "The Helper writes collection introductions, and shows Google's words as they are",
  summary: "Asking the Helper for collection introductions stopped with a message about a book title. It now writes them from the products inside. Beside new words for your home page you see exactly what Google gets today, and the Helper says so when you have no collections or photos yet.",
  links: [{ label: "Ask the Helper", tab: "helper" }],
} satisfies AppUpdate;
