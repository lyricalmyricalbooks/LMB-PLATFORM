import type { AppUpdate } from "../appUpdates";

export default {
  id: "honest-service-prices",
  date: "2026-11-30",
  title: "Show a service's price as From or Price varies",
  summary:
    "When you edit a service under Bookings › Services, How the price shows lets clients see the exact price, From the price, or Price varies when you set it at the visit (with a deposit or paying at the visit, so the card is never charged more than the page showed). A new switch, It can take longer, shows the length with a plus, like 1 hr 30 min+. Hours on the booking page now read 1 hr 30 min.",
  links: [{ label: "Bookings", tab: "bookings" }],
} satisfies AppUpdate;
