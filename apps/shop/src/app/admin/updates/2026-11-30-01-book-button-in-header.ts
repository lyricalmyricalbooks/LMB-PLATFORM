import type { AppUpdate } from "../appUpdates";

export default {
  id: "book-button-in-header",
  date: "2026-11-30",
  title: "Your website's header now has a Book a time button",
  summary:
    "If you take bookings and your shop is Services, or Both with services first, your website's header now shows a Book a time button where a product shop shows its bag, instead of a small calendar icon. On a phone that also has a bag, it stays in the phone menu. Services websites no longer show an empty Shop link, and Book a time buttons are never reworded as Product a time.",
  links: [
    { label: "Bookings", tab: "bookings" },
    { label: "Online store", tab: "design" },
  ],
} satisfies AppUpdate;
