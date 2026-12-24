import type { AppUpdate } from "../appUpdates";

export default {
  id: "expenses-that-watch",
  date: "2026-12-24",
  title: "Expenses that watch themselves",
  summary: "Expenses and receipts has a new page. See where the money goes and set a yearly limit for each kind of cost. A cost that looks logged twice asks about itself, and missing receipts are gone through one at a time. Two new tabs work out the part of your car, your home and your big purchases to claim on your income tax. Bills and repeating costs sit beside them, and costs can now keep the shop you bought from.",
  links: [{ label: "Open Expenses and receipts", tab: "stockroom/expenses" }],
} satisfies AppUpdate;
