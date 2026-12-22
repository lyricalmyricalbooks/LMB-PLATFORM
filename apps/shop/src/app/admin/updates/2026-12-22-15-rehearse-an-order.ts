import type { AppUpdate } from "../appUpdates";

export default {
  id: "rehearse-an-order",
  date: "2026-12-22",
  title: "Rehearse a whole order before you open",
  summary: "A practice order can now be packed, printed and marked shipped like a real one, with no postage bought. When you are ready to open, Orders › Show test orders › Delete test orders clears them all and puts the practice copies back in stock. A renamed shop also sends every email under its new name.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
