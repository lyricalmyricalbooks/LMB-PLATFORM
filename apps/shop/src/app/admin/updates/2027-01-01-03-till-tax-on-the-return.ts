import type { AppUpdate } from "../appUpdates";

export default {
  id: "till-tax-on-the-return",
  date: "2027-01-01",
  title: "Sales tax returns count your till and fair sales",
  summary: "If you collect sales tax, your return now includes the tax on what you sell at the till and at fairs, each item at its own rate. You can change the rate on the return. Returns you already sent stay as they are, and one that went in without this tax says about how much it left out.",
  links: [{ label: "Open Tax centre", tab: "stockroom/taxcenter" }],
} satisfies AppUpdate;
