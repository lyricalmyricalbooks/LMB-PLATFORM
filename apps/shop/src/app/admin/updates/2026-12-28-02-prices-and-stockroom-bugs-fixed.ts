import type { AppUpdate } from "../appUpdates";

export default {
  id: "prices-and-stockroom-bugs-fixed",
  date: "2026-12-28",
  title: "Prices with a comma, and safer stock counts",
  summary: "Type 12,50 or 12.50 in any price box and it means the same amount. When two devices change what a store owes you at the same time, both the sale and the payment now count. Sales rung up by a fair helper are no longer lost if the page closes halfway. A price of 0 or a store share of 0% is kept as you typed it. Sales to a store on consignment are now recorded from Consignment only, so they always come off the right count. Spreadsheets you download keep their accents. Checked with automatic tests.",
  links: [{ label: "Products", tab: "catalog" }],
} satisfies AppUpdate;
