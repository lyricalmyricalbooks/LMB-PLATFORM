// What a card can finish for events, rentals, donations and memberships (functions/shopDo/events.js, rentals.js,
// giving.js, memberships.js): each runs that page's own function, whose rules decide. The thing is read again first,
// so a yes is only for what is still true, and a person's name is shown only here, in the owner's browser.
import { cleanEvent, moveKinds } from "../../../shared/eventTickets";
import { type AdminEvent, type CancelAnswer, eventsAdmin, type MoveAnswer, type RefundAnswer, type TicketOrder } from "../eventsApi";
import { formatMinor } from "../giftCardsAdmin";
import { type AdminGift, givingAdmin, type GivingList } from "../givingApi";
import { type AdminPlan, type MemberPost, membersAdmin, type MembersList } from "../membersApi";
import { rentalsAdmin, type RentalsList } from "../rentalsApi";
import type { FinishCheck, Finisher } from "./finish";

type Row = [string, string];
type Bag = Record<string, unknown>;
const undoable: Row = ["You can", "Undo it"], forGood: Row = ["After", "It can't be brought back"], CHANGED: FinishCheck = { stop: "It changed in the meantime. Ask me again." };
const n = (count: number, one: string) => `${count.toLocaleString()} ${count === 1 ? one : `${one}s`}`;
const who = (p: { name?: string; email?: string }): Row => ["Who", [p.name, p.email].filter(Boolean).join(", ") || "They left no name"];
const live = (yes: boolean) => (yes ? "It's on your website." : "It's kept as a draft.");
/** Do the values the owner was shown still stand? Order of keys in a record never matters. */
const flat = (v: unknown): unknown => (Array.isArray(v) ? v.map(flat) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, flat(x)])) : v);
const stands = (now: object, was: Bag) => Object.entries(was).every(([k, v]) => JSON.stringify(flat((now as Bag)[k] ?? null)) === JSON.stringify(flat(v ?? null)));

/** Change something and put it back: the same save both ways, on the thing as it is now, only if it is as it was. */
function changer<T extends object>(read: (id: string) => Promise<T | undefined>, save: (id: string, next: T) => Promise<unknown>, blank: (was: Bag) => Bag = (was) => was): Finisher {
  const write = async (id: string, from: Bag, to: Bag, said: string) => {
    const now = await read(id);
    if (!now || !stands(now, from)) throw new Error("It changed in the meantime, so it stays as it is.");
    await save(id, { ...now, ...to });
    return said;
  };
  return {
    busy: "Saving…",
    async check({ id, was }) { const now = await read(id); return now && stands(now, was) ? { yes: "Change it", rows: [undoable] } : CHANGED; },
    run: ({ id, patch, was }) => write(id, was, patch, "Changed."),
    undo: ({ id, patch, was }) => write(id, patch, blank(was), "Put back as it was."),
  };
}

