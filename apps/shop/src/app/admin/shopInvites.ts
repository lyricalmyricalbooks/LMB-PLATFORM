// The words on Settings › Refer a shop (ReferShop.tsx): this shop invites another onto Colophon, and both get a free
// month. The platform works everything out (services/billing/shopReferrals.js) and answers the `referrals` call; here it
// only becomes plain words. Not to be confused with Tell a friend, where the shop's own customers invite each other.
import type { UpcomingBill } from "./platformBilling";
import { planDate } from "./platformPlan";

export type InvitedShop = { name: string; invitedAt: string; step: number; state: string; until?: string | null };
export type ReferralAnswer = {
  link: string;
  /** What each side gets: this many months' fee, or a set amount in the shop's own money. */
  offer: { months: number; amount: string };
  bill: (Omit<UpcomingBill, "lines"> & { lines: Array<{ words: string; amount: string; kind?: string }> }) | null;
  /** Free months earned that the next bill has no room for. */
  left: string;
  shops: InvitedShop[];
};

const prize = ({ months, amount }: ReferralAnswer["offer"]) => (amount ? `${amount} off` : months > 1 ? `${months} free months` : "a free month");

/** "When they start paying, you each get a month's fee free." */
export function offerLine(offer: ReferralAnswer["offer"]): string {
  if (offer.amount) return `When they start paying, you each get ${offer.amount} off your bills.`;
  return `When they start paying, you each get ${offer.months > 1 ? `${offer.months} months' fees` : "a month's fee"} free.`;
}

/** What Email it and Message it say. The owner can change it before it goes. */
export function inviteWords({ link, offer }: Pick<ReferralAnswer, "link" | "offer">): { subject: string; body: string } {
  return {
    subject: "A shop of your own",
    body: `Hi,\n\nI run my shop on Colophon and thought of you. If you start yours from this link, we each get ${prize(offer)} once your free trial is over:\n\n${link}`,
  };
}
export const emailLink = (invite: Pick<ReferralAnswer, "link" | "offer">): string => {
  const { subject, body } = inviteWords(invite);
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

/** The link without https://, as it reads on the page. */
export const shortLink = (link: string): string => link.replace(/^https?:\/\//, "");

/** "December 2", with the year once it isn't this one. */
export function inviteDay(iso: string | null | undefined, now = Date.now()): string {
  const day = planDate(iso ?? null);
  return day.replace(`, ${new Date(now).getFullYear()}`, "");
}

/** A bill line in the page's own words. */
export function billWords(line: { words: string; kind?: string }): string {
  if (line.kind === "fee") return "Monthly fee";
  // The bill itself carries both languages ("Free month, Juniper Tea / Mois gratuit, Juniper Tea").
  if (line.kind === "free-month") return line.words.split(" / ")[0];
  return line.words;
}

/** Where an invited shop is, in one line. */
export function shopLine({ state, until }: Pick<InvitedShop, "state" | "until">, offer: ReferralAnswer["offer"], now = Date.now()): string {
  switch (state) {
    case "opened": return "Started signing up";
    case "trial": return until ? `On their free trial until ${inviteDay(until, now)}` : "On their free trial";
    case "first-month": return "Trial over. Yours comes with their first paid bill.";
    case "waiting": return "Trial over, not paying yet";
    case "paid": return `Paid their first bill. You both got ${prize(offer)}.`;
    case "most": return "Paid their first bill. You've had this year's most free months.";
    case "left": return "Didn't stay";
    default: return "Paid their first bill";
  }
}
