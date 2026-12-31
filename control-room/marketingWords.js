// What a campaign is and what it cost (control-room/marketing.js): the places it can run, who it can be for, its spend,
// and the few sentences the Marketing pages open with. Pure, and shared with the pages (ui/marketingUi.js), so the server
// that watches a limit and the page that shows it always count the same.

import { MONTHS, monthUse, useCost } from "../waitlist/bill.js";
import { lineDay } from "./siteLineWords.js";

const DAY = 86_400_000;

/** Where a campaign runs. `paid` ones ask for a limit; every list ends in Other, with words of its own. */
export const RUNS_ON = Object.freeze([
  { id: "instagram", words: "Instagram", icon: "image", paid: true }, { id: "facebook", words: "Facebook", icon: "people", paid: true },
  { id: "tiktok", words: "TikTok", icon: "phone", paid: true }, { id: "youtube", words: "YouTube", icon: "desk", paid: true },
  { id: "pinterest", words: "Pinterest", icon: "pin", paid: true }, { id: "reddit", words: "Reddit", icon: "chat", paid: true },
  { id: "google", words: "Google", icon: "search", paid: true }, { id: "linkedin", words: "LinkedIn", icon: "people", paid: true },
  { id: "flyer", words: "Flyers or cards", icon: "grid", paid: true }, { id: "market", words: "A market or fair", icon: "shop", paid: true },
  { id: "newsletter", words: "A newsletter", icon: "mail", paid: true }, { id: "podcast", words: "A podcast", icon: "chat", paid: true },
  { id: "other", words: "Other", icon: "flag", paid: true },
]);
export const placeWords = (campaign) => (campaign.place === "other" && campaign.placeOther ? campaign.placeOther : RUNS_ON.find((p) => p.id === campaign.place)?.words ?? "Somewhere else");
export const placeIcon = (campaign) => RUNS_ON.find((p) => p.id === campaign.place)?.icon ?? "flag";

/** Who it's for: the page's first words and the website that suits them. The words can always be changed. */
export const FOR = Object.freeze([
  { id: "makers", words: "Potters and makers", starter: "starter-homeware", style: "wine", headline: "A shop for what you make, open today", ad: "Your work deserves its own shop." },
  { id: "food", words: "Food and drink", starter: "starter-larder", style: "berry", headline: "A shop for your kitchen, open today", ad: "Sell it before you bake it." },
  { id: "clothes", words: "Clothes", starter: "starter-wardrobe", style: "bone", headline: "A shop for your clothes, open today", ad: "Your label, on its own rail." },
  { id: "art", words: "Art and prints", starter: "starter-gallery", style: "linen", headline: "A shop for your prints, open today", ad: "Your work, on your own wall." },
  { id: "beauty", words: "Beauty", starter: "starter-ritual", style: "apricot", headline: "A shop for your creams and soaps, open today", ad: "Your shelf, open day and night." },
  { id: "bookings", words: "Salons and appointments", starter: "starter-salon", style: "sage", headline: "Let people book while you work", ad: "Booked while you were busy." },
  { id: "classes", words: "Classes and workshops", starter: "starter-workshop", style: "sunny", headline: "Fill your next class from one page", ad: "Your next class, already full." },
  { id: "home", words: "Furniture and home", starter: "starter-commission", style: "walnut", headline: "A shop for your furniture, open today", ad: "Your workshop has a front door now." },
  { id: "outdoors", words: "Sport and outdoors", starter: "starter-expedition", style: "harbour", headline: "A shop for your gear, open today", ad: "Your gear, ready to go." },
  { id: "books", words: "Books and zines", starter: "aurel-editorial", style: "sand", headline: "A shop for your books, open today", ad: "Your books, on your own shelf." },
  { id: "other", words: "Anyone, or something else", starter: "juniper-slow-season", style: "sage", headline: "Your own online shop, open today", ad: "Your own shop, open today." },
]);
export const FALLBACK = FOR[FOR.length - 1];
/** A longer free trial for the people a campaign brings: [days, words]. 0 is the usual one. */
export const TRIALS = Object.freeze([[0, "The usual free trial"], [30, "30 days free"], [60, "60 days free"], [90, "90 days free"]]);
// A sentence about something free, or a trial, and the days in it: "Free for 14 days", "60 days free", "your 30-day trial".
const SENTENCE = /[^.!?]+[.!?]*/g;
const ABOUT_TRIAL = /\b(?:free|trial)\b/i;
const DAYS_IN = /\b\d+(?=[ -]days?\b)/gi;
export const saysDays = (text) => (String(text).match(SENTENCE) ?? []).some((one) => ABOUT_TRIAL.test(one) && one.search(DAYS_IN) >= 0);
/** The words with the free days somebody coming now really gets, wherever they say how many. */
export const withDays = (text, days) => (days > 0 ? String(text).replace(SENTENCE, (one) => (ABOUT_TRIAL.test(one) ? one.replace(DAYS_IN, String(days)) : one)) : text);

