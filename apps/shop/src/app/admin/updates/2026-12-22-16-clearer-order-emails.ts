import type { AppUpdate } from "../appUpdates";

export default {
  id: "clearer-order-emails",
  date: "2026-12-22",
  title: "Refund and return emails say which order",
  summary: "The refund email to a buyer now names the order number. The email telling you about a return or cancellation request has a link that opens the order.",
  links: [{ label: "Open Notifications", tab: "settings" }],
} satisfies AppUpdate;
