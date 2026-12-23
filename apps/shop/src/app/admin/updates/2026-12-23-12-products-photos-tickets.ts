import type { AppUpdate } from "../appUpdates";

export default {
  id: "products-photos-tickets",
  date: "2026-12-23",
  title: "Products open on photos, discounts look like tickets",
  summary: "Products now shows every product as a photo with its price and what is left, and you can still switch to the list or the table. Discounts are tickets with the offer in big letters and how often each was used. Gift cards look like cards, with a search by name or last four. Sales channels opens with your website and your own photos.",
  links: [{ label: "Open Products", tab: "catalog" }, { label: "Open Discounts", tab: "discounts" }, { label: "Open Gift cards", tab: "giftCards" }],
} satisfies AppUpdate;
