import type { AppUpdate } from "../appUpdates";

export default {
  id: "tabs-and-lists-polish-2026-12-03",
  date: "2026-12-03",
  title: "Tabs that read clearly, lists that line up",
  summary: "Every row of pill tabs (Payments, Apps, the invoice and quote filters and the rest) now shows each tab in dark, even lettering instead of greying out the ones you're not on, and the tabs above a page such as Marketing's are a touch larger. Sales channels' heading fits on one line, so Marketing's tabs no longer jump when you switch to it. A gift card's Disabled tag has room beside its amount, invoice numbers are the same size as quote numbers, and the Tax centre's tax-by-channel bars all start and end in the same place. Settings › Google no longer shows a card that only pointed back to the page you were on.",
  links: [{ label: "Open Payments settings", tab: "settings", settingsTab: "payments" }, { label: "Open Gift cards", tab: "giftCards" }],
} satisfies AppUpdate;
