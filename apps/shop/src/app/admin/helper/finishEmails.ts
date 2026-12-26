// What a card can finish about the emails the shop sends by itself (functions/shopDo/emails.js). They are read as they
// are, and saved with Settings › Emails' own functions and checks. Details that change, like the order number, are shown
// and taken in square brackets, as the page names them.
import { cartOffer, isCartReminder, LONGEST_CART_WAIT } from "../../../shared/cartReminders";
import { welcomeTest } from "../../../shared/welcomeOffer";
import { emailDefaultsFor } from "../../../shared/shopSells";
import { auth } from "../../../lib/firebase";
import { adminApi } from "../api";
import { DEFAULT_SETTINGS, NEEDS_ADDRESS, OFF_UNTIL_ON, wordsFor, WORD_FIELDS, type NotificationSettings, type TemplateKey } from "../customerEmail";
import { FRENCH_DEFAULTS } from "../emailFrenchDefaults";
import { EMAIL_MOMENTS, emailLine, HELLO_WAITS, MISSED_WAITS, plainTokens, tokenLabel, whenLine } from "../emailMoments";
import { emailSenderData } from "../emailSenderApi";
import { PLACEHOLDERS, templateProblems } from "../emailTemplateChecks";
import { US_SHOP } from "../moneySign";
import { senderOf, senderProblems, withSender } from "../senderSettings";
import { currentSells } from "../sells";
import type { Finisher } from "./finish";
import { change } from "./settingChange";
import { card, showing, stop, type Rec, type Row } from "./stockroomFind";

const PAGE = "Settings, Emails";
const row = (label: string, was: string, is: string): Row => [label, was === is ? is : `${was} → ${is}`];
const NAMES = { subject: "Subject", body: "Message", buttonText: "Button", signoff: "Sign-off" } as const;

// ── Words, with [order number] where the page has {{order_id}} ──
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const known = (id: TemplateKey) => PLACEHOLDERS[id as keyof typeof PLACEHOLDERS] || [];
const ALSO: Record<string, string[]> = { items_table: ["order", "the order", "items", "products", "product", "what they bought"], order_id: ["order", "order no"], customer_name: ["name", "first name"], total_price: ["amount", "order total"], tracking_url: ["tracking"] };
export function withCodes(id: TemplateKey, text: string): string {
  return text.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}|\[([^\][\n]{1,60})\]/g, (_all, code: string, words: string) => {
    const said = plain(code || words), list = known(id);
    const hit = list.find((t) => plain(t) === said || plain(tokenLabel(t, id)) === said) || list.find((t) => ALSO[t]?.includes(said));
    return hit ? `{{${hit}}}` : stop(`This email can't fill in “${code || words}”. It can use: ${list.map((t) => `[${tokenLabel(t, id)}]`).join(", ")}.`);
  });
}
const readable = (id: TemplateKey, text: unknown) => String(text ?? "").replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_a, t: string) => `[${tokenLabel(t, id)}]`) || "Nothing";
const details = (words: Rec) => new Set(WORD_FIELDS.flatMap((k) => [...String(words[k] || "").matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g)].map((m) => m[1])));

let usual = DEFAULT_SETTINGS as NotificationSettings;
const read = async () => {
  const [saved, week] = await Promise.all([adminApi.getNotificationSettings(), adminApi.getFirstWeek()]);
  usual = emailDefaultsFor(currentSells(week as never), DEFAULT_SETTINGS);
  return saved as Rec;
};
/** An email as it goes out: the shop's own words and times over the usual ones. */
const now = (saved: Rec, id: TemplateKey): Rec => ({ ...(usual[id] as Rec), ...(saved[id] || {}) });
const isOn = (saved: Rec, id: TemplateKey) => (OFF_UNTIL_ON.has(id) ? saved[id]?.enabled === true : saved[id]?.enabled !== false);
const emails = (plan: (args: Rec, saved: Rec) => { yes: string; rows: Row[]; next: Rec; said: string } | Promise<{ yes: string; rows: Row[]; next: Rec; said: string }>) =>
  change<Rec>({ page: PAGE, read, plan, save: (next, was) => adminApi.saveNotificationSettings(next, was) });
const put = (saved: Rec, id: string, set: Rec) => ({ ...saved, [id]: { ...(saved[id] || {}), ...set } });

const emailSwitch = emails(async ({ email, on }, saved) => {
  if (isOn(saved, email) === on) return { yes: "", rows: [], next: saved, said: "" };
  const place = on && NEEDS_ADDRESS.includes(email) ? ((await adminApi.getSettings()) as Rec).location || {} : null;
  const homeless = place && !["street", "city", "state", "zip", "country"].some((k) => String(place[k] || "").trim());
  return {
    yes: on ? "Start sending it" : "Stop sending it", next: put(saved, email, { enabled: on }), said: on ? "Saved. It goes out from now on." : "Saved. Nobody gets it now.",
    rows: [row("Sent", on ? "No" : "Yes", on ? "Yes" : "No"), ["When", whenLine(email, now(saved, email))], ["Subject", readable(email, now(saved, email).subject)], ...(homeless ? [["Careful", "It waits until your shop has a postal address. Add one under Your shop"] as Row] : [])],
  };
});

