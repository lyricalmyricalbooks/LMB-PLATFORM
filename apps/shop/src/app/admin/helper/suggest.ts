// What the Helper can do and the shop's own product names, offered while the owner types (25 December 2026, part 4 of
// "Make the Helper super useful"). A list kept here and matched by letters: nothing typed leaves the page until it is
// sent, and no AI is asked for it.
import type { FeatureId } from "../../../shared/featureSwitches";
import { pagesFor, type Page } from "./goTo";
import { quickAsk } from "./quickAsks";
import { matchPlaybook } from "./playbooks";
import { reportFor } from "./chat";

/** `ends`: ready to send. Without it the words go in the box for the owner to finish. */
export type Suggestion = { text: string; ends: boolean; /** Answered from the shop's records, so it comes at once. */ quick?: boolean };
type Job = { text: string; ends?: boolean; needs?: FeatureId; bookings?: boolean; /** Other words people use for it. */ also?: string };

const JOBS: Job[] = [
  { text: "What needs me?", ends: true, also: "todo to do attention today next" },
  { text: "What did I sell today?", ends: true, also: "sales made money revenue" }, { text: "What did I sell this week?", ends: true, also: "sales made money revenue" }, { text: "What did I sell last month?", ends: true, also: "sales made money revenue" },
  { text: "What are my best sellers?", ends: true, also: "top popular selling most" },
  { text: "What do I need to ship?", ends: true, also: "orders send pack parcels" },
  { text: "What should I restock?", ends: true, also: "reorder low running out stock order" },
  { text: "How was my week?", ends: true, also: "report summary sales" },
  { text: "What’s on sale?", ends: true, also: "discounts reduced promotions current sale" },
  { text: "What’s sold out?", ends: true, also: "out of stock zero empty" },
  { text: "What discount codes are active?", ends: true, needs: "discounts", also: "coupons promo codes live" },
  { text: "What’s waiting for a yes?", ends: true, also: "pending approvals activity" },
  { text: "How are my goals going?", ends: true, also: "targets progress" },
  { text: "What do you remember?", ends: true, also: "rules memory preferences" },
  { text: "What’s the price of ", also: "how much costs" },
  { text: "How’s my link page doing?", ends: true, needs: "linkpage", also: "bio links visits taps" },
  { text: "Feature on my link page: ", needs: "linkpage", also: "highlight bio link" },
  { text: "Run the weekend sale prep", ends: true, also: "playbook checklist promotion weekend" },
  { text: "Run the holiday check", ends: true, also: "playbook away vacation checklist" },
  { text: "Run the launch checklist", ends: true, also: "playbook release coming soon" },
  { text: "Run the month-end closeout", ends: true, also: "playbook monthly closeout summary" },
  { text: "Show me my best customers", ends: true, also: "people buyers clients" },
  { text: "Plan a sale", ends: true, also: "discount offer promotion slow" },
  { text: "Change the price of ", also: "cost cheaper raise lower" },
  { text: "Put on sale until Sunday: ", also: "discount reduce promotion" },
  { text: "End the sale on ", also: "stop discount" },
  { text: "Make a code for 10% off until Friday", ends: true, needs: "discounts", also: "discount coupon voucher promo" },
  { text: "Set the stock of ", also: "count inventory quantity" },
  { text: "Add a new product called ", also: "create item new" },
  { text: "Make a collection of ", needs: "collections", also: "group category" },
  { text: "Launch on a day: ", needs: "launches", also: "coming soon release preorder" },
  { text: "Write a newsletter about ", needs: "newsletter", also: "email mailing list send" },
  { text: "Write a post about ", needs: "social", also: "instagram facebook social share" },
  { text: "Write a blog post about ", needs: "blog", also: "article story" },
  { text: "Make a gift card for ", needs: "giftcards", also: "voucher present" },
  { text: "Make a campaign link for ", needs: "campaign", also: "qr code track flyer" },
  { text: "Set up points for shoppers", ends: true, needs: "points", also: "loyalty rewards" },
  { text: "Give shoppers a birthday treat", ends: true, needs: "points", also: "loyalty reward present" },
  { text: "Add a question at checkout: ", needs: "questions", also: "ask gift note" },
  { text: "Make US prices 10% higher", ends: true, needs: "countries", also: "country abroad international currency" },
  { text: "Refund order ", also: "money back return" },
  { text: "Mark an order as sent: ", also: "ship shipped tracking" },
  { text: "Show me my latest order", ends: true, also: "orders last newest" },
  { text: "Reply to a customer", ends: true, also: "answer message email write" },
  { text: "Approve my new reviews", ends: true, needs: "reviews", also: "stars rating publish" },
  { text: "Change shipping to Canada to ", also: "delivery rate postage" },
  { text: "Pause my shop while I’m away", ends: true, also: "holiday vacation close stop closed" },
  { text: "Say at the top of my website: ", also: "announcement banner bar notice" },
  { text: "Improve my SEO", ends: true, also: "google found search" },
  { text: "Which links lead nowhere?", ends: true, also: "broken dead missing pages" },
  { text: "Describe my photos", ends: true, also: "pictures images alt" },
  { text: "Write down a cost: ", needs: "tax", also: "expense receipt spent bill" },
  { text: "Which products are missing something?", ends: true, also: "unfinished incomplete photos description" },
  { text: "What’s booked this week?", ends: true, bookings: true, also: "bookings calendar appointments" },
];

