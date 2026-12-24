import type { AppUpdate } from "../appUpdates";

export default {
  id: "newsletter-to-a-group",
  date: "2026-12-24",
  title: "Send a newsletter to one group of customers",
  summary: "Under Send to, you can now pick a group you saved on the Customers page, like your best customers or people who haven't ordered for a while. You see how many people it reaches before you send. Only people who said yes to email get it, and the page tells you how many in the group are left out. If it's set for later, the group is worked out again when it goes.",
  links: [{ label: "Open Newsletter", tab: "newsletter" }, { label: "Open Customers", tab: "customers" }],
} satisfies AppUpdate;