const emailWords = emails(({ email, fr, usual: back, set }, saved) => {
  const french = FRENCH_DEFAULTS[email];
  if (fr && !french) stop(`“${emailLine(email).label}” is only sent in English.`);
  const language = fr ? "fr" : "en", before = wordsFor(email, { ...saved, [email]: now(saved, email) } as never, language, usual) as Rec, { ...mine } = (saved[email] || {}) as Rec, words: Rec = Object.fromEntries(Object.entries(set as Rec).map(([k, v]) => [k, withCodes(email, v)]));
  if (fr) { const { fr: old, ...rest } = mine; const own = back ? words : { ...(old || {}), ...words }; saved = { ...saved, [email]: Object.keys(own).length ? { ...rest, fr: own } : rest }; }
  else { if (back) for (const k of WORD_FIELDS) delete mine[k]; saved = { ...saved, [email]: { ...mine, ...words } }; }
  const after = wordsFor(email, { ...saved, [email]: now(saved, email) } as never, language, usual) as Rec, changed = WORD_FIELDS.filter((k) => String(before[k] || "") !== String(after[k] || ""));
  if (!changed.length) stop("It says that already.");
  const [problem] = templateProblems(email, after as never, language);
  if (problem) stop(plainTokens(problem.text, email));
  const has = details(after), gone = [...details(before)].filter((t) => !has.has(t));
  return {
    yes: back ? "Put the usual words back" : "Use these words", next: saved, said: "Saved. The next one goes out with these words.",
    rows: [...changed.flatMap((k): Row[] => (k === "body" ? [["Message now", readable(email, before.body)], ["Message after", readable(email, after.body)]] : [row(NAMES[k], readable(email, before[k]), readable(email, after[k]))])), ...(gone.length ? [["Careful", `It no longer shows: ${gone.map((t) => tokenLabel(t, email).toLowerCase()).join(", ")}`] as Row] : []), ...(french && !fr ? [["After", "The French words stay as they are"] as Row] : [])],
  };
});

const DAYS = (n: number) => (n === 1 ? "1 day" : `${n} days`);
/** The number given, when the page offers it. */
const oneOf = (value: number, list: number[], words: (n: number) => string) => (list.includes(value) ? value : stop(`It can be ${list.slice(0, -1).map(words).join(", ")} or ${words(list.at(-1)!)}.`));
const emailTiming = emails(({ email, set }, saved) => {
  const id = email as TemplateKey, was = now(saved, id), wait = set.days ?? (set.hours !== undefined ? set.hours / 24 : undefined), to: Rec = {};
  if (wait !== undefined) {
    if (id === "review_request") to.delayDays = Number.isInteger(wait) && wait >= 1 && wait <= 90 ? wait : stop("It can wait from 1 to 90 days.");
    else if (id === "still_thinking") to.delayHours = oneOf(Math.round(wait * 24), [3, 24, 72], (h) => (h === 3 ? "3 hours" : DAYS(h / 24)));
    else if (id === "first_hello") to.delayDays = oneOf(wait, HELLO_WAITS.map((o) => o.value), DAYS);
    else if (id === "missed_you") to.afterDays = oneOf(wait, MISSED_WAITS.map((o) => o.value), DAYS);
    else if (isCartReminder(id)) {
      const first = id === "abandoned_cart", hours = Math.round(wait * 24);
      to.waitHours = (first ? hours >= 1 && hours <= 23 : hours >= 24 && hours <= LONGEST_CART_WAIT && hours % 24 === 0) ? hours : stop(first ? "It can wait from 1 to 23 hours." : "It can wait from 1 to 6 days.");
    }
    else stop("It goes out when you lower a price, so there's no wait to change.");
  }
  if (set.every !== undefined) to.everyDays = id === "still_thinking" ? oneOf(set.every, [7, 30], DAYS) : id === "price_drop" ? oneOf(set.every, [30, 90], DAYS) : stop("Each person only gets this one once for each time it applies.");
  if (set.drop !== undefined) to.dropPercent = id === "price_drop" ? oneOf(set.drop, [10, 20, 30], (n) => `${n}%`) : stop("Only the email about a lower price has a smallest drop.");
  if (Object.keys(to).every((k) => was[k] === to[k])) return { yes: "", rows: [], next: saved, said: "" };
  const after = { ...was, ...to };
  return {
    yes: "Save it", next: put(saved, id, to), said: "Saved.",
    rows: [...(wait !== undefined ? [row("Goes out", whenLine(id, was), whenLine(id, after))] : []), ...(set.every !== undefined ? [row("One person at most every", DAYS(was.everyDays), DAYS(after.everyDays))] : []), ...(set.drop !== undefined ? [row("Smallest drop", `${was.dropPercent}%`, `${after.dropPercent}%`)] : []), ...(isOn(saved, id) ? [] : [["Careful", "This email is off, so it still isn't sent. Ask me to turn it on"] as Row])],
  };
});

