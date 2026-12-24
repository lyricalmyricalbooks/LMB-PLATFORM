// What a card can finish about the shop itself (functions/shopDo/settings.js shop.doors) and the sales tax it charges
// (functions/shopDo/taxes.js). Opening runs the same last check as the page's own button, and every tax rate comes from
// the page's own answers (shared/salesTaxSetup.ts), so a card can never open a shop that can't sell or make up a rate.
import { regionsFor } from "../../../shared/postalRegion";
import { suggestedTaxBookName } from "../../../shared/taxBooks";
import { applySalesTaxSetup, CA_PROVINCIAL, differingOwnRates, FREQUENCY_WORDS, ratesFromSetup, salesTaxSetupOf, startingSetup, US_STATE_RATES, type SalesTaxSetup, type SetupRate } from "../../../shared/salesTaxSetup";
import { taxCollectionOn } from "../../features/site/taxRate";
import { adminApi } from "../api";
import { blockedMessage, blockersBeforeOpening, UNCHECKED_MESSAGE } from "../launchCheck";
import { SHOP_COUNTRY } from "../moneySign";
import { announceShopOpened } from "../overview/firstStep";
import { appliesLabel, cleanTaxRate, taxRateProblem, type TaxRate } from "../taxRatesEdit";
import { alike, change } from "./settingChange";
import { showing, stop, type Rec, type Row } from "./stockroomFind";

const row = (label: string, was: string, is: string): Row => [label, was === is ? is : `${was} → ${is}`];
const settings = async () => (await adminApi.getSettings()) as Rec;

// ── Open, private, paused ──
type Doors = { wall: boolean; paused: boolean; message: string };
const DOOR = { open: "Open: people can look and buy", private: "Private: people see a page saying it isn't open", paused: "Paused: people can look, not buy" };
const doorOf = (d: Doors) => (d.wall ? "private" : d.paused ? "paused" : "open");
const shopDoors = change<Doors>({
  page: "Settings, Your shop",
  async read() { const s = await settings(); return { wall: s.design?.showUnderConstruction === true, paused: s.maintenance?.enabled === true, message: String(s.maintenance?.message || "") }; },
  async plan({ to, message }, now) {
    const next: Doors = to === "private" ? { ...now, wall: true } : to === "open" ? { ...now, wall: false, paused: false } : { ...now, paused: true, message: message || now.message };
    // Shoppers get in the moment the wall comes down, so what the page checks first is checked here too.
    if (now.wall && !next.wall) { const left = await blockersBeforeOpening(); if (!left) stop(UNCHECKED_MESSAGE); else if (left.length) stop(blockedMessage(left)); }
    const is = doorOf(next);
    return {
      yes: to === "open" ? "Open my shop" : to === "private" ? "Make it private" : "Pause buying", next,
      said: to === "open" ? "Your shop is open." : to === "private" ? "Your shop is private now. You can keep working in here." : next.wall ? "Saved. Buying stays paused once your shop is open." : "Buying is paused.",
      rows: [["Your shop", is === "private" && to === "paused" ? `${DOOR.private}. Buying stays paused once you open it` : `${DOOR[doorOf(now)]} → ${DOOR[is]}`], ...(next.paused ? [["Shoppers read", next.message || "That the shop is paused"] as Row] : [])],
    };
  },
  async save(next, was) {
    if (next.paused !== was.paused || next.message !== was.message) await adminApi.updateSettings({ maintenance: { ...(await settings()).maintenance, enabled: next.paused, message: next.message } });
    if (next.wall !== was.wall) { await adminApi.setUnderConstruction(next.wall); if (!next.wall) announceShopOpened(); }
  },
});

// ── Sales tax ──
const COUNTRY = SHOP_COUNTRY === "US" ? "United States" : "Canada";
const place = (code: string) => (regionsFor(COUNTRY) || []).find(([c]) => c === code)?.[1] || code;
const at = (r: Rec) => r.region || r.country;
const kindsOf = (r: Rec) => (r.kinds?.length ? appliesLabel(r.kinds[0]) : "");
const joined = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] || "");
/** "13% in Ontario; 5% in Alberta, Yukon and 3 more": the general rates, the same percent together. */
function charged(rates: SetupRate[]): string {
  const by = new Map<string, string[]>();
  for (const r of rates) if (!r.kinds?.length) by.set(r.rate, [...(by.get(r.rate) || []), at(r)]);
  return [...by].sort(([a], [b]) => Number(b) - Number(a)).map(([rate, names]) => `${rate}% in ${joined(names)}`).join("; ") || "Nothing";
}
const own = (taxes: Rec): TaxRate[] => (Array.isArray(taxes?.rates) ? taxes.rates : []).filter((r: TaxRate) => !r.auto);
const rateWords = (r: Rec) => `${r.rate}% ${at(r)}${kindsOf(r) ? `, ${kindsOf(r).toLowerCase()}` : ""}`;
function registeredFor(s: SalesTaxSetup): string {
  if (!s.registered) return "Nothing";
  if (s.country === "US") return joined((s.permits || []).map((p) => place(p.code))) || "Nothing";
  return joined(["GST/HST", ...(s.provinces || []).map((p) => `${CA_PROVINCIAL[p].name} in ${place(p)}`)]);
}
const files = (s: SalesTaxSetup) => (s.frequency === "other" ? s.frequencyOther || FREQUENCY_WORDS.other : FREQUENCY_WORDS[s.frequency || "quarterly"]);