// ── Events ──
const eventNow = async (id: string) => (await eventsAdmin<{ events: AdminEvent[] }>("list")).events.find((e) => e.id === id);
const saveEvent = (id: string, event: object) => eventsAdmin("saveEvent", { event: { ...event, id } });
async function ticketsNow({ eventId, orderId }: { eventId: string; orderId: string }) {
  const { orders } = await eventsAdmin<{ orders: TicketOrder[] }>("orders", { eventId }), o = orders.find((x) => x.id === orderId);
  return o?.status === "paid" && o.tickets.length ? o : null;
}
const addEvent: Finisher = {
  busy: "Adding…",
  async check({ event }) { return (await eventNow(event.id)) ? { stop: "You have that event already." } : { yes: event.status === "live" ? "Put it on sale" : "Keep it as a draft", rows: [undoable] }; },
  async run({ event }) { await saveEvent(event.id, event); return `Added. ${live(event.status === "live")}`; },
  // Refused by the server once someone has a ticket.
  async undo({ event }) { await eventsAdmin("deleteEvent", { id: event.id }); return "Taken away again."; },
};
// A date or a link that wasn't set is empty, not missing, on the way back.
const changeEvent = changer(eventNow, (id, event) => { const made = cleanEvent(event, id); if ("problem" in made) throw new Error(made.problem); return saveEvent(id, made); }, (was) => Object.fromEntries(Object.entries(was).map(([k, v]) => [k, v ?? ""])));
const cancelEvent: Finisher = {
  busy: "Calling it off…",
  async check({ id, refund }) {
    const e = await eventNow(id);
    if (!e || e.status === "cancelled") return CHANGED;
    return { yes: e.orders && refund ? "Call it off and refund everyone" : "Call it off", rows: [["They're told", e.orders ? n(e.orders, "order") : "Nobody has tickets"], ...(e.paidMinor && refund ? [["Goes back", formatMinor(e.paidMinor)] as Row] : []), ["After", "It can't be put back on"]] };
  },
  async run({ id, refund }) {
    let back = 0, done = 0; const failed: string[] = [];
    // The server gives a few orders back at a time. A round that moves nothing on is the end, so it can't go round for ever.
    for (;;) {
      const r = await eventsAdmin<CancelAnswer>("cancelEvent", { id, money: refund, skip: failed });
      back += r.amountMinor; done += r.done; failed.push(...r.failed.map((f) => f.id));
      if (!r.left || (!r.done && !r.failed.length)) break;
    }
    return `It's called off.${done ? ` ${n(done, "order")} given back${back ? `, ${formatMinor(back)} in all` : ""}.` : ""}${failed.length ? ` ${n(failed.length, "order")} couldn't be refunded: open the event to try again.` : ""}`;
  },
};
const deleteEvent: Finisher = {
  busy: "Deleting…",
  async check({ id }) { const e = await eventNow(id); return !e ? CHANGED : e.soldTotal ? { stop: "Someone has tickets for it now. Call it off instead." } : { yes: "Delete the event", rows: [forGood] }; },
  async run({ id }) { await eventsAdmin("deleteEvent", { id }); return "Deleted."; },
};
const refundTickets: Finisher = {
  busy: "Working…",
  async check(args) {
    const o = await ticketsNow(args), { codes, money, tickets } = args;
    if (!o || o.tickets.length !== tickets || codes.some((c: string) => !o.tickets.some((t) => t.code === c))) return CHANGED;
    const left = o.chargedMinor - (o.refundedMinor || 0), all = !codes.length || codes.length === tickets;
    return { yes: !money || !left ? "Cancel the tickets" : all ? `Refund ${formatMinor(left)}` : "Refund the ticket", rows: [who(o), ["They get", "An email about it"]] };
  },
  async run({ orderId, codes, money }) { const r = await eventsAdmin<RefundAnswer>("refund", { orderId, ...(codes.length ? { codes } : {}), money }); return r.already ? "That was done already." : r.amountMinor ? `${formatMinor(r.amountMinor)} is on its way back.` : "The tickets are cancelled."; },
};
const moveTickets: Finisher = {
  busy: "Moving…",
  async check(args) {
    const [o, to] = await Promise.all([ticketsNow(args), eventNow(args.toEventId)]);
    if (!o || !to) return CHANGED;
    if (Object.values(moveKinds(o.tickets, to.tickets)).some((kind) => !kind)) return { stop: "The other event sells different tickets. Move them on the Events page, where you can pick which one they get." };
    return { yes: "Move them", rows: [who(o), ["They get", "Their tickets again, for the new event"]] };
  },
  async run({ orderId, toEventId }) {
    const r = await eventsAdmin<MoveAnswer>("moveOrder", { orderId, toEventId });
    return `Moved.${r.told ? " They have an email about it." : " They couldn't be emailed, so tell them yourself."}`;
  },
};
const resendTickets: Finisher = {
  busy: "Sending…",
  async check(args) { const o = await ticketsNow(args); return !o ? CHANGED : o.email ? { yes: "Send them again", rows: [["Goes to", o.email]] } : { stop: "They left no email address." }; },
  async run({ orderId }) { await eventsAdmin("resendTickets", { orderId }); return "Sent."; },
};
const checkAll = async ({ eventId, codes }: { eventId: string; codes: string[] }, value: boolean) => { for (const code of codes) await eventsAdmin("checkIn", { code, eventId, value }); };
const checkInTickets: Finisher = {
  busy: "Checking in…",
  async check(args) { const o = await ticketsNow(args); return !o || args.codes.some((c: string) => { const t = o.tickets.find((x) => x.code === c); return !t || !!t.usedAt === args.on; }) ? CHANGED : { yes: args.on ? "Check in" : "Take it back", rows: [who(o), undoable] }; },
  async run(args) { await checkAll(args, args.on); return args.on ? "Checked in." : "Taken back."; },
  async undo(args) { await checkAll(args, !args.on); return "Put back as it was."; },
};