const split = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "").split(/[^\p{L}\p{N}%]+/u).filter(Boolean);
const SMALL = new Set(["a", "an", "the", "my", "i", "me", "to", "of", "for", "is", "are", "do", "did", "how", "what", "which", "many", "much", "can", "want", "need", "like", "you", "please", "have", "on", "in", "at", "s", "left"]);
/** Every word typed starts a word of this one (the last may be half typed). */
const holds = (typed: string[], words: string[]) => typed.every((t, i) => words.some((w) => (i === typed.length - 1 || t.length > 3 ? w.startsWith(t) : w === t)));
const quick = (text: string) => !!quickAsk(text) || !!matchPlaybook(text) || ["orders", "restock", "week"].includes(reportFor(text) || "");

export const MOST = 5;
/** Up to five, the closest first. Nothing once the words say more than any of these: the owner is on their own way. */
export function suggest(typed: string, products: string[], { off = [], bookings = false, pages = [] }: { off?: readonly FeatureId[]; bookings?: boolean; pages?: Page[] } = {}): Suggestion[] {
  const words = split(typed);
  if (typed.trim().length < 2 || typed.length > 80 || !words.length) return [];
  const said = words.join(" "), telling = words.filter((w) => !SMALL.has(w));
  const jobs = JOBS.filter((j) => (!j.needs || !off.includes(j.needs)) && (!j.bookings || bookings)).map((j) => {
    const own = split(j.text), starts = own.join(" ").startsWith(said);
    return { j, rank: starts ? 0 : holds(words, own) ? 1 : telling.length && holds(telling, [...own, ...split(j.also || "")]) ? 2 : 9 };
  }).filter((x) => x.rank < 9);
  // A product: the words end with (part of) its name, whatever came before them.
  const named = products.map((title) => ({ title, own: split(title) })).flatMap(({ title, own }) => {
    for (let from = 0; from < words.length; from += 1) {
      const name = words.slice(from);
      if (name.join("").length < 3 || SMALL.has(name[0]) || !holds(name, own)) continue;
      return [{ title, before: words.slice(0, from), from, whole: name.join(" ") === own.join(" ") }];
    }
    return [];
  }).sort((a, b) => a.from - b.from || a.title.length - b.title.length);
  const about: Suggestion[] = named.slice(0, 3).flatMap(({ title, before, whole }): Suggestion[] => {
    if (!before.length) return named.length === 1 || whole ? [{ text: `How many are left of ${title}?`, ends: true, quick: true }, { text: `Change the price of ${title} to `, ends: false }] : [{ text: `How many are left of ${title}?`, ends: true, quick: true }];
    if (whole) return [];
    // Finishes the name in their own sentence, as they wrote the start of it.
    const start = typed.trimStart().split(/\s+/).slice(0, before.length).join(" ");
    return split(start).length === before.length ? [{ text: `${start} ${title} `, ends: false }] : [];
  });
  const list = [...jobs.filter((x) => x.rank === 0), ...jobs.filter((x) => x.rank === 1), ...jobs.filter((x) => x.rank === 2)].map(({ j }): Suggestion => ({ text: j.text, ends: !!j.ends, ...(j.ends && quick(j.text) ? { quick: true } : {}) }));
  const all = about.length && about[0].ends === false ? [...about, ...list] : [...list.slice(0, about.length ? 3 : MOST), ...about];
  const go = pagesFor(typed, pages).map((text): Suggestion => ({ text, ends: true, quick: true })), asked = go.length > 1;
  return [...new Map((asked ? [...go, ...all] : go.length ? [...all.slice(0, MOST - 1), ...go] : all).filter((s) => s.text.trim() !== typed.trim()).map((s) => [s.text, s])).values()].slice(0, MOST);
}