/** Everything under Settings › Sales tax is one record, so each card reads and saves the whole of it. */
const tax = (busy: string, plan: (args: Rec, now: Rec) => { yes: string; rows: Row[]; next: Rec; said: string }) => change<Rec>({
  busy, page: "Settings, Sales tax", read: async () => (await settings()).taxes || {}, plan, save: (taxes) => adminApi.updateSettings({ taxes }),
});
const collecting = (taxes: Rec) => taxCollectionOn({ taxes });
const waits = (taxes: Rec): Row[] => (collecting(taxes) ? [] : [["Careful", "You don't charge sales tax just now, so this waits until you do"]]);

const taxSetup = tax("Saving…", ({ set }, now) => {
  const was = startingSetup({ taxes: now }, SHOP_COUNTRY), us = was.country === "US", answered = !!salesTaxSetupOf({ taxes: now });
  if (us ? set.addProvinces || set.dropProvinces || set.method || set.businessNumber !== undefined : set.addStates || set.dropStates || set.homeState) stop(us ? "Your shop is in the United States, where you collect by state." : "Your shop is in Canada, where you collect by province.");
  const next: SalesTaxSetup = { ...was, registered: set.registered ?? (set.addStates || set.addProvinces ? true : was.registered) };
  if (!next.registered && set.registered === undefined) stop("You don't charge sales tax just now. Tell me you're registered first.");
  for (const key of ["businessNumber", "method", "homeState"] as const) if (set[key] !== undefined) (next as Rec)[key] = set[key];
  if (us) {
    const add: string[] = [...(set.homeState ? [set.homeState] : []), ...(set.addStates || [])].filter((c) => !(was.permits || []).some((p) => p.code === c));
    if (add.some((c) => US_STATE_RATES[c] == null)) stop("One of those states isn't one I have a rate for.");
    next.permits = [...(was.permits || []), ...[...new Set(add)].map((code) => ({ code, frequency: "quarterly" as const }))].filter((p) => !(set.dropStates || []).includes(p.code));
    if (set.frequency) next.permits = next.permits.map((p) => ({ ...p, frequency: set.frequency }));
    if (next.registered && !next.permits.length) stop("Say which states you hold a sales tax permit for.");
  } else {
    next.provinces = [...new Set([...(was.provinces || []), ...(set.addProvinces || [])])].filter((p) => !(set.dropProvinces || []).includes(p)) as never;
    if (set.frequency) Object.assign(next, { frequency: set.frequency, frequencyOther: set.frequencyOther });
  }
  // Answers that stay the same keep the day they were given, so asking for what is there already changes nothing.
  const same = answered && alike(next, was), taxes = applySalesTaxSetup(now, next, same ? {} : { now: new Date().toISOString() });
  if (same && collecting(now) === next.registered && alike(taxes.rates, now.rates)) return { yes: "", rows: [], next: now, said: "" };
  const kept = differingOwnRates(now, next).map(({ own: r }) => r);
  return {
    yes: next.registered ? (collecting(now) ? "Save it" : "Start charging tax") : "Stop charging tax", next: taxes,
    said: next.registered ? "Saved. Your checkout charges these rates now." : "Saved. Your checkout doesn't charge sales tax now.",
    rows: [
      row("Sales tax", collecting(now) ? "On" : "Off", next.registered ? "On" : "Off"),
      ...(next.registered ? [
        row("Registered for", registeredFor(was), registeredFor(next)), ["Your checkout charges", charged(ratesFromSetup(next))] as Row,
        ...(set.businessNumber !== undefined ? [row("Tax number", was.businessNumber || "None", next.businessNumber || "None")] : []),
        ...(set.frequency ? [us ? ["You file", FREQUENCY_WORDS[set.frequency as keyof typeof FREQUENCY_WORDS]] as Row : row("You file", files(was), files(next))] : []),
        ...(set.method ? [row("Quick Method", was.method === "quick" ? "Yes" : "No", next.method === "quick" ? "Yes" : "No")] : []),
        ...(kept.length ? [["Rates you set yourself", `They stay: ${kept.map(rateWords).join("; ")}`] as Row] : []),
      ] : []),
      ["After", "Orders already made keep the tax they were charged"],
    ],
  };
});

