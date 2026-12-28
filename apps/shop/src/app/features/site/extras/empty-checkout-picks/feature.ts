// Four products under the words of checkout with nothing in the bag (see EmptyCheckout.tsx). Display only.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "empty-checkout-picks",
  style: {
    group: "checkout", after: "showThanksOffer",
    fields: [{ key: "checkoutEmptyProducts", label: "Four products when the bag is empty (featured first, in stock only)", kind: "toggle", defaultValue: true }],
  },
  copy: {
    group: "Checkout", after: "coEmptyButton",
    fields: [{ key: "coEmptyPicksHeading", label: "Empty cart products heading", default: "A few to start with", hint: "Shown when Style › Checkout page › Four products when the bag is empty is on." }],
  },
  regions: {
    group: "checkoutLayout", after: "checkoutEmpty", files: ["features/site/extras/empty-checkout-picks/EmptyCheckout.tsx"],
    fields: [{ id: "checkoutEmptyPicks", label: "Empty cart products", copy: "Checkout" }],
  },
} satisfies StorefrontFeature;
