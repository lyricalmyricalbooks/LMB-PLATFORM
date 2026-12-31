import type { AppUpdate } from "../appUpdates";

export default {
  id: "desk-tax-stock",
  date: "2026-12-31",
  title: "Sell your products when you check out a booking",
  summary: "Your products now show at a booking's Check out, one line for each size, at today's price. The shop's sales tax is added and the stock goes down when you finish.",
  links: [{ label: "Open bookings", tab: "bookings" }],
} satisfies AppUpdate;
