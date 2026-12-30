// Today's to-do list (control room, December 2026): one line per shop with its worst problem in plain words, and what
// the Fix it panel says and offers for each thing wrong there. The server's "needs" (today.js) carry the facts; this file
// only turns them into words and buttons, so it is tested without a page. Plain browser JavaScript.
//
//   buildTodo({ needs, shops, owners, now }) -> [item], most urgent first
//     item  { key, shopId, name, website, title, why, urgent, action, parts, needs, off }
//     part  { id, rank, title, why, happened, action, steps, note, need }
//     step  { do, args, title, words, label, main }       (ui/fixPanel.js runs `do`)
//     note  { subject, body } | null                      written for the owner; the person can change it before it goes
//
// `action` is what the row's button does: { label, open: "fix" } opens the panel, { label, href } goes to a page.
import { REPORT_KINDS } from "../waitlist/reportKinds.js";
import { launchChecks, launchSteps } from "./launch.js";
import { runTitle } from "./ui/platformRunsUi.js";

const DAY = 86_400_000;

/** "Kestrel Books'" / "Moth Press'" / "Paper Bird's": a name that ends in s only takes the mark. */
export const ownerOf = (name) => `${name}${/s$/i.test(name) ? "’" : "’s"}`;

/** "Prints and posters" inside a sentence: "prints and posters". */
export const inSentence = (name) => name.replace(/^[A-Z][a-z]/, (m) => m.toLowerCase());
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sentence = (words) => { const t = String(words ?? "").trim(); return t ? `${t[0].toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}` : ""; };

// The page says days in the clock of whoever is looking. The server has no such clock, so buildTodo is told one there
// (`zone`), for as long as it runs.
let zoneNow;
const dayOf = (d) => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: zoneNow }).format(d));

