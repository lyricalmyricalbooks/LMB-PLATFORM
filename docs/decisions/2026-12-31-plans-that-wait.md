# Plans that wait, and shops that come back (Dec 31, 2026)

- A shop that has never been open (`neverOpen` on its billing row) isn't closed when Stripe ends its unpaid first bill after a day: it
  waits as paused, and a card starts its plan again. After the usual 60 days it closes.
- A new card on an `unpaid` plan pays the waiting bill once. A decline keeps the card and changes nothing else.
- A shop that paid as it sold, closed and starts again is on the monthly plan; its old terms are cleared.
- Nothing is deleted while the owner's reopening bill waits for a card (`incomplete`, which Stripe ends within a day).