// ── Rentals ──
const rentals = () => rentalsAdmin<RentalsList>("list");
const itemNow = async (id: string) => (await rentals()).items.find((i) => i.id === id);
const onRental = (say: (r: RentalsList["rentals"][number], args: any) => FinishCheck) => async (args: any): Promise<FinishCheck> => {
  const r = (await rentals()).rentals.find((x) => x.id === args.id);
  if (!r || r.status !== args.was) return CHANGED;
  const said = say(r, args);
  return said.stop === undefined ? { yes: said.yes, rows: [who(r), ...said.rows] } : said;
};
const addRental: Finisher = {
  busy: "Adding…",
  async check({ item }) { return (await itemNow(item.id)) ? { stop: "You rent that out already." } : { yes: item.status === "live" ? "Put it on your website" : "Keep it as a draft", rows: [undoable] }; },
  async run({ item }) { await rentalsAdmin("saveItem", { item }); return `Added. ${live(item.status === "live")}`; },
  async undo({ item }) { await rentalsAdmin("deleteItem", { id: item.id }); return "Taken away again."; },
};
const changeRental = changer(itemNow, (id, item) => rentalsAdmin("saveItem", { item: { ...item, id } }), (was) => Object.fromEntries(Object.entries(was).map(([k, v]) => [k, v ?? 0])));
const deleteRental: Finisher = {
  busy: "Deleting…",
  async check({ id }) { return (await itemNow(id)) ? { yes: "Delete it", rows: [forGood] } : CHANGED; },
  async run({ id }) { await rentalsAdmin("deleteItem", { id }); return "Deleted."; },
};
const rentalUnit: Finisher = {
  busy: "Marking it…",
  async check({ itemId, unit, state, was }) {
    const i = await itemNow(itemId);
    if (!i || (i.gone?.includes(unit) ? "gone" : i.repair?.includes(unit) ? "repair" : "ok") !== was) return CHANGED;
    return state === "gone" ? { yes: "Take it away for good", rows: [forGood] } : { yes: state === "repair" ? "Mark it in repair" : "Mark it as back", rows: [undoable] };
  },
  // Rentals that fit on no other one are never cancelled from here: the server refuses and the page lists them.
  async run({ itemId, unit, state, why }) { await rentalsAdmin("unitState", { itemId, unit, state, why, cancelStuck: false }); return "Marked."; },
  undoIf: ({ state }) => state !== "gone",
  async undo({ itemId, unit, was }) { await rentalsAdmin("unitState", { itemId, unit, state: was, cancelStuck: false }); return "Put back as it was."; },
};
const rentalOut: Finisher = { busy: "Marking it…", check: onRental(() => ({ yes: "It's picked up", rows: [] })), async run({ id }) { await rentalsAdmin("pickedUp", { id }); return "Marked as picked up."; } };
const rentalBack: Finisher = {
  busy: "Marking it…",
  check: onRental((r) => ({ yes: "It's back", rows: r.lateBy && r.suggestedLateMinor ? [["It's late", `Your late fee comes to ${formatMinor(r.suggestedLateMinor)}. Ask me to charge it after this.`]] : [] })),
  async run({ id }) { await rentalsAdmin("returned", { id }); return "Marked as brought back."; },
};
const cancelRental: Finisher = {
  busy: "Cancelling…",
  check: onRental((r, { refund }) => ({ yes: refund && r.chargedMinor ? `Cancel and refund ${formatMinor(r.chargedMinor - r.refundedMinor)}` : "Cancel it", rows: [["They get", "An email about it"], ["After", "It can't be put back"]] })),
  async run({ id, refund }) { await rentalsAdmin("cancel", { id, refund }); return refund ? "Cancelled. The money is on its way back." : "Cancelled."; },
};
const rentalFee: Finisher = {
  busy: "Charging…",
  check: onRental((r, { amountMinor }) => (!r.card || !r.feeRoomMinor ? { stop: "No card can be charged for this one. I can send them a link to pay instead." } : amountMinor > r.feeRoomMinor ? { stop: `At most ${formatMinor(r.feeRoomMinor)} can still be charged for this one.` } : { yes: `Charge ${formatMinor(amountMinor)}`, rows: [["The card", r.card], ["They get", "An email about it"]] })),
  async run({ id, amountMinor, reason, note }) { await rentalsAdmin("chargeFee", { id, amountMinor, reason, note, notify: true }); return `${formatMinor(amountMinor)} is charged.`; },
};
const rentalPayLink: Finisher = {
  busy: "Sending…",
  check: onRental((r) => (r.email ? { yes: "Send the link", rows: [["Goes to", r.email]] } : { stop: "They left no email address." })),
  async run({ id, amountMinor, note }) { await rentalsAdmin("payLink", { id, amountMinor, note, send: true }); return "Sent."; },
};

