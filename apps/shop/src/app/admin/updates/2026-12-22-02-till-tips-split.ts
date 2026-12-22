import type { AppUpdate } from "../appUpdates";

export default {
  id: "till-tips-split",
  date: "2026-12-22",
  title: "Tips, split payments and a cash count at the till",
  summary: "Add a tip when you charge, take one sale part cash and part card, and set a cash float so End of day tells you if the drawer is over or short. Tips and the float are kept on the till's own device.",
  links: [{ label: "Open the till", tab: "stockroom/pos" }],
} satisfies AppUpdate;
