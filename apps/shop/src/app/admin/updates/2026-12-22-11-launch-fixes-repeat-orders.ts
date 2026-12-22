import type { AppUpdate } from "../appUpdates";

export default {
  id: "launch-fixes-repeat-orders",
  date: "2026-12-22",
  title: "Shoppers can buy the same thing twice, and test sales stay out of your figures",
  summary: "A shopper who came back to buy exactly what they bought before, with the same details, was told the order had already been paid. They now get a new order. In test mode, Orders and Home now say your test orders are hidden instead of saying you have none, with a button to show them on the Orders page. Analytics no longer counts test purchases as customers or profit. Team invitations now use your shop's current name. Checked on the practice shop on a computer; the repeat purchase is covered by automated tests.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
