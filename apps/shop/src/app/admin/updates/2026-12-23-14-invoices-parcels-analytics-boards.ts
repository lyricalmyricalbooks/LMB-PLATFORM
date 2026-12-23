import type { AppUpdate } from "../appUpdates";

export default {
  id: "invoices-parcels-analytics-boards",
  date: "2026-12-23",
  title: "Invoices, Parcels and Analytics are easier to read",
  summary: "Invoices opens with who is late and by how many days. Parcels puts the order that has waited longest on top with its label button, and lists where postage cost you more than customers paid. Analytics shows visitors and orders as bars you can point at, photos of what people look at, and where they stop on the way to paying.",
  links: [{ label: "Open Invoices", tab: "stockroom/invoices" }, { label: "Open Analytics", tab: "analytics" }],
} satisfies AppUpdate;
