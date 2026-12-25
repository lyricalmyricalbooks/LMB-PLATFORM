import type { AppUpdate } from "../appUpdates";

export default {
  id: "fixes-from-trying-every-page",
  date: "2026-12-25",
  title: "Fixes from trying every page on a full practice shop",
  summary: "Removing one photo from an imported product no longer removes them all. Refunded website orders say Refunded in Sales history instead of Gift. A delivery time typed as “3–5 days” no longer reads “days” twice at checkout. Order times follow your shop's own time zone, and the stockroom no longer says Up to date when website orders couldn't be read.",
  links: [{ label: "Open Sales history", tab: "stockroom/history" }],
} satisfies AppUpdate;
