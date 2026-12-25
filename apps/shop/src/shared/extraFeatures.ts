// Extra features (Settings › General › Extra features): things a shop may want and most don't need, each off until the
// owner switches it on (Julian, 24 December 2026: "optional for shops, they can use it if they want"). The switch is
// settings/website `extras.<id>`; while it is off its page stays out of the menu, shoppers never meet it, and what was
// made with it is kept. The server checks the same switch, so hiding a page is never the only thing that stops it.

import { featureOn } from "./featureSwitches";

export type ExtraId = "repeats" | "trade" | "points" | "ads" | "countries" | "languages" | "reports";

export interface ExtraFeature {
  id: ExtraId;
  label: string;
  /** One line on the switch. */
  line: string;
  /** What stays when it is switched off, for the message after the switch. */
  kept: string;
  /** Where it shows once on, when that isn't a page of its own in the menu. */
  place?: string;
}

export const EXTRA_FEATURES: ExtraFeature[] = [
  { id: "repeats", label: "Repeat deliveries", line: "Customers get the same thing again every week or month.", kept: "Repeats customers already have keep going." },
  { id: "trade", label: "Trade accounts", line: "Other shops buy from you at trade prices.", kept: "Your trade shops are kept, and pay your normal prices for now." },
  // Its switch is also the one that earns (functions/pointsDesk.js): the shop's points rules came before this list did.
  { id: "points", label: "Points", line: "Customers earn points when they buy, then money off.", kept: "The points people have are kept for when it's on again." },
  { id: "ads", label: "Ads", line: "Advertise your products on the places you connect.", kept: "Ads already running keep going until you end them." },
  { id: "countries", label: "Prices by country", line: "Set what people pay in US dollars, euros or pounds.", kept: "The prices you set are kept. Everyone pays your home prices for now." },
  { id: "languages", label: "More languages", line: "Shoppers read your shop in Spanish, French or German.", kept: "The words you wrote are kept. Your shop shows in one language for now." },
  { id: "reports", label: "Reports and notes", line: "Build your own sales reports, and note what happened on a day.", kept: "Your reports and notes are kept.", place: "It's in Analytics now." },
];

/** What the owner chose: on, off, or null when they never touched the switch. Off whenever the control room has it off. */
export function extraChoice(settings: any, id: ExtraId): boolean | null {
  if (!featureOn(settings, id)) return false; // the control room has it off
  const value = settings?.extras?.[id];
  return typeof value === "boolean" ? value : null;
}

/** Whether a feature is on for this shop. */
export const extraOn = (settings: any, id: ExtraId): boolean => extraChoice(settings, id) === true;
