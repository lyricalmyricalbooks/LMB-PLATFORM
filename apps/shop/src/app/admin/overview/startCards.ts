// The new Home while a shop is being set up (27 December 2026): one question, "Where do you want to start?", a big card for
// each thing only the owner can do, and one line for each thing done. setupCards.ts still decides what is done and what a
// shop needs before it opens; this file only says it the new way. Pure. StartHome.tsx draws it.
import type { TileArtName } from "../riso/tileArt";
import type { BoardTone } from "../riso/board";
import { accountConnected, paymentsReady, type PlatformPaymentsAnswer } from "../platformPayments";
import type { SetupTile, SetupTileId } from "./setupCards";

/** Where the owner's Stripe or Square account stands. */
export type PayState = "no" | "half" | "check" | "yes";

/**
 * `started` is when they last went to the card company's page: an account waiting for details looks the same whether they
 * stopped halfway or never opened it.
 */
export function payState(answer: PlatformPaymentsAnswer | null | undefined, started = false): PayState {
  if (!answer) return "no";
  if (paymentsReady(answer)) return "yes";
  const asks = answer.pastDue === true || (answer.needs ?? []).length > 0;
  if (accountConnected(answer) && !asks) return "check";
  return accountConnected(answer) || started ? "half" : "no";
}

export type StartPage = "yours" | "look" | "product" | "service" | "hours" | "pay";
export type StartCard = { id: StartPage; title: string; note: string; art: TileArtName; tone?: BoardTone; draft?: boolean };
export type StartRow = { id: StartPage | "rest"; title: string; note: string; state: "done" | "waiting" | "moved" };
/** A page left half typed: what it was called, "" when it had no name yet. */
export type Drafts = Partial<Record<"product" | "service", { name: string } | null>>;

export type StartHomeWords = { title: string; sub: string; lead: "cards" | "waiting" | "ready"; cards: StartCard[]; rows: StartRow[] };

const and = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

