// What Autopilot can do by itself (autopilot.js decides when it may, and keeps the record). One entry a job:
//
//   id, group, title, words   what it is, on the page. `group` is one of GROUPS
//   startsOn                  false for anything that charges, writes to people, closes, sends an update or changes a shop:
//                             the owner switches those on. `touches` says which of them it does
//   every                     minutes between looks; most: how many it does in one look; tooMany: more than this at once
//                             means something bigger is wrong, so it does none of them and stops
//   number                    what the owner can choose: { start, min, max, words }
//   waits, rounds             minutes before each next try; how many times the same thing is worth doing
//   once                      done is done, though it is still found (a reminder sent, and the bill still unpaid)
//   settle                    hours a done thing gets to show it helped
//   outward                   with no clear answer it is never pressed again by itself (it may have gone out)
//   quiet                     what it couldn't help is on another page already, so it adds no line to Today
//   ownRecord                 the desk it uses writes the history itself
//   find({ number, now })     -> [{ key, shopId?, name?, title, words, notNow?, ... }]. Reads only. `key` names this very
//                             trouble (with the day it began), so the same trouble next year is a new one
//   act(item, { claims, by, number, now }) -> { words, helped? }. Every one of them goes through the same desk, with the
//                             same rules, as the button on its own page
import { ControlError } from "./controlRoom.js";
import { hourIn } from "./autopilot.js";
import { PAYMENT_PROBLEM, paymentReminder } from "./today.js";
import { MORNING_RECORD } from "./morning.js";
import { reasonWords } from "./ui/disputesPage.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";
import { inviteId } from "../waitlist/invites.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const GROUPS = Object.freeze(["platform", "people", "money", "updates"]);
/** Scheduled jobs that are safe to do again by themselves: they bill nobody, delete nothing and write to no shop. */
export const SAFE_AGAIN = Object.freeze(["nightly-backups", "self-checks", "connection-check", "usage-meters", "starter-scores", "search-watch", "phone-speed", "morning-look", "bot-check"]);
/** Tried again only when the owner says so: they bill shops, write to people or close things. */
export const CAREFUL_AGAIN = Object.freeze(["closing", "dropped-apps", "every-app", "terms-notice", "running-costs", "bank-feed", "texts", "helper", "income-record", "bookkeeping", "trial-tips", "shop-checkup", "setup-clock", "drift-watch", "paid-no-order"]);
/** A job that stopped is left this long before it is tried again. */
export const JOB_REST_MS = 25 * MINUTE;
const RUN_REST_MS = 10 * MINUTE;
/** A run that stopped longer ago than this is for a person. */
const RUN_OLD_MS = 12 * HOUR;
/** An address is given this long to come back by itself. */
const ADDRESS_REST_MS = 2 * HOUR;
const OPEN_PLANS = ["trialing", "active", "past_due"];
/** How many shops are looked up in Stripe at the same time. */
const AT_ONCE = 6;

const age = (at, now) => now.getTime() - Date.parse(at ?? "");
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const nameOf = (row) => row?.pressName ?? row?.shopId ?? "";
const dayWords = (at, timeZone = "America/Toronto") => new Intl.DateTimeFormat("en-CA", { timeZone, month: "long", day: "numeric" }).format(new Date(at));
/** Monday to Friday, nine to five, where they are. */
const theirDay = (now, timeZone) => { const h = hourIn(now, timeZone); return h >= 9 && h < 17; };
const refuse = (why) => { throw new ControlError(409, why); };
const real = (row) => row && row.testShop !== true && row.closing?.stage !== "deleted";

async function inTurns(items, work) {
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, items.length) }, async () => { while (next < items.length) out.push(await work(items[next++])); }));
  return out;
}

