// "Just this once" or "Keep it coming" on a product page (repeat deliveries), and the words for how often, which the
// bag, checkout and the account use too (repeatSay.ts). Shown for products that offer it (Products › edit › Pricing).
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-repeat",
  copy: {
    group: "Product page", after: "pdpGiftDelivery",
    fields: [
      { key: "pdpRepeatLegend", label: "Repeat deliveries · read aloud", default: "How often" },
      { key: "pdpRepeatOnce", label: "Repeat deliveries · buy it once", default: "Just this once" },
      { key: "pdpRepeatKeep", label: "Repeat deliveries · keep it coming", default: "Keep it coming" },
      { key: "pdpRepeatNote", label: "Repeat deliveries · what happens next", default: "Next one {date}. Skip or stop any time.", hint: "Use {date} for the day the second one goes." },
      { key: "pdpRepeatStart", label: "Repeat deliveries · button", default: "Start for {price}", hint: "Use {price}." },
      { key: "repeatEveryWeek", label: "How often · each week", default: "Every week" },
      { key: "repeatEveryWeeks", label: "How often · every few weeks", default: "Every {n} weeks", hint: "Use {n}." },
      { key: "repeatEveryMonth", label: "How often · each month", default: "Every month" },
      { key: "repeatEveryMonths", label: "How often · every few months", default: "Every {n} months", hint: "Use {n}." },
      { key: "repeatWeek", label: "How often, short · a week", default: "Week" },
      { key: "repeatWeeks", label: "How often, short · weeks", default: "{n} weeks", hint: "Use {n}." },
      { key: "repeatMonth", label: "How often, short · a month", default: "Month" },
      { key: "repeatMonths", label: "How often, short · months", default: "{n} months", hint: "Use {n}." },
    ],
  },
  regions: {
    group: "productContent", after: "productGiftCardForm", files: ["features/site/extras/pdp-repeat/RepeatChoice.tsx"],
    fields: [{ id: "productRepeat", label: "Repeat deliveries (once or keep it coming)" }],
  },
} satisfies StorefrontFeature;
