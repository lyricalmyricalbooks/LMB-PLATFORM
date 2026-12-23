# One main button per step on an order (23 December 2026)

- The next-step bar (`orderNextStep.ts`, `StatusBar`) owns "Mark as packed". The packing step shows its own button only when that
  bar has nothing to do for packing: pickup, local delivery and test orders (`barAct` on `FulfillmentWorkbench`).
- The bar sits in `.fw-nextbar` (`display: contents`). Before, a plain wrapper around it stopped it from sticking, so on a phone it
  was out of sight under the payment and credit cards.
- With the bar up, a step's own button no longer sticks on a phone, so two bars never stack.
- The address step works the same way: "Confirm address" and "Correct address" are in the bar only. "Edit address" stays in the step.
