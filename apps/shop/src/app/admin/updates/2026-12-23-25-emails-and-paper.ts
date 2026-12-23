import type { AppUpdate } from "../appUpdates";

export default {
  id: "emails-and-paper",
  date: "2026-12-23",
  title: "Better looking emails and printouts",
  summary: "Every email your shop sends now opens with its news in large words on your own colour, and an order shows a photo of each thing bought with a clear total. Your new order email starts with the amount and who it is from. The packing slip, pick list, day list and fair tally sheet match your invoices, with bigger boxes to tick and gift notes that stand out.",
  links: [
    { label: "Open Orders", tab: "orders" },
    { label: "Open Emails", tab: "settings", settingsTab: "notifications" },
  ],
} satisfies AppUpdate;
