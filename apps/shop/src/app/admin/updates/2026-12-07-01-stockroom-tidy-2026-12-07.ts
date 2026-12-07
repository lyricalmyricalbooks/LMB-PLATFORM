import type { AppUpdate } from "../appUpdates";

export default {
  id: "stockroom-tidy-2026-12-07",
  date: "2026-12-07",
  title: "Calmer Stockroom pages: notes above the list, one main button",
  summary: "On Parcels and QR codes the short notice (a parcel that cost more to post than the customer paid, books with no card payment link) now sits on the quiet notes line above the list instead of floating under it. QR codes keeps New code as its one main button, with Tally sheet and Hang tags under More. Parcels says what it really shows: parcels waiting to go out, and labels to buy. Sales history's Best channel tile shows how many copies it sold. Stock and sales' website line reads \"Website orders up to date · checked just now · stock sent to the website just now\". Stockists' shop names are the same size as the rest of the table, and the Action heading over row buttons is gone on Stockists, Invoices, Quotes, Repeating and Bills.",
  links: [{ label: "Open Stock and sales", tab: "inventory" }],
} satisfies AppUpdate;
