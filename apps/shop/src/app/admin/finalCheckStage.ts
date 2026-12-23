// Opening the shop (plan 17.13, now the "Open your shop?" window, overview/OpenShopDialog.tsx): what is recorded once it is
// open, and the plain words for anything that still stops a sale (openBlockers in firstWeek.ts, launchReadiness.ts).

/** Recorded once the shop is open (firstWeek/start › finalCheck): the setup emails stop. Older runs also wrote `opened: false`. */
export interface FinalCheckMarker {
  at: string;
  opened: boolean;
}

/**
 * The window names each thing left in plain words (calmer opener, 8 December 2026): what to do, and one short
 * line on why, never the readiness check's own wording ("No payment method is enabled"). A check with no plain words
 * here keeps its own. `go` is the button: what happens next, never "Go to step 5". `w` turns book words into the shop's own nouns.
 */
export function openerTodoWords(item: { id: string; label: string; detail?: string }, services = false, w: (s: string) => string = (s) => s): { title: string; why: string; go?: string } {
  const plain: Record<string, { title: string; why: string; go?: string }> = {
    payments: { title: "Turn on card payments", why: services ? "So clients can pay when they book" : "So shoppers can pay at checkout", go: "Set up payments" },
    "card-account": { title: "Finish connecting card payments", why: "So the money reaches your own bank", go: "Finish connecting" },
    shipping: { title: "Set your delivery prices", why: "Shoppers see them before they pay", go: "Set prices" },
    policies: { title: "Fill in your shop's policies", why: services ? "Privacy and terms, started for you from our wording" : "Shipping, returns, privacy and terms, started for you from our wording", go: "Fill in" },
    books: { title: w("Add your first book"), why: "Shoppers have nothing to buy yet", go: w("Add a book") },
    services: { title: "Add your first service", why: "Clients have nothing to book yet", go: "Add a service" },
    "booking-hours": { title: "Set your opening hours", why: "Clients are offered times inside them", go: "Set hours" },
    "booking-page": { title: "Turn your booking page on", why: "So clients can book online", go: "Turn on" },
    "mailing-address": { title: "Add your shop's address", why: "It goes at the foot of your emails", go: "Add address" },
    email: { title: "Finish setting up your email", why: "So customers get their receipts", go: "Finish email" },
    "colophon-terms": { title: "Agree to Colophon's terms", why: "Needed once before your shop opens", go: "Read and agree" },
  };
  return plain[item.id] ?? { title: item.label, why: item.detail || "" };
}
