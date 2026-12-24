import type { AppUpdate } from "../appUpdates";

export default {
  id: "shopper-filters",
  date: "2026-12-24",
  title: "Shoppers can filter your shop by size, colour, price and more",
  summary: "Your shop page now has folding filters with a count beside each choice, colour dots and a price slider. They fill themselves from your products, and a size that is sold out no longer counts. Under Products, Filters you can rename one, move it, switch it off, or decide which colour a shade belongs to. In the designer you choose whether they open beside the products or slide over the page.",
  links: [{ label: "Open Filters", tab: "filters" }],
} satisfies AppUpdate;
