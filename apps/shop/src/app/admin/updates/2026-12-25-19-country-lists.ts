import type { AppUpdate } from "../appUpdates";

export default {
  id: "country-lists",
  date: "2026-12-25",
  title: "Pick a country from a list",
  summary: "Where the admin asked you to type a country or its two letters (a new order to pay, a corrected donation receipt and a product's country of origin), you now pick it from a list.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
