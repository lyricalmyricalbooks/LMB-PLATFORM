# One packed button on an order (23 December 2026)

- The next-step bar (`orderNextStep.ts`, `StatusBar`) owns "Mark as packed". The packing step shows its own button only when that
  bar has nothing to do for packing: pickup, local delivery and test orders (`packInBar` on `FulfillmentWorkbench`).
- The bar sits in `.fw-nextbar` (`display: contents`). Before, a plain wrapper around it stopped it from sticking, so on a phone it
  was out of sight under the payment and credit cards.
- With the bar up, a step's own button no longer sticks on a phone, so two bars never stack.
- Checking the address still has a button in its step as well as in the bar.
