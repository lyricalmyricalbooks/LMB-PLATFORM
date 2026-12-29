import type { AppUpdate } from "../appUpdates";

export default {
  id: "orders-sent-faster",
  date: "2026-12-28",
  title: "Send one order after another",
  summary: "Once an order is packed, its address and products shrink to one line each, so the parcel boxes are in view straight away. Press Show to see what was packed. When you mark a parcel as shipped, the bar at the bottom names the next order waiting and opens it in one press. Shops in Canada now measure parcels in centimetres, and the parcel sizes you saved are converted for you. Shops in the United States keep inches.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