export function startHome({ tiles, needs, pay, drafts = {}, moved = 0, movedDone = 0, waiting: listed = null, styled, name, provider = "Stripe", mail = false }: {
  tiles: SetupTile[];
  /** The cards the shop still can't open without (setupCards.ts setupNeeds). */
  needs: SetupTile[];
  pay: PayState;
  drafts?: Drafts;
  /** Products that came over from an old shop, and how many of its five parts are here. */
  moved?: number; movedDone?: number;
  /** Products picked from an old shop while signing up, still to be brought in (0 when nobody counted them). */
  waiting?: number | null;
  /** The owner has made the website theirs. */
  styled: boolean;
  name: string;
  provider?: string;
  /** Colophon emails them when cards start working. */
  mail?: boolean;
}): StartHomeWords {
  const of = (id: SetupTileId) => tiles.find((t) => t.id === id);
  const shop = name || "Your shop", website = of("website"), both = !!of("product") && !!of("service");
  const cards: StartCard[] = [], rows: StartRow[] = [];

  if (!website?.done) cards.push({ id: "look", title: "Choose your website", note: "You can change it any time", art: "store", tone: "mint" });
  else if (!styled) cards.push({ id: "yours", title: "Make the website yours", note: "Your logo, colours and words", art: "store", tone: "mint" });

  const thing = (id: "product" | "service") => {
    const t = of(id);
    if (!t) return;
    if (t.done) {
      rows.push(id === "product" && moved ? { id, state: "done", title: `${moved.toLocaleString("en")} ${moved === 1 ? "product" : "products"} came over`, note: "From your old shop" }
        : { id, state: "done", title: /^\d/.test(t.note) ? t.note : t.note || t.title, note: "In your shop" });
      return;
    }
    if (id === "product" && listed !== null) {
      cards.push({ id, art: "bag", tone: "sky", title: listed > 1 ? `Bring in your ${listed.toLocaleString("en")} products` : "Bring in your products", note: "The ones you picked from your old shop" });
      return;
    }
    const draft = drafts[id];
    // Products that are there as drafts still say so, in setupCards.ts's words.
    const waiting = /draft/.test(t.note);
    cards.push({
      id, art: id === "service" ? "calendar" : "bag", tone: "sky", ...(draft ? { draft: true } : {}),
      title: draft ? `Finish ${draft.name || `your ${id}`}` : waiting ? t.title : `Add a ${id}`,
      note: draft ? "Half done, and kept for you" : waiting ? t.note : id === "service" ? "A name, a length and a price" : "A photo, a name and a price",
    });
  };
  if (tiles.findIndex((t) => t.id === "service") < tiles.findIndex((t) => t.id === "product") && both) { thing("service"); thing("product"); } else { thing("product"); thing("service"); }

  const hours = of("hours");
  // A shop doing both is asked for its hours once it has something to book.
  if (hours && (hours.needed || of("service")?.done)) {
    if (hours.done) rows.push({ id: "hours", state: "done", title: "People can book you", note: hours.note });
    else cards.push({ id: "hours", title: "Set when people can book", note: "Your days, your hours and the place", art: "clock", tone: "apricot" });
  }

  const paid = of("pay"), payNeeded = needs.some((t) => t.id === "pay");
  if (paid?.done || pay === "yes") rows.push({ id: "pay", state: "done", title: "You can take cards", note: `${provider}, straight to your own bank` });
  else if (pay === "check") rows.push({ id: "pay", state: "waiting", title: `${provider} is checking your details`, note: mail ? "We'll email you when cards work" : "Cards work as soon as they're done" });
  else if (pay === "half") cards.push({ id: "pay", title: "Finish getting paid", note: payNeeded ? `${provider} still needs a few details` : "Cards work. A few details left for your payouts", art: "bank", draft: true });
  else cards.push({ id: "pay", title: "Get paid", note: "About 5 minutes, with your bank details", art: "bank" });

  if (moved) rows.push({ id: "rest", state: "moved", title: "The rest of your old shop", note: movedDone > 1 ? `${movedDone} of 5 parts are here` : "Customers, past orders and old links can follow" });

  const ready = !needs.length, waiting = !ready && pay === "check" && needs.every((t) => t.id === "pay");
  if (ready || waiting) {
    // Everything a shop needs is in or on its way: what was left halfway keeps its card, and so do the
    // hours of a shop doing both, whose service can't be booked without them.
    const left = cards.filter((c) => c.draft || waiting || c.id === "yours" || c.id === "hours");
    return {
      title: ready ? `${shop} is ready to open` : `Just waiting for ${provider}`, sub: ready ? "Until then, only you can see it." : "Everything else is ready.",
      lead: ready ? "ready" : "waiting", cards: left, rows,
    };
  }
  const NEED: Partial<Record<SetupTileId, string>> = { website: "a website", product: "something to sell", service: both ? "something to book" : "a service", hours: "your hours", pay: "a way to be paid" };
  // In the order of the cards.
  const ORDER: SetupTileId[] = ["website", "product", "service", "hours", "pay"];
  const need = and([...needs].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)).map((t) => NEED[t.id] ?? t.title));
  const first = !rows.length && !cards.some((c) => c.draft);
  return {
    title: first ? "Where do you want to start?" : "What do you want to do next?",
    sub: `${first ? (website?.done ? "Your shop is made and a website is on. " : "Your shop is made. ") : ""}To open, you ${first ? "" : "still "}need ${need}.`,
    lead: "cards", cards, rows,
  };
}

/** The address a setup email's button opens: `#overview/start/<page>` (services/trial-tips/startNudges.js). */
export type StartLink = "look" | "product" | "service" | "pay" | "hours";
export function startLink(hash: string): StartLink | null {
  const page = /^#overview\/start\/(look|product|service|pay|hours)$/.exec(hash)?.[1];
  return (page as StartLink | undefined) ?? null;
}
