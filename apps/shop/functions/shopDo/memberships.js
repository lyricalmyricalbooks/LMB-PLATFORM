// The helper and memberships (step 5 of "the Helper does everything", 23 December 2026). Each job is the owner's own
// press through the Members page's own function (admin/helper/finishWays.ts). A member is never named back to the AI.
"use strict";
const { cleanPlan, cleanPost } = require("../shared/membershipRules");
const { refuse, text, given, same, plural, listed, money, count, yes, several } = require("./common");
const { lower, theirs, onlyOne, minor, dollars } = require("./people");

const card = (plan) => ({ tab: "memberships", button: "Open Members", prefill: {}, rows: [], ...plan });
const all = async (ctx, query) => (await ctx.get(query)).docs.map((d) => ({ ...d.data(), id: d.id }));
const plansOf = (ctx) => all(ctx, ctx.db.collection("membershipPlans").limit(50));
const LIVE = ["active", "trial", "pastDue", "ending", "paused"];
async function planFor(ctx, said) {
  const rows = await plansOf(ctx);
  return onlyOne(given(said) ? rows.filter((p) => p.id === said || lower(p.name) === lower(said)) : rows, { none: "I can't find that membership.", many: "There's more than one.", when: (p) => text(p.name, 80) });
}
const checked = (p) => { const made = cleanPlan(p); return made.problem ? refuse(made.problem) : made.plan; };
const perks = (value) => several(String(value).replace(/\n/g, ","), 120);
const percent = (v) => count(String(v).replace("%", ""), "Give the percent as a whole number.");
const each = (p) => `${dollars(p.priceMinor)} a ${p.interval}`;

