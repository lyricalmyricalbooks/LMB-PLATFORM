// The helper and the shop as a whole (Test Press rehearsal, 23 December 2026): switching a way to sell on or off, and who
// visits the website. The switch is the one on Settings, Your shop (firstWeek/start), and the platform still decides
// which ways a shop may have. Visitors are counted in the owner's browser from the shop's own daily counts
// (admin/helper/showShop.ts), so the figures never go to the AI.
"use strict";
const { WAYS, waysAllowed, waysIn } = require("../shared/waysToSell");
const { refuse, given, yes } = require("./common");
const { lower } = require("./people");

const CALLED = [[/event|ticket/, "events"], [/class|workshop/, "classes"], [/digital|download/, "digital"], [/giving|donat|tip/, "giving"], [/member|subscri/, "memberships"], [/rent/, "rentals"]];

async function switchWay(ctx, request) {
  const said = lower(request.what), id = CALLED.find(([words]) => words.test(said))?.[1], way = WAYS.find((w) => w.id === id) || refuse("Say which one: events, classes, digital goods, donations, memberships or rentals.");
  const on = !given(request.on) || yes(request.on);
  if (!waysAllowed((await ctx.read("platform/features")).data).includes(way.id)) refuse(`${way.label} can't be switched on for your shop yet.`);
  if (waysIn((await ctx.read("firstWeek/start")).data.ways).includes(way.id) === on) refuse(`${way.label} ${/s$/.test(way.label.split(" ")[0]) ? "are" : "is"} ${on ? "on" : "off"} already.`);
  return { tab: "settings/general", title: `Switch ${on ? "on" : "off"} ${way.label.toLowerCase()}`, button: "Open Your shop", prefill: {}, rows: [["What it does", way.line]], finish: { run: "switchWay", args: { way: way.id, on } } };
}

const PERIODS = { today: ["today", "today"], week: ["7d", "the last 7 days"], month: ["30d", "the last 30 days"], this_month: ["mtd", "this month"], last_month: ["lastMonth", "last month"], quarter: ["90d", "the last 90 days"], this_year: ["ytd", "this year"], year: ["365d", "the last 12 months"] };
function visitors(_ctx, request) {
  const said = lower(request.period).replace(/\s+/g, "_").replace(/^(last|this|past)_week$/, "week").replace(/^past_/, "last_") || "month";
  const [period, words] = Object.hasOwn(PERIODS, said) ? PERIODS[said] : refuse("Say today, week, month, last month, quarter or year.");
  return { tab: "analytics", title: `Your visitors, ${words}`, button: "Open Analytics", prefill: {}, rows: [], finish: { run: "showVisitors", args: { period } } };
}

module.exports = {
  actions: {},
  opens: {
    "way.switch": { kind: "setting", ai: "what (events, classes, digital goods, donations, memberships or rentals), on? (no switches it off): switch a way of selling on or off. When the owner wants one that is off, this comes first", plan: switchWay },
    "shop.left": { ai: "show what is still left to do before the shop can open or sell: payments, products, shipping, terms and the rest. You can't see these steps yourself, so never say that all is set", plan: () => ({ tab: "overview", title: "Before your shop can open", button: "Open Home", prefill: {}, rows: [], finish: { run: "showLeft", args: {} } }) },
    "visitors.show": { ai: `period? (${Object.keys(PERIODS).join(", ")}): show how many people visited the website, where they came from, what they looked at and searched for. You don't see these figures yourself`, plan: visitors },
  },
};
