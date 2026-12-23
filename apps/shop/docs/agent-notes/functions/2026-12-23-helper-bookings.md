# The helper answers about bookings

Julian, 23 December 2026: "Yes, answers only".

- `functions/shopBookings.js` works out the facts (what is booked, free times, how full each day is, the last eight weeks)
  and `shopAsk.js` sends them with `BOOKING_RULES`, only for a shop that takes bookings. Other shops' requests are unchanged.
- Free times come from the same `freeTimes` the booking page uses, with the owner's own view (no notice asked).
- **Never add who booked.** Names, contact details, notes and answers are typed by clients, so they stay out; the helper
  says the names are in the Calendar. It has no action that books, moves, cancels or blocks a time.
- The repeat test has a made-up salon (`STUDIO` in `scripts/askTasks.mjs`) with 13 requests.

Real model, 23 December: 413 of 415. "Which open day is quietest this week?" was wrong 2 times in 5 because the AI compared the
days itself, so `quietestFirst` now hands it the open days in order. Tried on Test Studio: the answers matched the Calendar.

Test Studio then got 12 sample bookings, 23 to 30 December: every client is "<name> Sample", with no email or phone (booked
through the waitlist, the only way in without an email), so no confirmation, reminder or text can go out. To clear them,
cancel the bookings named "Sample" in its Calendar. A real week showed what an empty one hid: the AI gave a team member as the client
(the field is now `teamMember`), added the week's money up wrong (`week` adds it up), and called a day that was over the quietest.
The same bookings showed `waitlistBook` ignoring a person's own length and price; it now uses `forPerson`, as `create` does.