async function add(ctx, request) {
  if ((await plansOf(ctx)).some((p) => lower(p.name) === lower(request.name))) refuse("You have a membership with that name already.");
  const p = checked({ name: request.name, description: request.description, perks: given(request.perks) ? perks(request.perks) : [], interval: { month: "month", monthly: "month", year: "year", yearly: "year" }[lower(request.every) || "month"], priceMinor: minor(money(request.price, "Say what it costs.")), trialDays: given(request.trial_days) ? count(request.trial_days, "Say how many days.") : 0, memberPercent: given(request.percent_off) ? percent(request.percent_off) : 0, hidden: given(request.shown) && !yes(request.shown) });
  return card({ title: `Add the membership ${p.name}`, finish: { run: "addPlan", args: { plan: p }, also: p.hidden ? [] : ["publish"] }, rows: [["Costs", each(p)], ...(p.trialDays ? [["Free at first", plural(p.trialDays, "day")]] : []), ...(p.memberPercent ? [["Off your products", `${p.memberPercent}%`]] : []), ...(p.perks.length ? [["They get", listed(p.perks, 8)]] : []), ["On your website", p.hidden ? "Not yet" : "As soon as you say yes"], ["Later", "The price can't be changed, only the rest"]] });
}
async function change(ctx, request) {
  const p = await planFor(ctx, request.plan), patch = {};
  if (given(request.price) || given(request.every)) refuse("A membership's price can't change once it's made, because members joined at it. I can make a new one and hide this one.");
  if (given(request.name)) patch.name = text(request.name, 80);
  if (given(request.description)) patch.description = text(request.description, 2000);
  if (given(request.perks)) patch.perks = perks(request.perks);
  if (given(request.trial_days)) patch.trialDays = count(request.trial_days, "Say how many days.");
  if (given(request.percent_off)) patch.memberPercent = percent(request.percent_off);
  if (given(request.shown)) patch.hidden = !yes(request.shown);
  const next = checked({ ...p, ...patch }), show = { name: ["Name", (v) => v], description: ["Words", (v) => v || "Nothing"], perks: ["They get", (v) => (v?.length ? listed(v, 8) : "Nothing listed")], trialDays: ["Free at first", (v) => (v ? plural(v, "day") : "No")], memberPercent: ["Off your products", (v) => (v ? `${v}%` : "Nothing")], hidden: ["On your website", (v) => (v ? "No" : "Yes")] };
  const defaults = { description: "", perks: [], trialDays: 0, memberPercent: 0, hidden: false }, had = (k) => p[k] ?? defaults[k];
  const touched = Object.keys(show).filter((k) => k in patch && !same(had(k), next[k]));
  if (!touched.length) refuse("Say what to change about it.");
  return card({ title: `Change the membership ${text(p.name, 80)}`, finish: { run: "changePlan", args: { id: p.id, patch: Object.fromEntries(touched.map((k) => [k, next[k]])), was: Object.fromEntries(touched.map((k) => [k, had(k)])) }, also: next.hidden === false && p.hidden ? ["publish"] : [] }, rows: touched.flatMap((k) => [[`${show[k][0]}, now`, show[k][1](had(k))], [`${show[k][0]}, after`, show[k][1](next[k])]]) });
}
async function end(ctx, request) {
  if (!given(request.member)) refuse("Say whose membership.");
  let rows = theirs((await all(ctx, ctx.db.collection("memberships").limit(5000))).filter((m) => LIVE.includes(m.state)), request.member, (m) => ({ name: m.customer?.name, email: m.customer?.email }));
  if (given(request.plan)) rows = rows.filter((m) => lower(m.plan?.name) === lower(request.plan) || m.planId === request.plan);
  const m = onlyOne(rows, { none: "I can't find a membership like that.", many: "There's more than one. Say which membership, or their email address.", when: (x) => text(x.plan?.name, 80) });
  return card({ title: `End someone's ${text(m.plan?.name, 80)} membership now`, finish: { run: "endMembership", args: { id: m.id } }, rows: [["After", "No more is taken, and their perks stop today"], ["Money already paid", "Doesn't go back by itself"]] });
}
async function post(ctx, request) {
  const plans = await plansOf(ctx), to = several(request.plans).map((said) => (plans.find((p) => p.id === said || lower(p.name) === lower(said)) || refuse("I can't find that membership.")).id), email = given(request.email) && yes(request.email);
  const made = cleanPost({ title: request.title, body: request.words, planIds: to, email });
  if (made.problem) refuse(made.problem);
  return card({ title: "Post something for your members", finish: { run: "memberPost", args: { post: made.post }, also: email ? ["publish", "send"] : ["publish"] }, rows: [["Title", made.post.title], ["It says", made.post.body], ["Who sees it", to.length ? listed(to.map((id) => text(plans.find((p) => p.id === id).name, 80))) : "Every member"], ["By email too", email ? "Yes" : "No"]] });
}
async function postDelete(ctx, request) {
  const p = onlyOne((await all(ctx, ctx.db.collection("memberPosts").limit(500))).filter((x) => x.id === request.post || lower(x.title) === lower(request.post)), { none: "I can't find that post.", many: "More than one post has that title. Delete it on the Members page." });
  return card({ title: `Delete the members' post ${text(p.title, 120)}`, finish: { run: "deleteMemberPost", args: { id: p.id }, also: ["remove"] }, rows: [["After", "It can't be brought back"]] });
}

async function facts(ctx) {
  const [plans, members, posts] = await Promise.all([plansOf(ctx), all(ctx, ctx.db.collection("memberships").limit(1000)), all(ctx, ctx.db.collection("memberPosts").limit(100))]), live = members.filter((m) => LIVE.includes(m.state));
  return { memberships: plans.map((p) => ({ id: p.id, name: text(p.name, 80), costs: each(p), members: live.filter((m) => m.planId === p.id).length, ...(p.hidden ? { hidden: true } : {}) })), "members whose card failed": live.filter((m) => m.state === "pastDue").length, "posts for members": posts.slice(0, 20).map((p) => text(p.title, 120)) };
}

const open = (ai, plan) => ({ kind: "ways", needs: "memberships", ai, plan });
module.exports = {
  needs: "memberships", actions: {}, facts,
  opens: {
    "membership.add": open("name, price, every (month or year), perks? (with commas), description?, trial_days?, percent_off? (their discount on products), shown? (no keeps it off the website): a new membership people can join", add),
    "membership.change": open("plan? (its id or name), and any of name?, description?, perks?, trial_days?, percent_off? (what its members get off), shown?: change or hide a membership", change),
    "membership.end": open("member (exactly as the owner typed it), plan?: end someone's membership now", end),
    "membership.post": open("title, words, plans? (with commas; everyone when not said), email? (yes emails it too): a post only members see", post),
    "membership.post_delete": open("post (its title): delete a members' post", postDelete),
  },
};
