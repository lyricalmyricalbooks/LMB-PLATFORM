// The helper and donations (step 5 of "the Helper does everything", 23 December 2026). Each job is the owner's own press
// through the Donations page's own function (admin/helper/finishWays.ts). A giver is never named back to the AI, and a
// charity's number and receipts stay the owner's to fill in.
"use strict";
const { cleanFundraiser, fundraiserState } = require("../shared/fundraiserRules");
const { cleanGivingSettings } = require("../shared/givingRules");
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, same, listed, money, day, yes, several, dayWords } = require("./common");
const { lower, theirs, onlyOne, onDay, minor, dollars } = require("./people");

const card = (plan) => ({ tab: "giving", button: "Open Donations", prefill: {}, rows: [], ...plan });
const all = async (ctx, query) => (await ctx.get(query)).docs.map((d) => ({ ...d.data(), id: d.id }));
const person = (g) => ({ name: g.customer?.name, email: g.customer?.email });
const fundsOf = async (ctx) => (await all(ctx, ctx.db.collection("fundraisers").limit(200))).map((f) => ({ ...f, state: fundraiserState(f, shopDate(ctx.now)) }));
const checked = (ctx, f) => { const made = cleanFundraiser(f, shopDate(ctx.now), f.rewards || []); return made.problem ? refuse(made.problem) : made; };

async function fundFor(ctx, said, states) {
  const rows = (await fundsOf(ctx)).filter((f) => states.includes(f.state));
  return onlyOne(given(said) ? rows.filter((f) => f.id === said || lower(f.title) === lower(said)) : rows, { none: "I can't find that fundraiser.", many: "There's more than one.", when: (f) => text(f.title, 80) });
}
const detail = (f) => [["Goal", dollars(f.goalMinor)], ["Last day", dayWords(f.endsOn)], ...(f.story ? [["The story", f.story]] : [])];
const oneLive = async (ctx, start, id = "") => { if (start && (await fundsOf(ctx)).some((f) => f.state === "live" && f.id !== id)) refuse("A fundraiser is running already. End that one first."); };

async function add(ctx, request) {
  const start = !given(request.start) || yes(request.start);
  await oneLive(ctx, start);
  const f = checked(ctx, { title: request.name, story: request.story, goalMinor: minor(money(request.goal, "Say how much you want to raise.")), endsOn: day(request.until) || refuse("Say the last day."), wall: !given(request.wall) || yes(request.wall), rewards: [] });
  return card({ title: `Start the fundraiser ${f.title}`.replace(/^Start/, start ? "Start" : "Write"), finish: { run: "saveFundraiser", args: { id: "", fundraiser: f, start, was: null }, also: start ? ["publish"] : [] }, rows: [...detail(f), ["On your website", start ? "As soon as you say yes" : "Not yet"]] });
}
async function change(ctx, request) {
  const f = await fundFor(ctx, request.fundraiser, ["draft", "live"]), start = f.state === "draft" && given(request.start) && yes(request.start);
  await oneLive(ctx, start, f.id);
  const pick = ({ title, story = "", goalMinor, endsOn, wall = true, rewards = [] }) => ({ title, story, goalMinor, endsOn, wall, rewards }), was = pick(f);
  const next = checked(ctx, { ...was, ...(given(request.name) ? { title: request.name } : {}), ...(given(request.story) ? { story: request.story } : {}), ...(given(request.goal) ? { goalMinor: minor(money(request.goal)) } : {}), ...(given(request.until) ? { endsOn: day(request.until) } : {}), ...(given(request.wall) ? { wall: yes(request.wall) } : {}) });
  const show = { title: ["Name", (v) => v], story: ["The story", (v) => v || "Nothing"], goalMinor: ["Goal", dollars], endsOn: ["Last day", dayWords], wall: ["Shows who gave", (v) => (v ? "Yes" : "No")] };
  const rows = Object.entries(show).filter(([k]) => !same(was[k], next[k])).flatMap(([k, [label, words]]) => [[`${label}, now`, words(was[k])], [`${label}, after`, words(next[k])]]);
  if (!rows.length && !start) refuse("Say what to change about it.");
  return card({ title: `${start ? "Start" : "Change"} the fundraiser ${text(f.title, 80)}`, finish: { run: "saveFundraiser", args: { id: f.id, fundraiser: next, start, was }, also: start ? ["publish"] : [] }, rows: [...rows, ...(start ? [["On your website", "As soon as you say yes"]] : [])] });
}
async function end(ctx, request) {
  const f = await fundFor(ctx, request.fundraiser, ["draft", "live"]);
  return card({ title: `${f.state === "draft" ? "Delete" : "End"} the fundraiser ${text(f.title, 80)}`, finish: { run: "endFundraiser", args: { id: f.id, state: f.state }, also: f.state === "draft" ? ["remove"] : [] }, rows: [["The gifts", f.state === "draft" ? "It never ran, so there are none" : "Stay yours"], ["After", f.state === "draft" ? "It can't be brought back" : "It can't be started again"]] });
}
async function update(ctx, request) {
  const f = await fundFor(ctx, request.fundraiser, ["live", "ended"]), subject = text(request.subject, 150), body = text(request.words, 10000);
  if (!subject || !body) refuse("Tell me what the update should say.");
  return card({ title: `Send an update to everyone who gave to ${text(f.title, 80)}`, finish: { run: "fundraiserUpdate", args: { id: f.id, subject, body }, also: ["send"] }, rows: [["Subject", subject], ["It says", body]] });
}

