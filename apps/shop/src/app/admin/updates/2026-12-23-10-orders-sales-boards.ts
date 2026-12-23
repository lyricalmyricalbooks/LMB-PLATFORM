import type { AppUpdate } from "../appUpdates";

export default {
  id: "orders-sales-boards",
  date: "2026-12-23",
  title: "Orders and All sales show your products",
  summary: "Orders now opens with the next order to pack, photos and all, beside your orders this week and the parcels on their way. Every order shows its product photos and how far along it is. All sales opens with a chart of your takings, where they came from and your best sellers. The counts sit on the filters at the top of each list.",
  links: [{ label: "Open Orders", tab: "orders" }, { label: "Open All sales", tab: "sales" }],
} satisfies AppUpdate;
