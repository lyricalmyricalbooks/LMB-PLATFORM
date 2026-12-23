import type { AppUpdate } from "../appUpdates";

export default {
  id: "one-confirm-address-button",
  date: "2026-12-23",
  title: "One button to confirm an order's address",
  summary: "A new order showed Confirm address twice, under the address and in the bar at the bottom. Now it's only in the bar, which stays in view while you scroll. Edit address is still next to the address.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