async function giftFor(ctx, request, keep = () => true) {
  if (!given(request.giver)) refuse("Say who gave it.");
  let rows = theirs((await all(ctx, ctx.db.collection("gifts").where("status", "==", "paid").limit(3000))).filter(keep), request.giver, person);
  if (given(request.amount)) rows = rows.filter((g) => g.amountMinor === minor(money(request.amount)));
  if (given(request.day)) rows = rows.filter((g) => onDay(g.paidAt || g.createdAt) === day(request.day));
  return onlyOne(rows, { none: "I can't find a gift like that.", many: "They gave more than once.", when: (g) => `${dollars(g.amountMinor)} on ${dayWords(onDay(g.paidAt || g.createdAt))}` });
}
const gift = (g) => [["The gift", `${dollars(g.amountMinor)} on ${dayWords(onDay(g.paidAt || g.createdAt))}`]];
async function refund(ctx, request) {
  const g = await giftFor(ctx, request);
  return card({ title: `Give back a gift of ${dollars(g.amountMinor)}`, finish: { run: "refundGift", args: { id: g.id }, also: ["refund"] }, rows: [...gift(g), ["Goes back", `${dollars(g.chargedMinor || g.amountMinor)}, to the way they paid`]] });
}
async function thanks(ctx, request) {
  const g = await giftFor(ctx, request);
  return card({ title: "Send a thank-you for a gift again", finish: { run: "thankGiver", args: { id: g.id }, also: ["send"] }, rows: gift(g) });
}
async function reward(ctx, request) {
  const sent = !given(request.sent) || yes(request.sent), g = await giftFor(ctx, request, (x) => x.reward && !!x.reward.sentAt !== sent);
  return card({ title: `Mark a reward as ${sent ? "sent" : "not sent"}`, finish: { run: "rewardSent", args: { id: g.id, sent } }, rows: [["The reward", text(g.reward.title, 120)], ...gift(g)] });
}
async function endMonthly(ctx, request) {
  if (!given(request.giver)) refuse("Say whose monthly gift.");
  let rows = theirs(await all(ctx, ctx.db.collection("givingPledges").where("status", "==", "active").limit(2000)), request.giver, person);
  if (given(request.amount)) rows = rows.filter((p) => p.amountMinor === minor(money(request.amount)));
  const p = onlyOne(rows, { none: "I can't find a monthly gift from them.", many: "They have more than one monthly gift. Say how much the one to stop is.", when: (x) => dollars(x.amountMinor) });
  return card({ title: `End a monthly gift of ${dollars(p.amountMinor)}`, finish: { run: "endMonthlyGift", args: { id: p.id } }, rows: [["Gifts already given", "Stay yours"], ["After", "No more is taken from their card"]] });
}
async function page(ctx, request) {
  const { data } = await ctx.read("givingSettings/main"), now = cleanGivingSettings(data), patch = {};
  if (given(request.amounts)) patch.amounts = several(request.amounts).map((v) => minor(money(v)));
  if (given(request.other_amount)) patch.otherAmount = yes(request.other_amount);
  if (given(request.cover_fee)) patch.coverFee = yes(request.cover_fee);
  if (given(request.honour)) patch.honour = yes(request.honour);
  if (given(request.thanks)) patch.thanks = text(request.thanks, 1000);
  if (given(request.checkout_tip)) patch.checkoutTip = yes(request.checkout_tip);
  if (given(request.yearly_summary)) patch.yearlySummary = yes(request.yearly_summary);
  const next = cleanGivingSettings({ ...now, ...patch }), onOff = (v) => (v ? "On" : "Off");
  const show = { amounts: ["Amounts to pick from", (v) => listed(v.map((n) => dollars(n)), 8) || "None"], otherAmount: ["Any other amount", onOff], coverFee: ["Givers can cover the card fee", onOff], honour: ["In honour of someone", onOff], thanks: ["Your thank-you", (v) => v || "The usual words"], checkoutTip: ["Tips at the checkout", onOff], yearlySummary: ["A yearly summary for givers", onOff] };
  const touched = Object.keys(show).filter((k) => !same(now[k], next[k]));
  if (!touched.length) refuse(Object.keys(patch).length ? "It's that way already." : "Say what to change about donations.");
  const of = (from) => Object.fromEntries(touched.map((k) => [k, from[k]]));
  return card({ title: "Change how people can give", finish: { run: "givingSettings", args: { patch: of(next), was: of(now) } }, rows: touched.flatMap((k) => [[`${show[k][0]}, now`, show[k][1](now[k])], [`${show[k][0]}, after`, show[k][1](next[k])]]) });
}

