# A part's Solid button, and phone sizes on request (28 December 2026)

- Look › Buttons › Outline (or Soft) used to empty a part's button even when that part's own Style was Solid, unless it had a colour of its
  own. `btnS` now marks such a button with `--own-solid`, and `buttonStyleEverywhere.ts` leaves marked buttons alone (and gives them the
  website's shadow, since they are filled).
- The Words and Button panels: On phones is **The same** or **Another size**; the six sizes show only for the second.
