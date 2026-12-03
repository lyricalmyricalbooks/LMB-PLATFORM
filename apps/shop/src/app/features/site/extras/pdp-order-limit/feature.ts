// Limit per order (products round two, step 14): "Limit 2 per order" under the price of a product (or size) with a limit
// (Products › edit › Stock › Limit per order; shared/orderLimit.ts). On by default: the owner only gets it by setting a
// limit. Display only: the server refuses an order over the limit.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-order-limit",
  style: {
    group: "productPage", subsection: "Extras on the page", subsectionAfter: "pdpSaleCountdownWithin", after: "showPdpTaxNote",
    fields: [
      { key: "showPdpOrderLimit", label: "Limit per order note (“Limit 2 per order” under the price of a product with a limit; set it in Products › edit › Stock; words: Text & labels › Product page)", kind: "toggle", defaultValue: true },
    ],
  },
  copy: {
    group: "Product page", after: "pdpTaxNoteTaxOnly",
    fields: [
      { key: "pdpOrderLimit", label: "Limit per order", default: "Limit {count} per order", hint: "Under the price of a product, or a size, with a limit per order. Use {count}." },
      { key: "pdpOrderLimitReached", label: "Limit per order · already in the bag", default: "Limit {count} per order · the most is in your bag", hint: "Shown instead when the bag already holds the most allowed. Use {count}." },
    ],
  },
  regions: {
    group: "productContent", after: "productTaxNote", files: ["features/site/extras/pdp-order-limit/OrderLimitNote.tsx"],
    fields: [
      { id: "productOrderLimit", label: "Limit per order (under the price)" },
    ],
  },
} satisfies StorefrontFeature;