/** The longer trial a campaign gave at a moment, in days, or 0: what it was set to then, up to the last day it had then (`trialLog`). */
export const trialAt = (campaign, ms) => {
  const then = (campaign.trialLog ?? []).filter((one) => Date.parse(one.at) <= ms).at(-1);
  return !then || (then.until && then.until < dayOf(ms)) ? 0 : then.days;
};

export const DEFAULT_LINE = "Pick a website, add what you sell and open. Free for 14 days, no card needed.";

/**
 * Ready posts about the price, and the card for a fair, from the fee and the same sums as the pricing page. `num` is the
 * one big number, `bars` two amounts side by side. Each id is also the start of its own campaign link.
 */
export function pricePosts(feeCents, currency = "CAD") {
  const money = (cents, whole = true) => `$${(cents / 100).toFixed(whole && cents % 100 === 0 ? 0 : 2)}`;
  const { visits } = MONTHS.typical;
  const [some, none] = [monthUse({ visits: 1_000 }), monthUse()];
  const thousand = money(useCost(Object.fromEntries(Object.keys(some).map((kind) => [kind, some[kind] - none[kind]])), currency).cents, false);
  const fee = money(feeCents);
  return [
    { id: "price-month", name: "A month’s bill", tint: "apricot", art: "store", say: `A shop with ${visits.toLocaleString("en")} visits a month costs`, num: money(feeCents + useCost(monthUse(MONTHS.typical), currency).cents, false), under: `${fee} for the Shop plan, the rest at the price we pay.` },
    { id: "price-sales", name: "No part of a sale", tint: "mint", art: "card", say: "What we take from each sale", num: "$0", under: "Stripe’s card fee still applies." },
    { id: "price-visits", name: "What we pay", tint: "sky", say: "We show you what we pay", bars: [["1,000 visits, what we pay", thousand], ["1,000 visits, what you pay", thousand]] },
    { id: "price-card", name: "Card for a fair", tint: "ink", card: true, say: `${fee} a month, plus what your shop uses, at the price we pay`, under: "Work out yours on our pricing page",
      aloud: `“It’s ${feeCents === 500 ? "five dollars" : fee} a month, plus what your shop uses, and I charge you what I pay. How many people visit your shop in a month? I’ll show you your bill.”` },
  ];
}
/** What goes with a price post when it is copied: the words, the number and the line under it. */
export function priceText(post, say) {
  const ended = (line) => (/[.!?]$/.test(line) ? line : `${line}.`);
  const first = post.num ? `${say}${/costs$/.test(say) ? "" : ":"} ${post.num}` : say;
  return [first, ...(post.bars ?? []).map(([name, amount]) => `${name}: ${amount}`), post.under].filter(Boolean).map(ended).join(" ");
}

/** The price post a campaign was made for, from its link's name. */
export const pricePostOf = (campaign) => /^price-(month|sales|visits|card)(?=-|$)/.exec(campaign?.id ?? "")?.[0] ?? null;