/** "today", "yesterday", "on Monday", "on December 3": when something started, or "" without a date. */
export function sinceWhen(iso, now = new Date()) {
  const at = new Date(iso ?? "");
  if (Number.isNaN(at.getTime())) return "";
  const days = Math.round((dayOf(now) - dayOf(at)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `on ${at.toLocaleDateString("en", { weekday: "long", timeZone: zoneNow })}`;
  return `on ${at.toLocaleDateString("en", { month: "long", day: "numeric", timeZone: zoneNow })}`;
}

/** "9:00 AM" from an email's "09:00". */
export const clockWords = (time) => { const [h, m] = String(time).split(":").map(Number); return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

/** "3 hours", "2 days": how long someone has been waiting. */
export function waitedFor(iso, now = new Date()) {
  const ms = now.getTime() - Date.parse(iso ?? "");
  if (!Number.isFinite(ms) || ms < 60_000) return "";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return plural(Math.floor(ms / 60_000), "minute");
  return hours < 48 ? plural(hours, "hour") : plural(Math.floor(hours / 24), "day");
}

/** "20 minutes ago", or "" when never. */
const checkedWords = (iso, now) => { const ago = waitedFor(iso, now); return ago ? `Last checked ${ago} ago.` : iso ? "Checked just now." : "Checked once a day by itself."; };
const space = (words) => (words ? ` ${words}` : "");

// The five-minute watch and the repair queue, by the kind of problem: how urgent, what it is called, and what it means.
const CHECKS = {
  pages: { rank: 1, short: "Website is down", title: (n) => `${ownerOf(n)} website isn’t opening`, why: "Shoppers can’t reach the shop." },
  checkout: { rank: 2, short: "Checkout is down", title: (n) => `Shoppers can’t pay at ${n}`, why: "The checkout isn’t answering." },
  webhook: { rank: 3, short: "Orders not recorded", title: (n) => `${ownerOf(n)} payments aren’t being recorded`, why: "Shoppers can pay, but their orders may not show up." },
  errors: { rank: 10, short: "Checkout errors", title: (n) => `Shoppers hit errors at ${ownerOf(n)} checkout`, why: "More errors than usual on the cart and checkout pages." },
  release: { rank: 14, short: "Failed its last check", title: (n) => `${n} failed its last check`, why: "One part didn’t pass after the newest update." },
  "stockroom-sync": { rank: 16, title: (n) => `${ownerOf(n)} stockroom is behind`, short: "Stockroom is behind", why: "Stock on the website may be wrong." },
  profile: { rank: 18, short: "Details missing", title: (n) => `${n} is missing its shop details`, why: "The shop is open, but its details were never saved." },
  backup: { rank: 24, short: "Not backed up", title: (n) => `${n} wasn’t backed up last night`, why: "The newest copy of its data is more than a day old." },
  "newsletter-reputation": { rank: 26, short: "Newsletter is off", title: (n) => `${ownerOf(n)} newsletter is switched off`, why: "Too many people marked it as spam or it bounced." },
};
const LOOK_AGAIN = { do: "check-shop", title: "Check the shop again", words: "Runs every check now. Takes about a minute.", label: "Check" };
const hello = (owner) => `Hi${owner ? ` ${owner}` : ""},`;

function shopParts(need, name, now) {
  return (need.problems ?? []).filter((p) => !(p.what === "repair" && p.check === "web-address")).map((problem) => {
    const kind = problem.what === "repair" ? problem.check : problem.what;
    const known = Object.hasOwn(CHECKS, kind ?? "") ? CHECKS[kind] : null;
    const isRepair = problem.what === "repair";
    const said = isRepair ? sentence(problem.detail || problem.problem) : sentence(problem.detail);
    const steps = [];
    if (kind === "newsletter-reputation") steps.push({ do: "newsletter-on", args: { repairId: problem.repairId }, title: "Turn the newsletter back on", words: "Only once they’ve cleaned their list.", label: "Turn on", ask: `Turn ${ownerOf(name)} newsletter back on? Make sure they cleaned their list first.` });
    if (kind !== "profile" && kind !== "newsletter-reputation") steps.push(LOOK_AGAIN);
    if (isRepair) steps.push({ do: "repair-fixed", args: { id: problem.repairId }, title: "I fixed it", words: "Takes it off your list. It comes back if the check fails again.", label: "Mark fixed" });
    if (kind === "profile") steps.push({ do: "open-shop", title: "Open the shop’s page", words: "Its details can be filled in there.", label: "Open", main: true });
    return {
      id: `${problem.what}:${problem.repairId ?? kind}`, rank: known?.rank ?? 20, need,
      title: known ? known.title(name) : isRepair ? `${name} needs a repair` : `${name} has a problem`,
      short: known?.short ?? (isRepair ? "Needs a repair" : "Has a problem"),
      why: known?.why ?? sentence(isRepair ? problem.problem : problem.words),
      happened: [known?.why ?? (isRepair ? sentence(problem.problem) : ""), said && said !== known?.why ? said : ""].filter(Boolean).join(" ") + (problem.at && sinceWhen(problem.at, now) ? ` First seen ${sinceWhen(problem.at, now)}.` : ""),
      steps, note: kind === "stockroom-sync" ? (owner, me) => ({
        subject: "Your stockroom hasn’t updated",
        body: `${hello(owner)}\n\nThe stock in your stockroom hasn’t reached your website for a while, so the numbers shoppers see may be wrong. This is usually a phone or computer that has been offline. Open Stock on the one you use at fairs while it’s on Wi-Fi, and it catches up by itself.\n\n${me}`,
      }) : null,
    };
  });
}

const PARTS = {
  shop: (need, c) => shopParts(need, c.name, c.now),

  domain(need, { name, now }) {
    if (!need.brokeAt) {
      const days = Math.max(1, Math.ceil((Date.parse(need.expiresAt) - now.getTime()) / DAY));
      return [{ id: `domain:${need.domain}`, rank: 40, need, short: "Web address runs out soon", title: `${ownerOf(name)} web address runs out in ${plural(days, "day")}`, why: `${need.domain} needs renewing where they bought it.`,
        happened: `${need.domain} runs out in ${plural(days, "day")}. If it isn’t renewed, that address stops opening the shop.`,
        steps: [{ do: "address-check", args: { domain: need.domain }, title: "Check the web address again", words: "They may have renewed it already.", label: "Check" }],
        note: (owner, me) => ({ subject: "Your web address runs out soon", body: `${hello(owner)}\n\nYour web address ${need.domain} runs out in ${plural(days, "day")}. Renew it with the company you bought it from, so your shop keeps opening there.\n\n${me}` }) }];
    }
    const since = sinceWhen(need.brokeAt, now);
    const ranOut = need.expiresAt && Date.parse(need.expiresAt) < now.getTime();
    const cause = ranOut ? "It ran out and wasn’t renewed." : "The likely cause is that it ran out, or its settings were changed where they bought it.";
    const check = { do: "address-check", args: { domain: need.domain }, title: "Check the web address again", words: checkedWords(need.checkedAt, now), label: "Check" };
    if (!need.main) {
      return [{ id: `domain:${need.domain}`, rank: 30, need, title: `${ownerOf(name)} web address stopped working`, short: "On its free address", why: need.standIn ? "The shop is open at its free address until it’s back." : `${need.domain} doesn’t open the shop. Its main address does.`,
        happened: `${need.domain} stopped opening the shop${space(since)}. ${cause} The shop is open at ${need.standIn ? need.own : "its main address"}.`,
        steps: [check], note: (owner, me) => ({ subject: "Your web address", body: `${hello(owner)}\n\nYour web address ${need.domain} stopped working${space(since)}${ranOut ? " because it ran out" : ""}. Your shop is still open${need.standIn ? ` at ${need.own}` : ""}. Renew it where you bought it and it comes back by itself.\n\n${me}` }) }];
    }
    return [{ id: `domain:${need.domain}`, rank: 0, off: true, need, panelTitle: `Get ${name} back online`,
      title: `${ownerOf(name)} website is down`, short: "Website is down", why: `Its web address stopped working${space(since)}.`,
      happened: `${need.domain} stopped opening the shop${space(since)}. ${cause} The free address, ${need.own}, still works.`,
      steps: [{ do: "address-free", args: { domain: need.domain }, title: "Use the free address for now", words: "Links in its emails and receipts will work again.", label: "Do it", main: true, ask: `Switch ${ownerOf(name)} links to its free address for now?`, done: "The shop’s links now use its free address. They go back by themselves when the web address works again." }, check],
      note: (owner, me, done = new Set()) => ({ subject: "Your web address stopped working",
        body: `${hello(owner)}\n\nYour web address ${need.domain} ${ranOut ? "ran out" : "stopped working"}${space(since)}, so your shop wasn’t opening there. ${done.has("address-free")
          ? `I’ve switched the links in your emails to your free address, ${need.own}, for now, so you can keep selling.`
          : `Your shop still opens at ${need.own}.`} Renew it where you bought it and it comes back by itself.\n\n${me}` }) }];
  },

  payment(need, { name, now }) {
    const paused = need.access === "paused";
    const since = sinceWhen(need.since, now);
    const reminded = need.remindedAt ? `Reminded ${sinceWhen(need.remindedAt, now)}.` : "";
    return [{ id: "payment", rank: paused ? 7 : 6, need, title: paused ? `${name} is paused` : `${name} couldn’t pay`, short: paused ? "Paused" : "Couldn’t pay",
      why: [paused ? "Their card was declined and the shop waits for a new one." : `Their card was declined${space(since)}.`, reminded].filter(Boolean).join(" "),
      happened: paused ? "Their plan payment failed and the shop is paused. It opens again as soon as they add a card that works." : `Their plan payment failed${space(since)}. The card is tried again by itself, and the shop stays open for now.`,
      steps: need.canRemind && !need.noBillingEmail ? [{ do: "remind", title: need.remindedAt ? "Send another reminder" : "Send a reminder", words: need.remindedAt ? reminded : "The failed-payment email, with a button to change the card.", label: "Send", main: true, done: "Reminder sent." }] : [],
      action: need.canRemind && !need.noBillingEmail ? { label: "Send a reminder", open: "fix" } : null,
      note: need.noBillingEmail || paused ? (owner, me) => ({ subject: "Your Colophon payment", body: `${hello(owner)}\n\nYour last payment didn’t go through${paused ? ", so your shop is paused" : ""}. Add a card that works in Settings, Billing, and everything carries on as before.\n\n${me}` }) : null }];
  },

  billed: (need, { name, now }) => [{ id: "billed", rank: 9, need, title: `${name} is closed, and still billed`, short: "Closed, still billed", why: `You closed it${space(sinceWhen(need.since, now))}. Its plan still runs.`,
    happened: `You closed ${name}${space(sinceWhen(need.since, now))}. That stops its sales, not its plan, so ${need.trial ? "it would be billed when the free trial ends" : "its card is still charged each month"}.`,
    steps: [{ do: "end-plan", title: "End its plan", words: "Nothing is charged again. Its owner has 90 days to download everything, then it can be deleted.", label: "End it", main: true, ask: `End ${ownerOf(name)} plan today? Its card isn’t charged again, and its owner gets an email.`, done: "Its plan has ended." }] }],

  payouts: (need, { name, now }) => [{ id: "payouts", rank: 8, need, title: `Stripe stopped paying ${name}`, short: "Payouts stopped", why: need.pastDue ? "Stripe is waiting for details from them." : "Their sales aren’t reaching their bank.",
    happened: `Stripe stopped sending ${ownerOf(name)} money to their bank${space(sinceWhen(need.since, now))}.${need.pastDue ? " It needs details they haven’t given yet." : ""} Only they can fix it, in Stripe.`,
    steps: [], note: (owner, me) => ({ subject: "Stripe has paused your payouts", body: `${hello(owner)}\n\nStripe has stopped sending your sales to your bank${need.pastDue ? " because it’s waiting for some details from you" : ""}. Your shop still takes orders. Open Settings, Payments in your shop and follow Stripe’s link to finish it.\n\n${me}` }) }],

  switch: (need, { name, now }) => [{ id: "switch", rank: 12, need, title: `${ownerOf(name)} move to ${need.to} isn’t finished`, short: `Moving to ${need.to}`, why: `They asked for it ${sinceWhen(need.since, now) || "a while ago"}.`,
    happened: `${name} asked to take card payments through ${need.to} ${sinceWhen(need.since, now)}.${need.why ? ` ${sentence(need.why)}` : ""} Until it’s finished the shop still uses the old one.`,
    steps: [{ do: "finish-switch", title: `Finish the move to ${need.to}`, words: "Safe to try more than once.", label: "Finish", main: true, ask: `Finish the move to ${need.to} now?`, done: `Card payments now go through ${need.to}.` }] }],

  google: (need, { name, now }) => [{ id: `google:${need.step}`, rank: 28, need, title: `${ownerOf(name)} Google setup stopped`, short: "Google setup stopped", why: `Setting up ${need.part} didn’t work${space(sinceWhen(need.at, now))}.`,
    happened: `Setting up ${need.part} with Google didn’t work${space(sinceWhen(need.at, now))}.${need.detail ? ` ${sentence(need.detail)}` : ""}`,
    steps: [{ do: "google-again", args: { step: need.step }, title: `Set up ${need.part} again`, words: "Only this part runs again.", label: "Try again", main: true }] }],

  newsletter: (need, { name }) => [{ id: "newsletter", rank: 26, need, title: `${ownerOf(name)} newsletter stopped part-way`, short: "Newsletter stopped", why: need.subject ? `“${need.subject}” reached only some of its readers.` : "It reached only some of its readers.",
    happened: `${need.subject ? `“${need.subject}”` : "Their newsletter"} stopped before everyone got it.${need.why ? ` ${sentence(need.why)}` : ""}`,
    steps: [{ do: "newsletter-on", title: "Turn the newsletter back on", words: "Only once they’ve cleaned their list.", label: "Turn on", ask: `Turn ${ownerOf(name)} newsletter back on? Make sure they cleaned their list first.`, done: "The newsletter is back on." }],
    note: (owner, me) => ({ subject: "Your newsletter stopped part-way", body: `${hello(owner)}\n\nYour newsletter${need.subject ? ` “${need.subject}”` : ""} stopped before everyone got it. Take out the addresses that bounced, then carry on with it from Marketing.\n\n${me}` }) }],

  search: (need, { name }) => [{ id: "search", rank: 22, need, title: `Google can’t see ${name}`, short: "Hidden from Google", why: sentence(need.words.split(": ").slice(1).join(": ")) || "People searching won’t find the shop.",
    happened: sentence(need.words.split(": ").slice(1).join(": ")), steps: [{ do: "go", args: { href: "#search" }, title: "See what Google sees", words: "Opens the shop on the Search page.", label: "Open", main: true }] }],

  move: (need, { name }) => [{ id: "move", rank: 34, need, title: `${name} is stuck moving in`, short: "Stuck moving in", why: `${need.done} of ${need.of} parts brought over. Nothing new for ${plural(need.days, "day")}.`,
    happened: `They brought over ${need.done} of ${need.of} parts of their old shop, then stopped ${plural(need.days, "day")} ago. Still to do: ${(need.left ?? []).map((t) => t.toLowerCase()).join(", ")}.`,
    steps: [], note: (owner, me) => ({ subject: "Can I help you finish moving in?", body: `${hello(owner)}\n\nYou’ve brought over most of your old shop. What’s left is ${(need.left ?? []).map((t) => t.toLowerCase()).join(" and ")}. Is anything in the way? Tell me what you’re stuck on and I’ll help.\n\n${me}` }) }],

  drift: (need, { name }) => [{ id: "drift", rank: 32, need, title: `${name} has gone quiet`, short: "Gone quiet", why: sentence((need.reasons ?? [])[0]),
    happened: `${(need.reasons ?? []).map(sentence).join(" ")}${need.checkedInAt ? " A check-in email has gone to them." : ""}`,
    steps: [], note: (owner, me) => ({ subject: "How is the shop going?", body: `${hello(owner)}\n\nI noticed things have been quiet at ${name} lately. Is anything not working the way you hoped? Tell me and I’ll see what I can do.\n\n${me}` }) }],

  reminder: (need, { name }) => [{ id: "reminder", rank: 15, need, title: `Come back to ${name}`, short: "Reminder", why: need.note ? sentence(need.note) : "You asked to be reminded today.",
    happened: `You asked to come back to ${name} today.${need.note ? ` Your note: ${sentence(need.note)}` : ""}`, action: { label: "Open", open: "fix" },
    steps: [{ do: "open-shop", title: "Open the shop’s page", words: "Its story, orders and settings.", label: "Open", main: true }, { do: "reminder-done", title: "Done with this", words: "Takes the reminder off your list.", label: "Done", done: "Reminder off your list." }] }],

  parcels: (need, { name }) => {
    const bits = [need.refused ? "Chit Chats turned down the shop’s sign-in, so no parcel reaches it." : "", need.problems ? `${plural(need.problems, "order")} couldn’t be sent to Chit Chats.` : "", need.late ? "Some orders have waited over 3 days for tracking." : ""].filter(Boolean);
    return [{ id: "parcels", rank: need.refused ? 13 : 17, need, title: need.refused ? `${ownerOf(name)} parcels aren’t going out` : `${name} has a parcel problem`, short: "Parcel problem", why: bits[0] ?? "", happened: bits.join(" "),
      steps: [{ do: "go", args: { href: "#apps" }, title: "See the orders", words: "Opens the Chit Chats list.", label: "Open", main: true }] }];
  },

  approval: (need, { name }) => [{ id: `approval:${need.words}`, rank: 36, need, title: `${name} asked to sell something new`, short: "Waiting for your yes", why: sentence(need.words.replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[:]? ?`), "")), happened: sentence(need.words),
    steps: [{ do: "open-shop", title: "Look and answer", words: "The question is on the shop’s page.", label: "Open", main: true }] }],
};

/** Things that aren't about one shop: each keeps a page to go to. */
const PLATFORM = {
  update: (n) => ({ rank: 4, title: "The newest update didn’t pass", why: sentence(n.words.split(": ").slice(1).join(": ") || n.words), action: "See why", mark: "run" }),
  platform: (n) => (n.what === "stopped"
    ? { rank: 7, title: "Colophon’s newest work isn’t live", why: `${n.title ? `“${runTitle(n.title)}” stopped on its way.` : "It stopped on its way."} Everything keeps running as it was before it.`, action: "See why", mark: "run" }
    : { rank: 18, title: "What you asked for hasn’t started", why: "GitHub hasn’t picked it up yet. You can start it there yourself.", action: "Open", mark: "clock" }),
  error: (n) => ({ rank: n.back ? 7 : 12, title: n.count === 1 ? n.back ? "Something you fixed broke again" : "Something keeps going wrong" : `${n.count} things keep going wrong`, why: !n.hits ? "It was marked as fixed, and people met it again yesterday." : `People met ${n.count === 1 ? "it" : "them"} ${n.hits === 1 ? "once" : `${n.hits} times`} today.`, action: "See what", mark: "flag" }),
  autopilot: (n) => ({ rank: n.what === "left" ? 13 : 8, action: "Look", mark: "run",
    title: n.what === "left" ? `Autopilot left ${n.count === 1 ? "something" : plural(n.count, "thing")} for you` : n.what === "blind" ? "Autopilot can’t look at something" : "Autopilot stopped one of its jobs",
    why: n.what === "left" ? `It couldn’t finish ${n.count === 1 ? "a job" : `${n.count} jobs, the newest one`} for ${n.title}, and won’t try again by itself.` : n.what === "blind" ? `“${n.title}” couldn’t read what it needs, three times in a row.` : `“${n.title}” ${n.why === "many" ? "found far more than usual, so it did nothing." : "failed three times in a row."}` }),
  letter: (n) => ({ rank: n.what === "lost" ? 10 : 16, action: n.what === "look" ? "Look" : "Open", mark: "inbox",
    title: n.what === "look" ? "The first few have your message" : n.what === "lost" ? "Some of your message didn’t arrive" : "Every message is stopped",
    why: n.what === "look" ? `“${n.title}” waits for your yes to go to the other ${n.count}.` : n.what === "lost" ? `${plural(n.count, "email")} of “${n.title}” couldn’t be delivered.` : `${plural(n.count, "message")} ${n.count === 1 ? "is" : "are"} held back until you let them go.` }),
  emails: (n) => n.held ? { rank: 22, title: `${plural(n.held, "older email")} from Colophon ${n.held === 1 ? "waits" : "wait"} for your yes`, why: `${n.held === 1 ? "It" : "They"} couldn’t go out in time. Send ${n.held === 1 ? "it" : "them"}, or let ${n.held === 1 ? "it" : "them"} go.`, action: "Look", mark: "inbox" }
    : n.off ? { rank: 1, title: "Colophon’s emails are off", why: `${plural(n.off, "email")} ${n.off === 1 ? "waits" : "wait"} for it, and nobody gets a sign-in code.`, action: "Switch it on", mark: "inbox" } : ({ rank: 0, title: "Emails have stopped going out", why: sentence(n.words.split(": ").slice(1).join(": ") || n.words), action: "See why", mark: "inbox" }),
  recovery: (n) => ({ rank: 9, title: n.count === 1 ? "Someone lost their way in" : `${n.count} people lost their way in`, why: "Check it’s really them, then let them back in.", action: "Check", mark: "inbox" }),
  signup: (n) => ({ rank: 5, title: n.count === 1 ? "A new shop is stuck being made" : `${n.count} new shops are stuck being made`, why: "They signed up and are waiting.", action: "See it", mark: "shops" }),
  reach: (n) => ({ rank: 33, title: `Write to ${n.name}${n.first ? "" : " again"}`, why: n.note ? sentence(n.note) : "You asked to be reminded today.", action: "Open", mark: "inbox" }),
  date: (n) => ({ rank: 19, title: n.words, why: n.note ? sentence(n.note) : n.on ? "One of your dates, from Coming up." : "You wrote this down.", action: "Open", mark: "clock" }),
  report: (n) => { const k = REPORT_KINDS.find((one) => one.id === n.about); return { rank: k?.first ? 6 : 17, title: `Someone reported ${n.name}`, why: sentence(k?.desk ?? "Something else"), action: "Look", mark: "flag" }; },
  privacy: (n) => ({ rank: n.left <= 0 ? 1 : 4, title: n.left < 0 ? "A privacy request is late" : n.left === 0 ? "Answer a privacy request today" : `Answer a privacy request in ${n.left} day${n.left === 1 ? "" : "s"}`, why: "Your terms promise an answer within 30 days.", action: "Answer", mark: "people" }),
  "take-down": (n) => ({ rank: 7, title: n.copy ? `${n.name} sells a copy of ${n.title}` : `${n.title} is on sale again`, why: `You took it off ${n.name}’s website.`, action: "Look", mark: "flag" }),
  bank: (n) => ({ rank: 8, title: `${n.name} has to answer a bank by ${new Date(n.dueAt).toLocaleDateString("en", { weekday: "long", timeZone: zoneNow })}`, why: "If it doesn’t, the shopper keeps the money.", action: "See it", mark: "card" }),
  opening: (n) => ({ rank: 11, title: `${n.words.split(": ")[0]} is still waiting for a shop`, why: sentence(n.words.split(": ").slice(1).join(": ")), action: "See it", mark: "shops" }),
};

const URGENT = 9;

/**
 * What Today adds from three other pages, in the same words for the page and the morning email (morningNote.js): the last
 * update on the test shops, the platform's emails, and shops asking to sell something new. Leave one out to leave it out.
 */
export function moreNeeds({ testShops = null, emails = null, asks = null, when, dateOnly }) {
  const last = testShops?.[0]?.lastUpdate;
  return {
    update: last && !last.ok ? { kind: "update", words: `Last update to shops failed: ${last.version ?? "the newest update"} didn't pass on the test shops`, go: "#updates" } : null,
    emails: emails?.stopped ? [{ kind: "emails", words: `Colophon's emails have stopped going out: ${plural(emails.stopped.failed, "email")} didn't go out since ${when(emails.stopped.since)}`, go: emails.waiting ? "#email-setup" : "#deliverability" }]
      : emails && !emails.sending && emails.waiting ? [{ kind: "emails", off: emails.waiting, words: `Colophon’s emails are off: ${plural(emails.waiting, "email")} ${emails.waiting === 1 ? "waits" : "wait"} for it`, go: "#email-setup" }]
      : emails?.held ? [{ kind: "emails", held: emails.held, words: `${plural(emails.held, "older email")} from Colophon ${emails.held === 1 ? "waits" : "wait"} for your yes`, go: "#email-setup" }] : [],
    approvals: (asks ?? []).map((a) => ({ kind: "approval", shopId: a.shopId, words: a.typeId
      ? `${a.pressName} asks to sell ${inSentence(a.name)}: ${a.note ? `“${a.note}”` : "no note"}${a.askedAt ? `, asked ${dateOnly(a.askedAt)}` : ""}`
      : `${a.pressName}: couldn't read its product checks` })),
  };
}

/** One line per shop with its worst problem, most urgent first. See the top of this file. */
export function buildTodo({ zone, ...ask } = {}) {
  zoneNow = zone;
  try { return listTodo(ask); } finally { zoneNow = undefined; }
}

function listTodo({ needs = [], shops = [], owners = {}, now = new Date() }) {
  const byId = new Map(shops.map((s) => [s.shopId, s]));
  const items = new Map();
  const loose = [];
  const itemOf = (shopId, fallback) => {
    if (!items.has(shopId)) {
      const shop = byId.get(shopId);
      items.set(shopId, { key: shopId, shopId, name: shop?.name ?? shop?.pressName ?? fallback ?? shopId, website: shop?.website ?? null, owner: owners[shopId] ?? "", parts: [], needs: [], tickets: [] });
    }
    return items.get(shopId);
  };
  const nameIn = (need) => need.words?.match(/^(.+?)(?:: |’s |'s | is part-way| may be| pressed | asks )/)?.[1];

  for (const need of needs) {
    if (need.kind === "repairs") continue; // each one is already in its shop's problems
    if (need.kind === "support") {
      for (const t of need.tickets ?? []) {
        if (t.shopId) itemOf(t.shopId, t.pressName).tickets.push(t);
        else loose.push({ key: `ticket:${t.id}`, shopId: null, name: t.email ?? "Someone", mark: "inbox", rank: 21, title: `${t.email ?? "Someone"} asked a question`, why: askedWords(t, now), action: { label: "Answer", href: `#ticket/${t.id}` }, parts: [], needs: [need] });
      }
      continue;
    }
    if (need.shopId && PARTS[need.kind]) {
      const item = itemOf(need.shopId, nameIn(need));
      item.parts.push(...PARTS[need.kind](need, { name: item.name, now }));
      item.needs.push(need);
      continue;
    }
    const plain = PLATFORM[need.kind]?.(need) ?? { rank: 20, title: need.words, why: "", action: "Open", mark: "run" };
    loose.push({ key: `${need.kind}:${need.pressId ?? need.words}`, shopId: need.shopId ?? null, name: "", ...plain, action: { label: plain.action, href: need.go }, parts: [], needs: [need] });
  }

  const lines = [];
  for (const item of items.values()) {
    // A web address in the repair queue with nothing else said about it still needs its line.
    if (!item.parts.length && !item.tickets.length) {
      const repair = item.needs.flatMap((n) => n.problems ?? []).find((p) => p.check === "web-address");
      if (!repair) continue;
      item.parts.push({ id: `repair:${repair.repairId}`, rank: 19, need: item.needs[0], title: `${ownerOf(item.name)} web address has a problem`, short: "Web address problem", why: sentence(repair.problem), happened: sentence(repair.detail || repair.problem), steps: [LOOK_AGAIN, { do: "repair-fixed", args: { id: repair.repairId }, title: "I fixed it", words: "Takes it off your list. It comes back if the check fails again.", label: "Mark fixed" }], note: null });
    }
    item.parts.sort((a, b) => a.rank - b.rank);
    const [worst, ...others] = item.parts;
    const { tickets } = item;
    if (!worst) {
      const t = tickets[0];
      lines.push({ ...item, rank: 21, title: `${item.name} asked a question`, short: "Asked a question", why: `${askedWords(t, now)}${tickets.length > 1 ? ` And ${tickets.length - 1} more.` : ""}`, action: { label: "Answer", href: `#ticket/${t.id}` }, urgent: false });
      continue;
    }
    // A web-address repair and the web address itself are one problem: fixing one settles the other.
    const who = item.owner || "They";
    // Whether what they wrote is about the worst problem: only then is the note about it the answer to their question.
    const about = tickets.length > 0 && worst.rank === 0 && /address|website|site|down|domain|link/i.test(tickets[0].subject);
    const extra = [others.length ? `${plural(others.length, "more thing")} to look at.` : "", tickets.length ? `${who} wrote to you${about ? " about it" : ""}.` : ""].filter(Boolean).join(" ");
    lines.push({ ...item, about, rank: worst.rank, title: worst.title, short: worst.short ?? worst.title, off: worst.off === true || worst.id.startsWith("pages"), panelTitle: worst.panelTitle ?? worst.title, why: [worst.why, extra].filter(Boolean).join(" "), urgent: worst.rank < URGENT - 3, action: worst.action ?? { label: "Fix it", open: "fix" } });
  }
  for (const line of loose) lines.push({ urgent: line.rank < URGENT - 3, short: line.title, ...line });
  return lines.sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title));
}

function askedWords(ticket, now) {
  const waited = waitedFor(ticket.at, now);
  return `${ticket.subject ? `“${ticket.subject}”` : "They need an answer."}${waited ? ` Waiting ${waited}.` : ""}`;
}

/** The line under the greeting: "3 things need you. Everything else is running." */
export function greetingLine(items, { shops = 0 } = {}) {
  if (!items.length) return shops ? "Nothing needs you. Every shop is running." : "Nothing needs you.";
  return `${items.length === 1 ? "One thing needs" : `${items.length} things need`} you. Everything else is running.`;
}

/** "Good morning" until noon, "Good afternoon" until six, then "Good evening". */
export const greeting = (now = new Date()) => { const h = now.getHours(); return h >= 5 && h < 12 ? "Good morning" : h >= 12 && h < 18 ? "Good afternoon" : "Good evening"; };

/**
 * Before the first real shop: the steps left, the next one first, and how many of the launch checks are done.
 * `launch` and `testShops` are what the Launch page reads; `waiting` is how many people are on the waitlist.
 * -> { rows: [{ id, title, why, label, href }], ready, total }
 */
export function firstShop({ launch, testShops, waiting = 0 }, { steps = launchSteps, checks = launchChecks } = {}) {
  const report = checks(launch, testShops);
  const left = steps(launch, testShops).required.filter((step) => !step.done);
  const row = (step) => ({ id: step.id, title: step.title, why: step.why, label: step.signup ? "Choose" : "See how", href: "#launch" });
  const purchase = report.find((check) => check.id === "test-purchase" && !check.ready);
  const rows = [
    ...left.filter((step) => !step.signup).map(row),
    ...(purchase && (testShops ?? []).some?.((shop) => shop.cardKey === false) ? [{ id: "test-purchase", title: "Add Stripe’s test key", why: "Your test shops can’t take a practice card until it’s in.", label: "Add it", href: "#launch" }]
      : purchase ? [{ id: "test-purchase", title: "Buy something from a test shop", why: "A practice card purchase shows that checkout, emails and refunds work.", label: "Start", href: "#test-lab" }] : []),
    ...left.filter((step) => step.signup).map((step) => ({ ...row(step), why: "Invites only is the safe way to begin." })),
  ].slice(0, 3);
  // Everything left beyond these is checks to pass (reviews, practice drills, a calm week): one line for all of them.
  if (rows.length < 3 && report.some((check) => !check.ready && check.id !== "signup" && check.id !== "test-purchase")) rows.push({ id: "checks", title: "Finish the launch checklist", why: "The reviews, practice runs and calm week to have behind you before anyone can sign up.", label: "Open", href: "#launch" });
  rows.push({ id: "invite", title: "Invite your first shop", why: waiting ? `${waiting === 1 ? "One person is" : `${waiting} people are`} on the waitlist.` : "An invited shop can sign up while the doors are still closed.", label: waiting ? "See them" : "Invite", href: waiting ? "#signups" : "#invite-form" });
  return { rows, ready: report.filter((check) => check.ready).length, total: report.length };
}
