import type { AppUpdate } from "../appUpdates";

export default {
  id: "sales-tax-setup-2026-12-05",
  date: "2026-12-05",
  title: "Sales tax is set up in one place",
  summary: "Settings › Sales tax now asks a few questions (are you registered, how often you file, which provinces or states) and fills in every rate for you, including the lower rates for printed books, children's clothing and groceries. Your answers turn tax collection on or off, and any rate you set yourself stays as it is. The Get started step asks the same questions.",
  links: [{ label: "Open Sales tax", tab: "settings", settingsTab: "taxes" }],
} satisfies AppUpdate;
