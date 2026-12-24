import type { AppUpdate } from "../appUpdates";

export default {
  id: "customer-accounts-settings",
  date: "2026-12-24",
  title: "You choose what customer accounts can do",
  summary: "Settings has a new page, Customer accounts. Open or close accounts, and choose what customers can do on an order: change the address, add something, or ask to cancel. Choose what their account shows too, such as saved products, gift cards and points, and reviews. It also shows how many of your customers have an account, and Customers can now be filtered to just them.",
  links: [{ label: "Open Customer accounts", tab: "settings", settingsTab: "accounts" }],
} satisfies AppUpdate;