/**
 * Everything it can do here. Each part passed in is the same desk its own page uses; a part that isn't set up leaves its
 * jobs out, so nothing on the page can't work.
 *   registry, state, repairs, selfCheck, publishPlan(shopId), applyFeatures(shopId), jobs, runJob(name), platformRuns,
 *   errorStore, errorsDesk, tickets (the support store), inbox (services/support/inbox.js), morning, freeAddress(claims, { shopId, domain }),
 *   signups, openAgain(claims, { shopId }), billing, billCare, disputes, waitlist(claims), invite(claims, { email }), invites, sendUpdate
 */
export function autopilotJobs(parts) {
  const { registry, state, repairs, selfCheck, publishPlan, applyFeatures, jobs, runJob, platformRuns, errorStore, errorsDesk, tickets, inbox, morning, freeAddress, signups, openAgain, billing, billCare, disputes, waitlist, invite, sendUpdate } = parts;
  const shopMap = async () => new Map((await registry.listShops()).map((row) => [row.shopId, row]));
  const zoneOf = (row) => row?.timeZone ?? row?.profile?.timeZone ?? null;

  const again = (names) => ({
    async find({ now }) {
      return (await jobs.jobsStatus({ now, newestOnly: true })).filter((row) => names.includes(row.name) && row.lastRun?.ok === false && !row.waitsOn && age(row.lastRun.finishedAt, now) >= JOB_REST_MS)
        .map((row) => ({ key: `${row.name}|${row.lastSuccessAt ?? "never"}`, job: row.name, title: row.words, words: `It stopped: ${row.lastRun.error ?? "no reason given"}` }));
    },
    async act(item) {
      const run = await runJob(item.job);
      if (run?.started !== undefined) { if (!run.started) throw new Error("the jobs server didn't answer"); return { words: "Started. Runs by itself says how it goes." }; }
      if (run?.ok !== true) throw new Error(run?.error ?? "it stopped again");
      return { words: "Done again, and it went well this time." };
    },
  });

  /** Open repairs of these kinds, a shop at a time, and how each is put right. */
  const repair = (kinds) => ({
    async find() {
      const shops = await shopMap();
      const groups = new Map();
      // "plan" is a shop whose plan is over: whether to close it is a person's to say (selfChecks.js).
      for (const item of await repairs.list({ status: "open" })) {
        const kind = item.check === "shop-plan" ? "plan" : item.check === "feature-rollout" ? "features" : "checks";
        if (item.check === "plan" || !shops.has(item.shopId) || !kinds.includes(kind) || !{ plan: publishPlan, features: applyFeatures, checks: selfCheck }[kind]) continue;
        const key = `${item.shopId}|${kind}`;
        groups.set(key, [...(groups.get(key) ?? []), item]);
      }
      return [...groups].map(([key, items]) => ({
        key: `${key}|${items.map((i) => i.id + (i.reopened ?? 0)).sort().join(",")}`, kind: key.split("|")[1], shopId: items[0].shopId, checks: [...new Set(items.map((i) => i.check))],
        name: nameOf(shops.get(items[0].shopId)), title: nameOf(shops.get(items[0].shopId)), words: items.map((i) => i.problem).join("; "),
      }));
    },
    async act(item) {
      if (item.kind === "plan") { await publishPlan(item.shopId); await repairs.passed(item.shopId, "shop-plan"); }
      else if (item.kind === "features") {
        const out = await applyFeatures(item.shopId);
        if (!out?.problems?.length) await repairs.passed(item.shopId, "feature-rollout");
      } else await selfCheck.check(item.shopId, { why: "autopilot" });
      const left = (await repairs.list({ status: "open" })).filter((one) => one.shopId === item.shopId && item.checks.includes(one.check));
      return left.length ? { helped: false, words: `Still there: ${left[0].problem}` } : { words: "Fixed, and it passes its checks again." };
    },
  });

  const all = [
    repairs && selfCheck && {
      id: "repairs-again", group: "platform", title: "Fix shops that need a repair", icon: "tool", startsOn: true, every: 60, most: 10, tooMany: 12, waits: [60, 360, 1440], rounds: 4, quiet: true, button: "Fix it",
      words: "Checks a shop with an open repair again, the way the nightly checks do, and closes the repair once it passes.", ...repair(["checks"]),
    },
    repairs && (publishPlan || applyFeatures) && {
      id: "new-shop-parts", group: "people", title: "Finish what a new shop is missing", icon: "gift", startsOn: false, touches: "It writes a shop’s plan to it, or turns on a feature you rolled out to every shop.", every: 60, most: 5, tooMany: 6, waits: [60, 360], rounds: 3, quiet: true, button: "Finish it",
      words: "When a new shop opened without its plan or a feature you rolled out, that part is put there.", ...repair(["plan", "features"]),
    },
    jobs && runJob && { id: "jobs-again", group: "platform", title: "Do a job that stopped again", icon: "run", startsOn: true, every: 15, most: 3, tooMany: 7, waits: [30, 120, 240], settle: 1, rounds: 4, button: "Do it again",
      words: "The nightly backups, the self-checks and the other jobs that only look are done again when one stops, instead of waiting for the next night.", ...again(SAFE_AGAIN) },
    platformRuns && {
      id: "runs-again", group: "platform", title: "Start a stopped update again, once", icon: "globe", startsOn: true, every: 15, most: 2, tooMany: 2, waits: [], outward: true, ownRecord: true, once: true, button: "Start again",
      words: "When putting Colophon itself or your test shops up to date stops part-way, it is started once more. Never an update to real shops.",
      async find({ now }) {
        const { runs, paused } = await platformRuns.view(parts.byItself);
        return runs.filter((run) => ["platform", "test-shops"].includes(run.id) && run.state === "stopped" && run.last?.id && !(paused && run.id === "test-shops"))
          .filter((run) => age(run.last.finishedAt, now) >= RUN_REST_MS && age(run.last.finishedAt, now) < RUN_OLD_MS)
          .map((run) => ({ key: `${run.id}|${run.last.id}`, run: run.id, at: run.last.finishedAt, title: run.id === "platform" ? "Colophon itself" : "Your test shops", words: `Stopped at “${run.last.title ?? "no name"}”` }));
      },
      async act(item, { claims, by, now }) {
        // The run it started can stop too: that is a new run with a new name, and starting that one again would go round for ever.
        const before = (await state.get("autopilotRestarts")) ?? {};
        if (by === "autopilot" && Date.parse(before[item.run] ?? "") > now.getTime() - RUN_OLD_MS) refuse("It was started again earlier today and stopped again, so this one is for you.");
        await state.change("autopilotRestarts", (was) => ({ ...(was ?? {}), [item.run]: now.toISOString() }));
        await platformRuns.start(claims, { id: item.run });
        return { words: "Started again." };
      },
    },
    errorsDesk && errorStore && {
      id: "errors-tidy", group: "platform", title: "Clear errors that stopped happening", icon: "alert", startsOn: true, every: 720, most: 40, tooMany: 60, quiet: true, ownRecord: true, once: true, button: "Clear",
      number: { start: 14, min: 7, max: 25, words: "days with nothing new" },
      words: "An error nobody has met for a while is marked fixed. It opens again by itself, and comes to Today, if it returns.",
      async find({ number, now }) {
        const daysAgo = (days) => new Date(now.getTime() - days * DAY).toISOString();
        // Asked by date, with room for all of them: newer errors and ones already fixed never hide a quiet open one.
        return (await errorStore.list({ since: daysAgo(30), before: daysAgo(number), limit: 2000 })).filter((row) => row.state !== "fixed")
          .map((row) => ({ key: `${row.id}|${row.lastAt}`, error: row.id, seenAt: row.lastAt, title: row.message || "An error with no words", words: `Last seen on ${dayWords(row.lastAt)}` }));
      },
      async act(item, { claims }) { await errorsDesk.setState(claims, { id: item.error, fixed: true, seenAt: item.seenAt }); return { words: "Marked fixed." }; },
    },
    jobs && runJob && { id: "money-jobs-again", group: "money", title: "Do a billing or email job that stopped again", icon: "run", startsOn: false, touches: "It can bill shops and write to owners, just as the job itself does every night.", every: 30, most: 2, tooMany: 5, waits: [60, 240], settle: 1, rounds: 3, button: "Do it again",
      words: "The nightly jobs that bill shops, close them on their dates or email their owners are done again when one stops. Each is made so nobody is billed or written to twice.", ...again(CAREFUL_AGAIN) },

    openAgain && signups && {
      id: "signup-again", group: "people", title: "Carry on making a new shop that got stuck", icon: "shops", startsOn: false, touches: "The owner gets their welcome email once the shop is ready.", every: 15, most: 3, tooMany: 4, waits: [120, 720], rounds: 3, settle: 2, button: "Try again",
      words: "A new shop that stopped part-way, after its three tries, gets three more. Without this it waits for you, and so does its owner.",
      async find({ now }) {
        return (await signups.listByStatus("waiting")).filter((row) => row.canRetry === true && row.waitingReason !== "securing-address" && !row.nextTryAt && age(row.lastTryAt ?? row.createdAt, now) >= 15 * MINUTE)
          .map((row) => ({ key: `${row.shopId}|${row.createdAt ?? ""}`, shopId: row.shopId, name: nameOf(row), title: nameOf(row), words: row.message ?? "It stopped part-way." }));
      },
      async act(item, { claims }) { await openAgain(claims, { shopId: item.shopId }); return { words: "Back in line to be made." }; },
      // In line or being made isn't made: its tries are counted until the shop is ready, or isn't asked for any more.
      async over(row) { const now_ = await signups.get(row.shopId); return !now_ || now_.status === "ready"; },
    },
    morning && {
      id: "stuck-emails", group: "people", title: "Send stuck emails again", icon: "mail", startsOn: false, touches: "Shoppers get the emails that were due to them.", every: 60, most: 5, tooMany: 5, settle: 12, ownRecord: true, button: "Send again",
      words: "When a shop’s own emails couldn’t go out, they are sent again after the morning look. One an order has moved past is never sent.",
      async find() {
        const record = await state.get(MORNING_RECORD);
        return (record?.shops ?? []).filter((shop) => shop.stuck?.n).map((shop) => ({ key: `${shop.shopId}|${record.at}`, shopId: shop.shopId, name: shop.name, title: shop.name, words: `${plural(shop.stuck.n, "email")} waiting${shop.stuck.since ? ` since ${dayWords(shop.stuck.since)}` : ""}` }));
      },
      async act(item, { claims }) { const { due } = await morning.sendAgain(claims, { shopId: item.shopId }); return { words: `${plural(due, "email")} on ${due === 1 ? "its" : "their"} way.` }; },
    },
    freeAddress && {
      id: "free-address", group: "people", title: "Lend a shop its free address", icon: "globe", startsOn: false, touches: "It changes the address on the shop’s links and emails until its own works again.", every: 30, most: 3, tooMany: 3, waits: [60, 240], button: "Use the free one",
      words: "When a shop’s own web address stops working for two hours, its links move to the free one, and move back by themselves once it works.",
      async find({ now }) {
        const out = [];
        for (const row of await registry.listShops()) {
          if (!real(row) || row.status !== "live" || row.closure || !row.mainDomain) continue;
          const main = (row.domains ?? []).find((d) => d?.name === row.mainDomain && !d.free);
          const down = main?.brokeAt;
          if (!down || main.state === "live" || age(down, now) < ADDRESS_REST_MS) continue;
          out.push({ key: `${row.shopId}|${main.name}|${down}`, shopId: row.shopId, domain: main.name, name: nameOf(row), title: nameOf(row), words: `${main.name} has been down since ${dayWords(down)}` });
        }
        return out;
      },
      async act(item, { claims }) { const { own } = await freeAddress(claims, { shopId: item.shopId, domain: item.domain }); return { words: `Now on ${own}, until ${item.domain} works again.` }; },
    },
    inbox && tickets && {
      id: "questions-close", group: "people", title: "Close questions that are settled", icon: "chat", startsOn: true, every: 360, most: 30, tooMany: 40, quiet: true, once: true, button: "Close",
      number: { start: 14, min: 3, max: 60, words: "days with no word back" },
      words: "A question you answered, with nothing more from the owner, leaves the list. Nobody is told, and it opens again if they write.",
      async find({ number, now }) {
        return (await tickets.list({ status: "answered", limit: 1000 })).filter((t) => t.messages?.at(-1)?.from === "support" && age(t.updatedAt, now) >= number * DAY)
          .map((t) => ({ key: `${t.id}|${t.messages.length}`, ticket: t.id, messages: t.messages.length, shopId: t.shopId ?? null, name: t.pressName ?? null, title: t.subject, words: `Answered on ${dayWords(t.updatedAt)}${t.pressName ? `, ${t.pressName}` : ""}` }));
      },
      async act(item, { claims }) { await inbox.close(claims, { id: item.ticket, seen: item.messages }); return { words: "Closed." }; },
    },
    waitlist && invite && {
      id: "waitlist-in", group: "people", title: "Invite people off the waiting list", icon: "people", startsOn: false, touches: "Each person gets the invitation email.", every: 60, most: 20, tooMany: 50, ownRecord: true, once: true, button: "Invite",
      number: { start: 5, min: 1, max: 50, words: "people a week" },
      words: "The people who have waited longest are invited, a few each week, in the daytime.",
      async find({ number, now }) {
        const { people } = await waitlist(parts.byItself);
        // Somebody blocked can't be invited, so they never hold a place that week.
        const waiting = people.filter((p) => !p.invited && !p.blocked && p.email).sort((a, b) => String(a.joinedAt ?? "9").localeCompare(String(b.joinedAt ?? "9")));
        // What it may still do this week. People you invited yourself count too.
        const week = (await parts.invites.recent(new Date(now.getTime() - 7 * DAY).toISOString())).length;
        // No address and no name go into the records: they can outlive the waiting list itself.
        return waiting.slice(0, Math.max(0, number - week)).map((p) => ({ key: inviteId(p.email), email: p.email, title: p.press || "Someone on the waiting list", words: p.joinedAt ? `Waiting since ${dayWords(p.joinedAt)}` : "Waiting", notNow: !theirDay(now) }));
      },
      async act(item, { claims }) { const out = await invite(claims, { email: item.email }); return { words: out.sent ? "Invited." : "They had an invitation already." }; },
    },

    billing && {
      id: "payment-reminder", group: "money", title: "Remind owners whose payment failed", icon: "mail", startsOn: false, touches: "The owner gets the same reminder email as from the button on their shop.", every: 60, most: 10, tooMany: 10, outward: true, once: true, button: "Remind them",
      number: { start: 3, min: 1, max: 14, words: "days after it failed" },
      words: "The owner is reminded in the daytime, and once more four days later if it still isn’t paid. Never within three days of a reminder you sent.",
      async find({ number, now }) {
        const out = [];
        for (const row of await registry.listShops()) {
          const bill = row.billing;
          if (!real(row) || row.closure || !PAYMENT_PROBLEM.has(bill?.status) || !bill.troubleSince) continue;
          const { canRemind, remindedAt, noBillingEmail } = paymentReminder(bill);
          const days = age(bill.troubleSince, now) / DAY;
          if (!canRemind || noBillingEmail || days < number || days > number + 21) continue;
          const nth = days >= number + 4 ? 2 : 1;
          const lately = remindedAt && age(remindedAt, now) < 3 * DAY;
          // Reminded since this one was due (by you, or by it): nothing left to do for this step.
          if (remindedAt && Date.parse(remindedAt) >= Date.parse(bill.troubleSince) + (number + (nth - 1) * 4) * DAY) continue;
          if (lately) continue;
          out.push({ key: `${row.shopId}|${bill.troubleSince}|${nth}`, shopId: row.shopId, name: nameOf(row), title: nameOf(row), words: `Hasn’t paid since ${dayWords(bill.troubleSince)}${nth === 2 ? ", second reminder" : ""}`, notNow: !theirDay(now, zoneOf(row)) });
        }
        return out;
      },
      async act(item) {
        const out = await billing.remindPayment({ shopId: item.shopId });
        if (!out.sent && !/already reminded/.test(out.why ?? "")) refuse(out.why ?? "It couldn’t be sent.");
        return { words: out.sent ? "Reminded." : "They were reminded already today." };
      },
    },
    billCare && {
      id: "closed-billed", group: "money", title: "End the plan of a shop you closed", icon: "file", startsOn: false, touches: "It ends the plan, and the shop’s 90 days to come back begin.", every: 60, most: 2, tooMany: 2, waits: [60, 240], ownRecord: true, button: "End the plan",
      words: "A shop you closed is no longer billed: its plan ends a day later. Opening it again within that day changes nothing.",
      async find({ now }) {
        return (await registry.listShops()).filter((row) => real(row) && row.closure && OPEN_PLANS.includes(row.billing?.status) && !row.billing.cancelAtPeriodEnd && age(row.closure.at, now) >= DAY)
          .map((row) => ({ key: `${row.shopId}|${row.closure.at}`, shopId: row.shopId, name: nameOf(row), title: nameOf(row), words: `Closed on ${dayWords(row.closure.at)} and still being billed` }));
      },
      async act(item, { claims }) {
        if (!(await registry.getShop(item.shopId))?.closure) refuse("The shop is open again.");
        await billCare.end(claims, { shopId: item.shopId, when: "today" });
        return { words: "Its plan has ended, so nothing more is charged." };
      },
    },
    billing?.compareWithStripe && {
      id: "plan-in-step", group: "money", title: "Keep each plan in step with Stripe", icon: "card", startsOn: false, touches: "A shop can be paused, or opened again, when Stripe says its plan changed.", every: 1440, most: 3, tooMany: 3, waits: [60, 720], button: "Take Stripe’s word",
      words: "Once a day each plan is compared with Stripe. When Stripe’s news never reached us, our record is put right.",
      async find() {
        const rows = (await registry.listShops()).filter((row) => real(row) && row.billing);
        // One plan that can't be compared never keeps the others from being looked at; when none can, Stripe is away.
        const failed = [];
        const read = await inTurns(rows, async (row) => { try { return { row, off: await billing.compareWithStripe(row.shopId) }; } catch (error) { failed.push(error); console.error(`${row.shopId}'s plan couldn't be compared: ${error?.message ?? error}`); return { row, off: null }; } });
        if (failed.length && failed.length === rows.length) throw failed[0];
        return read.filter(({ off }) => off).map(({ row, off }) => ({ key: `${row.shopId}|${off.ours}|${off.theirs}`, shopId: row.shopId, name: nameOf(row), title: nameOf(row), words: `Stripe says ${off.theirs}, our record says ${off.ours}` }));
      },
      async act(item) {
        await billing.refresh(item.shopId);
        const off = await billing.compareWithStripe(item.shopId);
        return off ? { helped: false, words: `Stripe still says ${off.theirs}.` } : { words: "Our record says the same as Stripe now." };
      },
    },
    disputes && inbox?.write && {
      id: "dispute-nudge", group: "money", title: "Remind a shop to answer its bank", icon: "shield", startsOn: false, touches: "The owner gets a note from you, and can answer it.", every: 120, most: 5, tooMany: 6, once: true, waits: [60, 240], button: "Remind them",
      number: { start: 5, min: 2, max: 10, words: "days before the last day" },
      words: "A shop that hasn’t answered its shopper’s bank is reminded while there is still time. With no answer, the bank gives the money back to the shopper.",
      async find({ number, now }) {
        const shops = await shopMap();
        return (await disputes.toAnswer()).filter((row) => real(shops.get(row.shopId)) && Date.parse(row.dueAt) - now.getTime() <= number * DAY)
          .map((row) => ({ key: `${row.id}|${row.dueAt}`, dispute: row.id, dueAt: row.dueAt, cents: row.cents, currency: row.currency, reason: row.reason, shopId: row.shopId, name: row.name, title: row.name, words: `Has to answer by ${dayWords(row.dueAt)}. ${reasonWords(row.reason)}`, notNow: !theirDay(now, zoneOf(shops.get(row.shopId))) }));
      },
      async act(item, { claims }) {
        const row = await registry.getShop(item.shopId);
        const french = shopMailLanguage(row) === "fr";
        const money = new Intl.NumberFormat(french ? "fr-CA" : "en-CA", { style: "currency", currency: item.currency || "CAD" }).format(item.cents / 100);
        const day = new Intl.DateTimeFormat(french ? "fr-CA" : "en-CA", { timeZone: zoneOf(row) ?? "America/Toronto", month: "long", day: "numeric" }).format(new Date(item.dueAt));
        const note = french
          ? { subject: `À répondre d’ici le ${day} : une banque a repris un paiement`, body: `Bonjour,\n\nLa banque d’un client a repris un paiement de ${money} fait à votre boutique. Vous pouvez répondre jusqu’au ${day}, dans votre compte de paiement, sous Litiges. Une preuve d’envoi ou vos échanges avec le client aident beaucoup.\n\nSans réponse, la banque garde l’argent pour le client. Besoin d’un coup de main ? Répondez à ce message.` }
          : { subject: `Answer by ${day}: a bank took a payment back`, body: `Hi,\n\nA shopper’s bank took back a payment of ${money} made to your shop. You can answer until ${day}, in your payments account, under Disputes. Proof that it was sent, or your messages with the shopper, help a lot.\n\nWith no answer, the bank keeps the money for the shopper. Need a hand? Just reply to this note.` };
        await inbox.write(claims, { shopId: item.shopId, ...note, requestId: `dispute-${item.key}`.replace(/[^A-Za-z0-9-]/g, "-").slice(-64) });
        return { words: "Reminded." };
      },
    },

    sendUpdate && {
      id: "send-updates", group: "updates", title: "Send updates to every shop", icon: "up", startsOn: false, touches: "Every real shop gets the update. The test shops still go first, and a shop that fails its check goes back by itself.", every: 60, most: 1, tooMany: 1, outward: true, ownRecord: true, once: true, waits: [], button: "Send it",
      number: { start: 3, min: 1, max: 14, words: "days fine on the test shops" },
      words: "An update that has been fine on your test shops goes to every shop, Monday to Thursday in the daytime, and never in a quiet week.",
      async find({ number, now }) {
        const seen = await sendUpdate.view(parts.byItself);
        // One that was taken back, or didn't go well, is a person's to send again.
        if (!seen.canSend || seen.askedBefore || !seen.test?.passed || !seen.shops || age(seen.test.at, now) < number * DAY) return [];
        const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", weekday: "short" }).format(now);
        return [{ key: seen.test.version, version: seen.test.version, title: "The newest update", words: `${plural(seen.notes.length, "change")}, on your test shops since ${dayWords(seen.test.at)}`, notNow: Boolean(seen.quiet) || ["Fri", "Sat", "Sun"].includes(day) || hourIn(now) < 9 || hourIn(now) >= 15 }];
      },
      async act(item, { claims }) { await sendUpdate.send(claims, { version: item.version }); return { words: "Asked for. The test shops go first." }; },
    },
  ];
  return all.filter(Boolean);
}
