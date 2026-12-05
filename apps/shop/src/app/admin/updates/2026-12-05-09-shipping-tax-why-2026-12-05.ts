import type { AppUpdate } from "../appUpdates";

export default {
  id: "shipping-tax-why-2026-12-05",
  date: "2026-12-05",
  title: "Shipping is taxed the right way, and each order says why",
  summary: "Once you've answered the Sales tax questions, your checkout taxes the shipping charge where the law asks for it: in Canada like the items in the parcel, in the US only in the states that tax delivery. Each order now has a Why this tax? line showing each tax's rate, place and what it covered. You can also change any rate and say why; it then stays as you set it.",
  links: [{ label: "Open Sales tax", tab: "settings", settingsTab: "taxes" }, { label: "Orders", tab: "orders" }],
} satisfies AppUpdate;