const emailSender = change<Rec>({
  page: PAGE, read: async () => ((await adminApi.getSettings()) as Rec).communications || {},
  plan({ set }, saved) {
    const was = senderOf(saved), next = { ...was, ...set }, [problem] = Object.values(senderProblems(next));
    if (problem) stop(problem);
    return { yes: "Save it", next: withSender(saved, next), said: "Saved. Your next emails use it.", rows: [...(set.fromName !== undefined ? [row("From", was.fromName || "Your shop's name", next.fromName || "Your shop's name")] : []), ...(set.replyTo !== undefined ? [row("Replies go to", was.replyTo || "Your shop's email", next.replyTo || "Your shop's email")] : [])] };
  },
  save: (communications) => adminApi.updateSettings({ communications }),
});

const newOrder = (saved: Rec) => saved.shopAlerts?.newOrder ?? saved.new_order_admin?.enabled !== false;
const alertOn = (saved: Rec, key: string) => (key === "newOrder" ? newOrder(saved) : saved.shopAlerts?.[key] !== false);
const ownerEmail = emails(({ key, name, on }, saved) => {
  if (key === "salesTaxPermit" && !US_SHOP) stop("That one is only for shops in the United States.");
  if (alertOn(saved, key) === on) return { yes: "", rows: [], next: saved, said: "" };
  return { yes: on ? "Send it to me" : "Stop sending it", next: { ...saved, shopAlerts: { ...(saved.shopAlerts || {}), newOrder: newOrder(saved), [key]: on } }, said: on ? "Saved. You'll get it from now on." : "Saved. You won't get it now.", rows: [row(name, on ? "Off" : "On", on ? "On" : "Off")] };
});

const sent = new Set<string>();
const testEmail: Finisher = card({
  busy: "Sending…",
  async check({ email, fr }) {
    const saved = await read(), to = auth.currentUser?.email || stop("I can't tell which address is yours. Send the test from Settings, Emails.");
    if (fr && !FRENCH_DEFAULTS[email]) stop(`“${emailLine(email).label}” is only sent in English.`);
    return { yes: "Send me the test", rows: [["Goes to", `${to}, only you`], ["Subject", readable(email, (wordsFor(email, { ...saved, [email]: now(saved, email) } as never, fr ? "fr" : "en", usual) as Rec).subject)], ["Shows", "A made-up order, with your own words and look"]] };
  },
  async run({ email, fr }, id) {
    if (sent.has(id)) return "It's sent already.";
    const saved = await read(), language = fr ? "fr" : "en", { subject, body, buttonText, signoff } = wordsFor(email, { ...saved, [email]: now(saved, email) } as never, language, usual), { logoUrl, brandColor, emailTheme } = (saved.brand || {}) as Rec;
    await emailSenderData.call({ templateId: email, email: auth.currentUser?.email, template: { subject, body, buttonText, signoff }, language, brand: { logoUrl, brandColor, emailTheme }, ...(email === "abandoned_cart_step3" ? { offer: cartOffer(now(saved, email)) } : email === "welcome_offer" ? welcomeTest(now(saved, email)) : {}) });
    sent.add(id);
    return "Sent. Check your inbox, and its spam folder.";
  },
});

const showEmails = showing(async ({ email }) => {
  const saved = await read();
  if (email) {
    const it = now(saved, email), on = isOn(saved, email);
    return [["Sent", on ? "Yes" : "No"], ["When", whenLine(email, it)], ["Subject", readable(email, it.subject)], ["Message", readable(email, it.body)], ["Button", readable(email, it.buttonText)], ["Sign-off", readable(email, it.signoff)]];
  }
  const off = EMAIL_MOMENTS.flatMap((m) => m.emails).filter((e) => !isOn(saved, e.id as TemplateKey)).map((e) => e.label);
  return [...EMAIL_MOMENTS.map((m): Row => [m.title, m.emails.filter((e) => isOn(saved, e.id as TemplateKey)).map((e) => e.label).join(", ") || "None"]), ["Not sent", off.join(", ") || "None"]];
});

export const EMAILS = { emailSwitch, emailWords, emailTiming, emailSender, ownerEmail, testEmail, showEmails };
