import type { AppUpdate } from "../appUpdates";

export default {
  id: "invoice-pay-links",
  date: "2026-12-29",
  title: "A new invoice screen, with a card pay link on every invoice",
  summary: "Fill in an invoice and see what your customer will get beside it. Once Stripe is connected, each new invoice gets its own card pay link for its exact total: a Pay button in the email, a scan code on the paper, and a clearer payment page. When it’s paid, the invoice marks itself paid the next time you open Invoices. Switch the link off on any one invoice, or for all of them under More, Invoice details. Quotes and repeating invoices have the same new screen. A repeating invoice you already had stays without a link until you open it and switch it on.",
  links: [{ label: "Open Invoices", tab: "stockroom/invoices" }],
} satisfies AppUpdate;