// ── Donations ──
const giving = () => givingAdmin<GivingList>("list");
/** A fundraiser as it was written down: the page's own list says who shows on the wall, and how many took a reward. */
const bare = (f: any) => ({ ...f, rewards: (f.rewards || []).map(({ taken: _taken, ...r }: any) => r) });
const fundNow = async (id: string) => { const f = (await giving()).fundraisers?.find((x) => x.id === id); return f && bare({ ...f, wall: f.showWall }); };
const onGift = (say: (g: AdminGift, args: any) => FinishCheck) => async (args: any): Promise<FinishCheck> => {
  const g = (await giving()).gifts.find((x) => x.id === args.id);
  if (!g) return { stop: "I can't open that one from here. Find it on the Donations page." };
  if (g.status !== "paid") return CHANGED;
  const said = say(g, args);
  return said.stop === undefined ? { yes: said.yes, rows: [who(g), ...said.rows] } : said;
};
const saveFund = (id: string, fundraiser: object, start: boolean) => givingAdmin("saveFundraiser", { ...(id ? { id } : {}), fundraiser, start });
const saveFundraiser: Finisher = {
  busy: "Saving…",
  async check({ id, start, was }) {
    if (was) { const now = await fundNow(id); if (!now || !stands(now, bare(was))) return CHANGED; }
    return { yes: start ? "Start it" : was ? "Change it" : "Keep it as a draft", rows: was && !start ? [undoable] : [] };
  },
  async run({ id, fundraiser, start, was }) { await saveFund(id, fundraiser, start); return start ? "It's running on your website." : was ? "Changed." : "Kept as a draft."; },
  undoIf: ({ was, start }) => !!was && !start,
  async undo({ id, fundraiser, was }) {
    const now = await fundNow(id);
    if (!now || !stands(now, bare(fundraiser))) throw new Error("It changed in the meantime, so it stays as it is.");
    await saveFund(id, was, false); return "Put back as it was.";
  },
};
const endFundraiser: Finisher = {
  busy: "Ending it…",
  async check({ id, state }) { return (await fundNow(id))?.status === state ? { yes: state === "draft" ? "Delete the draft" : "End it", rows: [] } : CHANGED; },
  async run({ id, state }) { await givingAdmin("endFundraiser", { id }); return state === "draft" ? "Deleted." : "It has ended. The gifts are yours."; },
};
const fundraiserUpdate: Finisher = {
  busy: "Sending…",
  async check({ id }) { const { audience } = await givingAdmin<{ audience: number }>("updateCount", { fundraiserId: id }); return audience ? { yes: `Send to ${audience === 1 ? "1 person" : `${audience.toLocaleString()} people`}`, rows: [["When", "Now. It can't be taken back once it's out."]] } : { stop: "Nobody who gave can be emailed about it." }; },
  async run({ id, subject, body }) { const { update } = await givingAdmin<{ update: { audience: number } }>("updateSend", { fundraiserId: id, subject, body }); return `It's going out to ${update.audience === 1 ? "1 person" : `${update.audience.toLocaleString()} people`}.`; },
};
const refundGift: Finisher = {
  busy: "Refunding…",
  check: onGift((g) => ({ yes: `Give back ${formatMinor(g.chargedMinor || g.amountMinor)}`, rows: g.receipt ? [["Their receipt", "Is cancelled too"]] : [] })),
  async run({ id }) { await givingAdmin("refund", { giftId: id }); return "The money is on its way back."; },
};
const thankGiver: Finisher = {
  busy: "Sending…",
  check: onGift((g) => (g.email ? { yes: "Send the thank-you", rows: [["Goes to", g.email]] } : { stop: "They left no email address." })),
  async run({ id }) { await givingAdmin("resendThanks", { giftId: id }); return "Sent."; },
};
const rewardSent: Finisher = {
  busy: "Marking it…",
  check: onGift((g, { sent }) => (!g.reward || !!g.reward.sentAt === sent ? CHANGED : { yes: sent ? "It's sent" : "It isn't sent", rows: [undoable] })),
  async run({ id, sent }) { await givingAdmin("rewardSent", { giftId: id, sent }); return "Marked."; },
  async undo({ id, sent }) { await givingAdmin("rewardSent", { giftId: id, sent: !sent }); return "Put back as it was."; },
};
const endMonthlyGift: Finisher = {
  busy: "Ending it…",
  async check({ id }) { const p = (await giving()).pledges?.find((x) => x.id === id); return !p || p.status !== "active" ? CHANGED : { yes: "End the monthly gift", rows: [who(p), ["After", "Only they can start it again"]] }; },
  async run({ id }) { await givingAdmin("endPledge", { pledgeId: id }); return "Ended."; },
};
const givingSettings: Finisher = (() => {
  const c = changer(async () => (await giving()).settings, (_id, settings) => givingAdmin("saveSettings", { settings }));
  return { ...c, busy: "Saving…" };
})();

