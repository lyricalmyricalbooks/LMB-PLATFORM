import type { AppUpdate } from "../appUpdates";

export default {
  id: "no-made-up-promises-2026-12-01",
  date: "2026-12-01",
  title: "Starter banners no longer promise delivery terms you didn't set",
  summary: "A starter's moving or still banner used to carry its sample brand's promises, like free shipping over a set amount or order by 8 pm for the next morning. When you pick a starter now, a free-shipping line takes its amount from your own shipping settings and disappears if you have no free-shipping rule, and lines about delivery times, days or areas are left out. A starter's banner shows only in Studio's preview until you edit it, so shoppers never see the sample brand's lines. You can write {freeShippingOver} in any banner line to show your own amount.",
  links: [{ label: "Online store", tab: "design" }, { label: "Shipping", tab: "settings", settingsTab: "shipping" }],
} satisfies AppUpdate;
