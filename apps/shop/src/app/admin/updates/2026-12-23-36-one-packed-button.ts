import type { AppUpdate } from "../appUpdates";

export default {
  id: "one-packed-button",
  date: "2026-12-23",
  title: "One button to mark an order packed",
  summary: "An order had two buttons that did the same thing: Confirm packed under the items and Mark as packed at the bottom. Now there is one, Mark as packed, and the bar it sits in stays in view while you scroll, on a phone too.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
