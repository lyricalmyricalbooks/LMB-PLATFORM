// "You're in early, Maya": the box above Add to bag for a shopper the shop let in before everyone else (Products ›
// Launches › Early access; features/site/earlyAccess.ts). On by default: a shop only gets it by switching early access on.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-early-access",
  style: {
    group: "productPage", subsection: "Extras on the page", subsectionAfter: "showPdpLaunchCountdown", after: "showPdpLaunchCountdown",
    fields: [
      { key: "showPdpEarlyAccess", label: "Early access box (“You're in early” above Add to bag, for the people you let in before a launch; choose them in Products › Launches; words: Text & labels › Product page)", kind: "toggle", defaultValue: true },
      { key: "pdpEarlyBg", label: "Early access box: background", kind: "color" },
      { key: "pdpEarlyText", label: "Early access box: words", kind: "color" },
    ],
  },
  copy: {
    group: "Product page", after: "pdpLaunchCountdownMinutes",
    fields: [
      { key: "pdpEarlyHeadingNamed", label: "Early access · heading", default: "You're in early, {name}", hint: "Shown to someone you let in before a launch. Use {name}." },
      { key: "pdpEarlyHeading", label: "Early access · heading without a name", default: "You're in early", hint: "Used when the shop doesn't know their name." },
      { key: "pdpEarlyUntil", label: "Early access · until when", multiline: true, default: "It's yours to buy until {day} at {time}. Then it opens to everyone.", hint: "Use {day} and {time} for the launch, in your shop's time." },
      { key: "pdpEarlyGone", label: "Early access · all sold", multiline: true, default: "The early ones are gone. The rest go on sale {day} at {time}.", hint: "Shown when only the pieces kept for launch day are left. Use {day} and {time}." },
      { key: "pdpEarlyDone", label: "Early access · bought the most allowed", multiline: true, default: "You already have yours. It opens to everyone {day} at {time}.", hint: "Shown to someone who bought as many as one person may. Use {day} and {time}." },
      { key: "pdpEarlyLimit", label: "Early access · limit under the button", default: "Up to {count} each.", hint: "Use {count}." },
      { key: "pdpEarlyLimitOne", label: "Early access · limit of one", default: "One each." },
    ],
  },
  regions: {
    group: "productContent", after: "productOrderLimit", files: ["features/site/extras/pdp-early-access/EarlyAccessBox.tsx"],
    fields: [{ id: "productEarlyAccess", label: "Early access (above Add to bag)" }],
  },
} satisfies StorefrontFeature;
