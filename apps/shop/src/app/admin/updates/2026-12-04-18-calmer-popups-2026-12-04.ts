import type { AppUpdate } from "../appUpdates";

export default {
  id: "calmer-popups-2026-12-04",
  date: "2026-12-04",
  title: "Calmer pop-up windows",
  summary: "Windows that had a row of five or more buttons now show one main button for the next step, with the rest in a More menu at the bottom left. An invoice offers Mark sent or Remind, a quote offers Accepted: make invoice, a gift card offers Adjust balance, and a booking offers Check out until it's paid. Nothing was taken away.",
  links: [{ label: "Stockroom", tab: "inventory" }, { label: "Gift cards", tab: "giftCards" }, { label: "Bookings", tab: "bookings" }],
} satisfies AppUpdate;
