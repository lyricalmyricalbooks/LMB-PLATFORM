# A card page that can't be read is not an unpaid one (24 December 2026)

- Bookings, packs, tickets, rentals (and their pay links), gifts, monthly gifts and memberships are settled by reading
  their hosted card page. The sweeps took a failed read (provider or payment service down, key changed) for "not paid" and
  freed the place, cancelled the record or, for packs, deleted it. Nothing read it again, so a payment was lost.
- `functions/cardPages.js` `watchReads(checkout)` remembers failed reads (a 404 or `resource_missing` is a real answer).
  Before letting a record go, a sweep calls `fresh()`, reads once more, and skips it while `unread()` and it is younger
  than a day (`worthWaiting`). Any new sweep that frees something after reading a card page must do the same.
- `payments/stripe.js` `standaloneCheckout` reads, closes and takes the saved card of a page in the mode its id names
  (`cs_test_`/`cs_live_`), so turning test mode on or off mid-payment loses nothing. Monthly gifts use the pledge's `mode`.
- A month of a monthly gift written but not confirmed (the server stopped in between) is confirmed on the next look.
- The rentals list asks by date and by "out", not for the first 500 records.
- Emails: `services/email/http.js` answers 400 only for a bad message (`BadEmailError`); any other fault is 503 and tried
  again. A payment link's reminder that is refused for good is stamped, so it isn't tried every 15 minutes.
