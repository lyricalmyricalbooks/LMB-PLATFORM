import type { AppUpdate } from "../appUpdates";

export default {
  id: "tax-follows-kind-2026-12-03",
  date: "2026-12-03",
  title: "A product's kind now suggests its tax group",
  summary: "When a product's type doesn't already put it in a tax group, its product kind can: food items go in Groceries, e-books and downloads in Digital items, baby and children's clothing in Children's clothing (also any clothing whose age group is a children's one). You can always pick another group, or the standard rate, under Tax group below a product's price. Settings › Taxes now shows what's in each group. Shops with no group rates are taxed exactly as before.",
  links: [{ label: "Taxes", tab: "settings", settingsTab: "taxes" }, { label: "Products", tab: "catalog" }],
} satisfies AppUpdate;
