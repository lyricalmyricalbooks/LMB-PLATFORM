import type { AppUpdate } from "../appUpdates";

export default {
  id: "tax-centre-dates-and-income-tax",
  date: "2026-12-24",
  title: "Your tax dates, and your year ready for income tax",
  summary: "The Tax centre has a new page. Your next tax dates sit on one line at the top, and an email reminds you a week before each one and the day before. Sales tax leads with the return that comes next, what to check, and every sale and cost behind it. The new Income tax side lays your year out like the tax form, with a stock count and a list of what to sort out first. Refunds now take their tax off your sales tax return.",
  links: [{ label: "Open the Tax centre", tab: "stockroom/taxcenter" }, { label: "Choose your emails", tab: "settings", settingsTab: "notifications" }],
} satisfies AppUpdate;