const like = (r: Rec, args: Rec) => at(r).toLowerCase() === at(args).toLowerCase() && r.country?.toLowerCase() === args.country.toLowerCase() && String(r.kinds?.[0] || "") === args.kind;
const ratesOf = (taxes: Rec): TaxRate[] => (Array.isArray(taxes.rates) ? taxes.rates : []);
const taxRate = tax("Saving…", (args, now) => {
  const rates = ratesOf(now), i = rates.findIndex((r) => like(r, args)), was = rates[i], what = args.kind ? appliesLabel(args.kind) : "Everything without a rate of its own";
  const problem = taxRateProblem(args, rates.filter((_, k) => k !== i));
  if (problem) stop(problem);
  if (was && Number(was.rate) === Number(args.rate)) return { yes: "", rows: [], next: now, said: "" };
  const { auto: _auto, ...rest } = was || {};
  const next: TaxRate = was ? { ...(rest as TaxRate), rate: args.rate, reason: args.reason.length >= 3 ? args.reason : "Changed with the Helper" } : { ...cleanTaxRate({ ...args, bookName: suggestedTaxBookName(args as never) }), ...(args.reason.length >= 3 ? { reason: args.reason } : {}) };
  const wider = !args.region && rates.some((r) => r.country === args.country && r.region);
  return {
    yes: `Charge ${args.rate}%`, next: { ...now, rates: was ? rates.map((r, k) => (k === i ? next : r)) : [...rates, next] }, said: collecting(now) ? "Saved. Your checkout uses it now." : "Saved for when you charge sales tax.",
    rows: [["Where", at(args)], ["On", what], row("Rate", was ? `${was.rate}%` : "None of its own", `${args.rate}%`), ...(was?.auto ? [["Careful", `${was.rate}% is the usual rate there. Yours stays until you change it, even when the usual one moves`] as Row] : []), ...(wider ? [["Not changed", "Provinces and states with a rate of their own"] as Row] : []), ...(was?.auto ? [] : waits(now))],
  };
});
const deleteTaxRate = tax("Deleting…", (args, now) => {
  const rates = ratesOf(now), was = rates.find((r) => like(r, args)) || stop(`There's no ${args.kind ? `${appliesLabel(args.kind).toLowerCase()} ` : ""}rate for ${at(args)}.`), left = rates.filter((r) => r !== was);
  const falls = (args.kind ? left.find((r) => like(r, { ...args, kind: "" })) : null) || left.find((r) => like(r, { country: args.country, region: "", kind: "" }));
  return { yes: `Delete ${was.rate}%`, next: { ...now, rates: left }, said: "Deleted.", rows: [["Where", at(args)], ["On", args.kind ? appliesLabel(args.kind) : "Everything without a rate of its own"], ["It was", `${was.rate}%`], ["Then they pay", falls ? `${falls.rate}%` : "No sales tax"]] };
});

// One country a line, with a percent: "Germany 19".
const linesOf = (text: unknown) => String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
const forCountry = (line: string, name: string) => line.toLowerCase().replace(/[\s:,]*[\d.]+\s*%?$/, "") === name.toLowerCase();
const duties = tax("Saving…", ({ set }, now) => {
  const was = now.duties || {}, next: Rec = { ...was, on: set.on ?? true }, shown = (d: Rec) => (d.estimateRate ? `${d.estimateRate}%` : "No number"), one = set.one, before = one ? linesOf(was.countryRates).find((l) => forCountry(l, one.country)) : "";
  if (set.estimateRate !== undefined) next.estimateRate = set.estimateRate;
  if (one) next.countryRates = [...linesOf(was.countryRates).filter((l) => l !== before), ...(one.rate ? [`${one.country} ${one.rate}`] : [])].join("\n");
  if (String(next.countryRates || "").length > 1000) stop("There's no room for another country. Take one out first.");
  return {
    yes: next.on ? "Save it" : "Turn it off", next: { ...now, duties: next }, said: next.on ? "Saved. Buyers abroad see the note." : "Turned off.",
    rows: [row("Note for buyers abroad", was.on === true ? "On" : "Off", next.on ? "On" : "Off"), ...(set.estimateRate !== undefined ? [row("Estimate", shown(was), shown(next))] : []), ...(one ? [row(one.country, before ? `${/[\d.]+/.exec(before)?.[0]}%` : "The estimate above", one.rate ? `${one.rate}%` : "The estimate above")] : [])],
  };
});

const showTax = showing(async () => {
  const taxes = (await settings()).taxes || {}, setup = salesTaxSetupOf({ taxes }), on = collecting(taxes), all = ratesOf(taxes), special = [...new Set(all.filter((r) => r.auto && r.kinds?.length).map(kindsOf))];
  return [
    ["Sales tax", on ? "On" : "Off"], ...(setup?.registered ? [["Registered for", registeredFor(setup)] as Row] : []),
    ...(on && all.length ? [["Your checkout charges", charged(all)] as Row, ...(special.length ? [["Rates of their own", joined(special)] as Row] : [])] : []),
    ...(own(taxes).length ? [["Rates you set yourself", own(taxes).map(rateWords).join("; ")] as Row] : []), ["Note about import tax", taxes.duties?.on === true ? "On" : "Off"],
  ];
});

export const SETTINGS = { shopDoors, taxSetup, taxRate, deleteTaxRate, duties, showTax };