async function facts(ctx) {
  const [funds, gifts] = await Promise.all([fundsOf(ctx), all(ctx, ctx.db.collection("gifts").where("status", "==", "paid").limit(500))]), month = shopDate(ctx.now).slice(0, 7);
  const sum = (rows) => rows.reduce((total, g) => total + (g.amountMinor || 0), 0) / 100;
  return { fundraisers: funds.slice(0, 10).map((f) => { const given_ = gifts.filter((g) => g.fundraiserId === f.id); return { id: f.id, name: text(f.title, 80), goal: f.goalMinor / 100, raised: sum(given_), gifts: given_.length, "last day": f.endsOn, state: f.state }; }), donations: { ...(gifts.length === 500 ? { note: "Counted from 500 gifts only. The Donations page has them all." } : {}), gifts: gifts.length, given: sum(gifts), "given this month": sum(gifts.filter((g) => onDay(g.paidAt || g.createdAt).startsWith(month))) } };
}

const GIFT = "giver (exactly as the owner typed it), amount?, day?";
const open = (ai, plan) => ({ kind: "ways", needs: "giving", ai, plan });
module.exports = {
  needs: "giving", actions: {}, facts,
  opens: {
    "fundraiser.add": open("name, goal (an amount), until (the last day), story?, wall? (no hides who gave), start? (no keeps it a draft): a new fundraiser", add),
    "fundraiser.change": open("fundraiser?, and any of name?, story?, goal?, until?, wall?, start? (yes starts a draft): change a fundraiser", change),
    "fundraiser.end": open("fundraiser?: end a fundraiser now", end),
    "fundraiser.update": open("fundraiser?, subject, words: email everyone who gave how it's going", update),
    "gift.refund": open(`${GIFT}: give a donation back`, refund),
    "gift.thank": open(`${GIFT}: email the thank-you for a donation again`, thanks),
    "gift.reward_sent": open(`${GIFT}, sent? (no takes it back): mark a giver's reward as sent`, reward),
    "gift.end_monthly": open("giver, amount?: stop someone's monthly donation", endMonthly),
    "giving.settings": open("any of amounts? (with commas), other_amount?, cover_fee?, honour?, thanks? (words), checkout_tip?, yearly_summary? (each yes or no): how people can give", page),
  },
};
