import type { AppUpdate } from "../appUpdates";

export default {
  id: "money-that-says-what-next",
  date: "2026-12-25",
  title: "Your sales, invoices and stockists say what to do next",
  summary: "Press any sale to see who bought it and what else they bought, or a best seller to see where it goes. Invoices show how fast that customer usually pays, can be emailed from your shop's address, and several late ones can be reminded at once. A quote with no answer offers a follow-up. Repeating invoices open to everything they billed, and can skip one. A stockist's page starts with the next thing to do, and you can write to them from there.",
  links: [{ label: "Open Invoices", tab: "stockroom/invoices" }, { label: "Open Stockists", tab: "stockroom/consignment" }],
} satisfies AppUpdate;
