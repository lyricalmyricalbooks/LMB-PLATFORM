// The list on the page of something that isn't on sale yet: when it's out, the time left, and Join the list, in place of the
// Coming soon button (Products › Launches; features/site/launchList.ts). Also what the Next launch part of a page shows.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-launch-list",
  style: {
    group: "productPage", subsection: "Extras on the page", subsectionAfter: "showPdpLaunchCountdown", after: "showPdpLaunchCountdown",
    fields: [
      { key: "showPdpLaunchList", label: "Join the list (the date, the time left and an email box on a Coming soon product; off = a button that opens the sign-up; words: Text & labels › Product page)", kind: "toggle", defaultValue: true },
      { key: "pdpListBg", label: "“You're on the list” box: background", kind: "color" },
      { key: "pdpListText", label: "“You're on the list” box: words", kind: "color" },
    ],
  },
  copy: {
    group: "Product page", after: "pdpLaunchCountdownMinutes",
    fields: [
      { key: "pdpListOut", label: "Join the list · when it's out", default: "Out {day} at {time}", hint: "Use {day} and {time} for the launch, in your shop's time." },
      { key: "pdpListDays", label: "Join the list · under the days left", default: "days" },
      { key: "pdpListHours", label: "Join the list · under the hours left", default: "hours" },
      { key: "pdpListMinutes", label: "Join the list · under the minutes left", default: "minutes" },
      { key: "pdpListSeconds", label: "Join the list · under the seconds left", default: "seconds", hint: "Shown on the last day." },
      { key: "pdpListEmail", label: "Join the list · email box", default: "Your email" },
      { key: "pdpListButton", label: "Join the list · button", default: "Join the list" },
      { key: "pdpListNote", label: "Join the list · small print", default: "We'll only write about this.", hint: "Under the email box." },
      { key: "pdpListOn", label: "On the list · heading", default: "You're on the list" },
      { key: "pdpListOnWhen", label: "On the list · when you'll write", multiline: true, default: "We'll write to {email} on {day} at {time}.", hint: "Use {email}, {day} and {time}." },
      { key: "pdpListOnSoon", label: "On the list · no date yet", multiline: true, default: "We'll write to {email} as soon as it's on sale.", hint: "Shown while the product has no launch time. Use {email}." },
      { key: "pdpListYou", label: "On the list · in place of an address", default: "you", hint: "Fills {email} for someone who came from the link in their email." },
      { key: "pdpListCalendar", label: "On the list · calendar link", default: "Add to calendar" },
      { key: "pdpListLeave", label: "On the list · leave link", default: "Leave the list" },
      { key: "pdpListLeft", label: "On the list · after leaving", default: "You're off the list." },
      { key: "pdpListLeaveError", label: "On the list · couldn't leave", default: "That didn't work. Try again in a moment." },
      { key: "pdpWaitOpens", label: "Early access is open · heading", default: "Opens to everyone {day} at {time}", hint: "Shown to everyone who wasn't let in early. Use {day} and {time}." },
      { key: "pdpWaitKept", label: "Early access is open · pieces kept", multiline: true, default: "Some of our customers are buying early. We've kept {count} for {day}.", hint: "Use {count} for the pieces kept for launch day, and {day}." },
      { key: "pdpWaitLine", label: "Early access is open · nothing kept", multiline: true, default: "Some of our customers are buying early." },
      { key: "pdpWaitAsk", label: "Early access is open · question", default: "Had an email from us?" },
      { key: "pdpWaitOpen", label: "Early access is open · sign-in link", default: "Open early access" },
      { key: "pdpWaitNotYou", label: "Early access is open · not on the early list", multiline: true, default: "This address isn't one we let in early. Join the list and we'll write when it opens.", hint: "Shown after signing in with another address." },
    ],
  },
  regions: {
    group: "productContent", after: "productOrderLimit", files: ["features/site/extras/pdp-launch-list/LaunchList.tsx"],
    fields: [{ id: "productLaunchList", label: "Join the list (a Coming soon product)" }],
  },
} satisfies StorefrontFeature;
