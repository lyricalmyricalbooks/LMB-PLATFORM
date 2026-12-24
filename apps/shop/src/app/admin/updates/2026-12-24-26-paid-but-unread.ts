import type { AppUpdate } from "../appUpdates";

export default {
  id: "paid-but-unread",
  date: "2026-12-24",
  title: "Nobody loses what they paid for when the card company is slow",
  summary: "If the card company couldn't be reached just after a customer paid for a booking, ticket, rental, donation, visit pack or membership, the shop could treat it as unpaid and let it go. It now keeps it and looks again for up to a day. The same goes for a monthly gift's last payment, a member's new card, and an invoice pay link, which never asks someone to pay twice while we can't see whether they already did. The checkout also now decides by itself that a new order starts unpaid, whatever a tampered page says. Your rentals list also shows every coming rental, however many unfinished ones there are, and an email that fails because of a fault on our side is tried again. Erasing a customer's details now covers their monthly gifts, loyalty points and booking notes too, and waits until a running monthly gift has ended.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