export const REACH_KINDS = Object.freeze([
  ["market", "Market or fair"], ["newsletter", "Newsletter"], ["podcast", "Podcast"], ["teacher", "Teacher or school"], ["creator", "Someone with a following"],
  ["shop", "Shop owner"], ["group", "Group or club"], ["press", "Magazine or blog"], ["other", "Other"],
]);
export const reachKind = (person) => (person.kind === "other" && person.kindOther ? person.kindOther : REACH_KINDS.find(([id]) => id === person.kind)?.[1] ?? "Other");
export const REACH_STEPS = Object.freeze([
  { id: "write", words: "To write to", tint: null }, { id: "written", words: "Written to", tint: "sky" }, { id: "yes", words: "Said yes", tint: "lilac" }, { id: "brought", words: "Brought shops", tint: "mint" },
]);

const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
/** The day it is where Colophon is: a last day lasts until midnight in Toronto, not until 7 in the evening. */
export const dayOf = lineDay;

/** Still running: not stopped, and its last day hasn't passed. */
export const isRunning = (campaign, nowMs) => campaign.state !== "stopped" && !(campaign.until && campaign.until < dayOf(nowMs));

/** What each day's spend has come to since it was set, from `since` when given. It stops with the campaign's last day. */
export function dailyCents(campaign, nowMs, since = null) {
  if (!campaign.perDayCents || !campaign.perDaySince || campaign.state === "stopped") return 0;
  const from = Math.max(dayMs(campaign.perDaySince), since === null ? 0 : since);
  const to = Math.min(dayMs(dayOf(nowMs)), campaign.until ? dayMs(campaign.until) : Infinity);
  return to < from ? 0 : (Math.floor((to - Math.floor(from / DAY) * DAY) / DAY) + 1) * campaign.perDayCents;
}
/** Everything spent on one, or only since a moment. */
export const spentCents = (campaign, nowMs, since = null) => (campaign.spent ?? []).reduce((sum, one) => (since === null || dayMs(one.on) + DAY > since ? sum + one.cents : sum), 0) + dailyCents(campaign, nowMs, since);

/** The spend per day so far, written down as one amount: done when it changes or the campaign stops, so the past never moves. */
export function settled(campaign, nowMs, id) {
  const cents = dailyCents(campaign, nowMs);
  const next = { ...campaign, spent: [...(campaign.spent ?? []), ...(cents ? [{ id, cents, on: dayOf(nowMs), daily: true }] : [])] };
  // Today is in what was written down, so the next amount counts from tomorrow.
  return { ...next, perDaySince: next.perDayCents ? dayOf(nowMs + (cents ? DAY : 0)) : null };
}

/** The campaign that did best: the cheapest that brought a shop, else the one that got the most people to ask, else null. */
export function bestOf(campaigns) {
  const brought = campaigns.filter((c) => c.shops > 0).sort((a, b) => a.spentCents / a.shops - b.spentCents / b.shops || b.shops - a.shops);
  if (brought.length) return brought[0];
  return campaigns.filter((c) => c.asked > 0).sort((a, b) => b.asked - a.asked)[0] ?? null;
}

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const inWords = (n) => COUNT[n] ?? n.toLocaleString("en");
export const shopsWords = (n) => (n ? `${n} shop${n === 1 ? "" : "s"}` : "No shop yet");

/** "The makers' market flyer brought two shops for CA$38". `money(cents)` writes an amount without empty cents. */
export function bestWords(best, money) {
  if (best.shops) return `${best.title} brought ${inWords(best.shops)} shop${best.shops === 1 ? "" : "s"}${best.spentCents ? ` for ${money(best.spentCents)}` : " for nothing"}`;
  return `${best.title} got ${inWords(best.asked)} ${best.asked === 1 ? "person" : "people"} to ask`;
}

/** What one new shop costs, and how long until it has paid that back at `keptCents` a month. Null with nothing spent or no shop. */
export function costOfShop({ spent, shops, keptCents }) {
  if (!spent || !shops) return null;
  const each = Math.round(spent / shops);
  return { each, months: keptCents > 0 ? Math.max(1, Math.ceil(each / keptCents)) : null };
}

/** A link's last part from a title: "Potters, on Instagram" is potters-on-instagram. */
export function linkName(text) {
  return String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/, "");
}
