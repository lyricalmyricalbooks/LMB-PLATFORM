import type { AppUpdate } from "../appUpdates";

export default {
  id: "calmer-orders-2026-12-04",
  date: "2026-12-04",
  title: "Calmer Orders and order pages",
  summary: "The tiles at the top of Orders (To ship, Unpaid, On the way, Shipped and All) are now the filters, so you tap one to see those orders. Search and one Filter menu (refunded orders, pre-orders waiting, test orders) sit on one line below them. Export, the pick list and bringing past orders over moved into a More menu beside Create order. The pick-out buttons on a laptop now really narrow the list, which they didn't always do before. On a phone the same tiles sit in one short row you can swipe, so your orders start on the first screen. On an order, the customer now comes first beside it, with Email customer and one Copy menu for their email, address and tracking link, and Print packing slip sits in the order's menu instead of appearing twice.",
  links: [{ label: "Orders", tab: "orders" }],
} satisfies AppUpdate;