// ── Memberships ──
const planNow = async (id: string) => (await membersAdmin<MembersList>("list")).plans.find((p) => p.id === id);
// The page's form says whether a plan can be given as a gift; the server works the gift prices out itself.
const savePlan = (id: string, plan: Partial<AdminPlan>) => membersAdmin("savePlan", { ...(id ? { id } : {}), plan: { ...plan, box: plan.box || null, gifts: !!plan.gifts?.length } });
const addPlan: Finisher = {
  busy: "Adding…",
  async check({ plan }) {
    const { ready, plans } = await membersAdmin<MembersList>("list");
    if (!ready) return { stop: "Card payments have to be connected first. Look under Settings, Payments." };
    return plans.some((p) => p.name.toLowerCase() === plan.name.toLowerCase()) ? { stop: "You have a membership with that name already." } : { yes: "Add the membership", rows: [["After", "Its price stays as it is. Everything else can change."]] };
  },
  async run({ plan }) { await savePlan("", plan); return plan.hidden ? "Added. It isn't on your website yet." : "Added. People can join."; },
};
const changePlan = changer(planNow, savePlan);
const endMembership: Finisher = {
  busy: "Ending it…",
  async check({ id }) { const m = (await membersAdmin<MembersList>("list")).members.find((x) => x.id === id); return !m || m.state === "ended" ? CHANGED : { yes: "End it now", rows: [who(m), ["To come back", "They have to join again"]] }; },
  async run({ id }) { await membersAdmin("endNow", { id }); return "Ended."; },
};
const memberPost: Finisher = {
  busy: "Posting…",
  async check({ post }) { return { yes: post.email ? "Post it and email it" : "Post it", rows: [] }; },
  async run({ post }) { await membersAdmin("savePost", { post }); return post.email ? "Posted, and on its way by email." : "Posted. Only your members see it."; },
};
const deleteMemberPost: Finisher = {
  busy: "Deleting…",
  async check({ id }) { return (await membersAdmin<{ posts: MemberPost[] }>("posts")).posts.some((p) => p.id === id) ? { yes: "Delete the post", rows: [] } : CHANGED; },
  async run({ id }) { await membersAdmin("deletePost", { id }); return "Deleted."; },
};

export const WAYS_FINISHERS: Record<string, Finisher> = {
  addEvent, changeEvent, cancelEvent, deleteEvent, refundTickets, moveTickets, resendTickets, checkInTickets,
  addRental, changeRental, deleteRental, rentalUnit, rentalOut, rentalBack, cancelRental, rentalFee, rentalPayLink,
  saveFundraiser, endFundraiser, fundraiserUpdate, refundGift, thankGiver, rewardSent, endMonthlyGift, givingSettings,
  addPlan, changePlan, endMembership, memberPost, deleteMemberPost,
};
