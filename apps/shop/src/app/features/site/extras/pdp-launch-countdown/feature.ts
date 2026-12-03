// Launch day (products round two, step 13): "Out in 2d 5h 12m" in place of the Coming soon stock line while a product
// has a launch time (Books › edit › Coming soon › Launch time; shared/launchDay.ts). On by default: the owner only
// gets it by setting a launch time. Display only.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-launch-countdown",
  style: {
    group: "productPage", subsection: "Extras on the page", subsectionAfter: "pdpDescriptionFoldLines", after: "pdpReleaseCountdownWithin",
    fields: [
      { key: "showPdpLaunchCountdown", label: "Launch countdown (“Out in 2d 5h 12m” in place of “Coming soon” on a product with a launch time; set it in Books › edit › Coming soon; words: Text & labels › Product page)", kind: "toggle", defaultValue: true },
    ],
  },
  copy: {
    group: "Product page", after: "pdpReleaseCountdownMinutes",
    fields: [
      { key: "pdpLaunchCountdownDays", label: "Launch countdown · days left", default: "Out in {days}d {hours}h {minutes}m", hint: "Replaces the Coming soon stock line on a product with a launch time, when Style › Book page › Launch countdown is on. Use {days}, {hours} and {minutes}." },
      { key: "pdpLaunchCountdownHours", label: "Launch countdown · hours left", default: "Out in {hours}h {minutes}m", hint: "Shown on the last day. Use {hours} and {minutes}." },
      { key: "pdpLaunchCountdownMinutes", label: "Launch countdown · minutes left", default: "Out in {minutes}m {seconds}s", hint: "Shown in the last hour. Use {minutes} and {seconds}." },
    ],
  },
  regions: { group: "productContent", files: ["features/site/extras/pdp-launch-countdown/LaunchCountdownText.tsx"], fields: [] },
} satisfies StorefrontFeature;
