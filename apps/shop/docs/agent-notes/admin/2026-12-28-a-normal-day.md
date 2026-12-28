# A normal day in the shop admin (28 December 2026)

Walked as an owner: add a product, send an order, answer a customer, check the money.

- **Focus, then scroll a frame later.** The bar at the bottom (`FormKit` `StatusBar`) nudges any focused box into view one
  frame after it is focused, and that stops a smooth scroll already under way. A jump to a step focuses first and scrolls
  in the next `requestAnimationFrame` (`OrderDetail` `goToStep`, `BookEditor` go to).
- **A pale hover needs its text colour.** The shared hover of a secondary button is dark with pale text. A rule that makes
  a secondary button's hover pale must also set `color: var(--rp-text)`, and a rule that gives it a pale resting
  background with a stronger selector needs its own hover rule, or the words vanish.
- **A new product keeps its starting page** after the first autosave (`stillNew` in `BookEditor`), until it is published
  or opened again.
- `pickZero` (`riso/AmountInput.tsx`): a click in a number box holding only 0 selects it.
- Expenses says "day-to-day costs": its total leaves out big purchases and shares, so it is not the overview's "Running costs".
