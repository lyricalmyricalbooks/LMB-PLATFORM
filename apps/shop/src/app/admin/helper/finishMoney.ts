// What a card can finish in the shop's books (functions/shopDo/money.js): costs, bills, repeating costs, trips, drives,
// sales tax returns, stock value and an author's share, with the pages' own rules. They all live in one record, the Tax
// centre, so each card says which entries it touches and Undo puts just those back (`books` below).
import { frequencyLabel, recurringDueCharges } from "@stockroom/recurring.js";
import { fmt, roundCents as cents } from "@stockroom/money.js";
import { adminApi } from "../api";
import { getOrdersCached } from "../ordersCache";
import { currentSells } from "../sells";
import { SELLS_MAKERS_CHANGED_EVENT } from "../shopWords";
import { hasPublisherTools } from "../../../shared/shopSells";
import { salesTaxSetupOf } from "../../../shared/salesTaxSetup";
import { authorMoneyPlan, recordSettlement, undoSettlement } from "../stockroom/authorMoney";
import { type Bill, billList, billToForm, blankBill, checkBill, deleteBill, payBill, saveBill } from "../stockroom/bills";
import { distanceText, driveProblem, mileageOf, pricedDrives, removeDrive, saveDrive, type DriveForm } from "../stockroom/mileage";
import { loadMoneyRecords } from "../stockroom/moneyRecords";
import { sourcesOf, taxCenterModel } from "../stockroom/moneyReports";
import { shopSalesTax, type ShopSalesTax } from "../stockroom/salesTaxOwed";
import { inPersonTaxInUse } from "../stockroom/inPersonTax";
import { homeProvince, salesTaxReturns, withFiled, withPayment, withUnfiled, type OfficeReturn } from "../stockroom/salesTaxReturns";
import { adjustmentPreview, buildAdjustment, stockValue, withAdjustment, withDisposal, type AdjustmentForm, type AdjustmentMode } from "../stockroom/stockValue";
import type { StockroomRecords } from "../stockroom/stockroomData";
import { addBusinessExpense, baseCurrencyOf, blankExpense, checkExpense, EXPENSE_CATEGORIES, isDuplicate, type ExpenseForm } from "../stockroom/taxExpense";
import { addExpenseLines, loggable, readExpenseLines } from "../stockroom/taxExpenseLines";
import { attachReceipt, editExpense, expenseToForm, receiptsOf, removeExpense, setNoReceiptNeeded } from "../stockroom/taxLedger";
import { receiptProblem, uploadReceipt } from "../stockroom/receiptUpload";
import { heldFile, plainName } from "./heldFiles";
import { blankPending, checkPending, confirmPrefill, deletePending, pendingList, pendingToForm, savePending } from "../stockroom/taxPending";
import { taxRatesApi } from "../stockroom/taxRates";
import { blankSub, checkSub, isDuplicateSub, postDueCharges, recurringList, removeSub, saveSub, subToForm, togglePause, type SubForm } from "../stockroom/taxRecurring";
import { addRule, categoryFromRules, normalizeRuleText, removeRule, rulesOf } from "../stockroom/taxRules";
import { deleteTrip, saveTrip, tripExpenseCount, tripProblem, tripToForm, type TripForm } from "../stockroom/taxTrips";
import { SHOP_CURRENCY } from "../moneySign";
import type { FinishCheck, Finisher } from "./finish";
import { bookIn, card, dayText, GONE, load, matches, moveId, n, one, type Rec, type Row, saveBook, saveSetting, stateOf, stop, today, UNDO } from "./stockroomFind";

// ── One card, one change to the Tax centre ──
/** An entry it touches: a list or a map in the Tax centre, and the entry's id or key there. */
type Touch = [where: string, id: string | number];
type Plan = { yes: string; rows: Row[]; change: (tc: Rec) => Rec; touch: Touch[]; said: string; /** What has to be stored first, on the press only. */ first?: () => Promise<void> };
const entry = (tc: Rec, [where, id]: Touch) => (Array.isArray(tc[where]) ? tc[where].find((r: Rec) => String(r?.id) === String(id)) : tc[where]?.[id]) ?? null;
function put(tc: Rec, [where, id]: Touch, value: unknown): Rec {
  const now = tc[where];
  if (Array.isArray(now)) {
    const at = now.findIndex((r: Rec) => String(r?.id) === String(id));
    return { ...tc, [where]: value === null ? now.filter((_, i) => i !== at) : at < 0 ? [value, ...now] : now.map((r, i) => (i === at ? value : r)) };
  }
  const { [String(id)]: _gone, ...rest } = (now || {}) as Rec;
  return { ...tc, [where]: value === null ? rest : { ...rest, [String(id)]: value } };
}
const alike = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const wrote = new Map<string, { touch: Touch; was: unknown; is: unknown }[]>();

/** `plan` runs for the card and again for the press, on the records as they are then. */
function books(busy: string, plan: (args: Rec, now: { tc: Rec; records: StockroomRecords; id: string }) => Plan | Promise<Plan>, { undo = true, last = undo ? [UNDO] : [GONE] }: { undo?: boolean; last?: Row[] } = {}): Finisher {
  const work = async (args: Rec, id: string) => { const records = await load(), tc = (records.taxCenter || {}) as Rec; return plan(args, { tc, records, id }); };
  return card({
    busy,
    async check(args) { const { yes, rows } = await work(args, "card"); return { yes, rows: [...rows, ...last] }; },
    async run(args, id) {
      if (wrote.has(id)) return "It's written down already.";
      const { change, touch, said, first } = await work(args, id);
      await first?.();
      let kept: { touch: Touch; was: unknown; is: unknown }[] = [];
      await saveSetting("taxCenter", (current) => {
        const tc = (current || {}) as Rec, next = change(tc);
        kept = touch.map((t) => ({ touch: t, was: entry(tc, t), is: entry(next, t) }));
        return next;
      });
      wrote.set(id, kept);
      return said;
    },
    ...(undo ? { async undo(_args: Rec, id: string) {
      const kept = wrote.get(id);
      if (!kept) throw new Error("This page was reloaded since, so change it back under Expenses and receipts.");
      await saveSetting("taxCenter", (current) => {
        const tc = (current || {}) as Rec;
        if (kept.some(({ touch, is }) => !alike(entry(tc, touch), is))) throw new Error("It was changed since, so it stays as it is.");
        return kept.reduce((all, { touch, was }) => put(all, touch, was), tc);
      });
      return "Put back as it was.";
    } } : {}),
  });
}

const good = (r: { ok: true } | { ok: false; errors: Rec }) => { if (!r.ok) stop(String(Object.values(r.errors)[0])); };
const sorted = (tc: Rec, what: string, cat: string) => cat || categoryFromRules(tc, what, EXPENSE_CATEGORIES) || "Other";
/** The day's own rate for another currency, looked up before a save. */
const ratesFor = async (tc: Rec, items: { currency: string; date: string }[]) => {
  const far = items.filter((i) => i.currency !== baseCurrencyOf(tc));
  return far.length ? taxRatesApi.expenseRatesFor(far, tc) : undefined;
};
const inHome = (tc: Rec, amount: number, f: { currency: string; date: string }, rates?: Rec): Row[] => {
  if (!rates) return [];
  const rate = Number(rates[`${f.currency}@${f.date}`]) || 0;
  return [["In your books", rate ? `${fmt(cents(amount * rate), baseCurrencyOf(tc))}, at that day's rate` : "Filled in once the rate for that day is known"]];
};

/** The picture or PDF a card came from: shown on it, stored on the press, then put where `url()` is asked for. */
function paper(name = "") {
  let at = "";
  const file = name ? heldFile(name) : null;
  if (file) { const wrong = receiptProblem(file); if (wrong) stop(wrong); }
  const rows: Row[] = file ? [["Attached", plainName(name)]] : name ? [["Careful", "This page was reloaded, so the picture is gone. Add it again under Expenses and receipts"]] : [];
  const first = async () => { if (file) try { at = await uploadReceipt(file); } catch { throw new Error("The picture didn't upload, so nothing was written down. Check your connection."); } };
  return { file, rows, first, url: () => at };
}

// ── Costs ──
const costRows = (f: ExpenseForm, amount: number): Row[] => [["For", f.desc], ["Amount", fmt(amount, f.currency)], ["Day", dayText(f.date)], ["Kind", f.cat], ...(Number(f.taxPaid) ? [["Sales tax in it", fmt(Number(f.taxPaid), f.currency)] as Row] : []), ...(f.trip ? [["Trip", f.trip] as Row] : [])];
const tripCalled = (tc: Rec, said: string) => (said ? matches((tc.trips || []) as Rec[], said, (t) => String(t.name))[0]?.name || said : "");
const addExpense = books("Saving…", async (args, { tc, id }) => {
  const f: ExpenseForm = { ...blankExpense(args.currency || baseCurrencyOf(tc), args.day || today()), desc: args.what, cat: sorted(tc, args.what, args.cat), amount: String(args.amount), trip: tripCalled(tc, args.trip), taxPaid: args.tax ? String(args.tax) : "", capital: args.big };
  good(checkExpense(f));
  const rates = await ratesFor(tc, [f]), rowId = moveId(id), pic = paper(args.file);
  return {
    yes: `Write down ${fmt(args.amount, f.currency)}`, first: pic.first,
    rows: [...costRows(f, args.amount), ...inHome(tc, args.amount, f, rates), ...(f.capital ? [["Kept for years", "Yes"] as Row] : []), ...(isDuplicate(tc, f, args.amount) ? [["Careful", "The same cost is already written down for that day"] as Row] : pic.rows)],
    change: (now) => { const next = addBusinessExpense(now, f, args.amount, rowId, new Date(), undefined, rates); return pic.url() ? attachReceipt(next, rowId, pic.url()) : next; }, touch: [["businessExpenses", rowId]],
    said: pic.file ? "Written down, with its receipt." : "Written down. Add the receipt here when you have it.",
  };
});
const addExpenses = books("Saving…", (args, { tc, id }) => {
  const lines = readExpenseLines(args.lines.join("\n"), { taxCenter: tc, base: baseCurrencyOf(tc), today: today(), cat: "Other" }), wrong = lines.find((l) => l.problem), take = loggable(lines);
  if (wrong) stop(`"${wrong.text}": ${wrong.problem}`);
  if (!take.length) stop("Those are all written down already.");
  // A bank writes "SQ *TAPE CO" where the owner wrote "Tape": the same day and amount is worth a look.
  const twins = take.filter((l) => costsOf(tc).some((e) => e.date === l.form.date && Math.abs(Number(e.origAmount ?? e.amount) - l.amount) < 0.005)).length;
  const total = cents(take.reduce((sum, l) => sum + l.amount, 0)), first = moveId(id), base = baseCurrencyOf(tc);
  return {
    yes: `Write down ${n(take.length, "cost")}`,
    rows: [...take.slice(0, 12).map((l, i): Row => [`${i + 1}. ${l.form.desc}`, `${fmt(l.amount, base)}, ${dayText(l.form.date)}, ${l.form.cat}`]), ...(take.length > 12 ? [["And", `${take.length - 12} more`] as Row] : []), ["In all", fmt(total, base)],
      ...(take.length < lines.length ? [["Left out", `${n(lines.length - take.length, "cost")} already written down`] as Row] : []), ...(twins ? [["Careful", `${n(twins, "cost")} here ${twins === 1 ? "has" : "have"} the same day and amount as one you already have`] as Row] : [])],
    change: (now) => addExpenseLines(now, lines, first), touch: take.map((_, i): Touch => ["businessExpenses", first + i]), said: `${n(take.length, "cost")} written down.`,
  };
});

/** The cost a receipt belongs to: they said which, or the one with that amount within four days that has none. */
export async function costWaiting(amount: number, day: string): Promise<{ what: string; amount: number; day: string } | null> {
  const near = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) <= 4 * 86400000;
  const found = costsOf(((await load()).taxCenter || {}) as Rec).filter((e) => !receiptsOf(e).length && !e.receiptExempt && !e.inventoryAdjustment && Math.abs(Number(e.origAmount ?? e.amount) - amount) < 0.005 && (!day || near(String(e.date), day)));
  return found.length === 1 ? { what: String(found[0].desc), amount: Number(found[0].origAmount ?? found[0].amount), day: String(found[0].date) } : null;
}
const addReceipt = books("Saving…", ({ find, file }, { tc }) => {
  const e = cost(tc, find), pic = paper(file), had = receiptsOf(e).length;
  if (!pic.file) stop("Add the picture or PDF here with the paperclip, and I'll put it on that cost.");
  return { yes: "Put it on", rows: [["The cost", costLine(e)], ...pic.rows, ...(had ? [["It has", `${n(had, "receipt")} already, which stay`] as Row] : [])], first: pic.first, touch: [["businessExpenses", e.id]], said: "The receipt is on it.", change: (now) => attachReceipt(now, e.id, pic.url()) };
});

type Find = { what: string; amount: number | null; day: string };
const costsOf = (tc: Rec): Rec[] => (Array.isArray(tc.businessExpenses) ? tc.businessExpenses : []).filter((e: Rec) => e && !e.voided);
const costLine = (e: Rec) => `${e.desc}, ${fmt(Number(e.origAmount ?? e.amount) || 0, e.origCurrency || e.currency)}, ${dayText(String(e.date || ""))}`;
/** The cost they mean. Several with the same words: the one with that amount or day, else ask. */
function cost(tc: Rec, { what, amount, day }: Find): Rec {
  const named = matches(costsOf(tc), what, (e) => [e.desc, e.vendor].filter(Boolean).join(" "));
  const found = named.filter((e) => (amount === null || Math.abs(Number(e.origAmount ?? e.amount) - amount) < 0.005) && (!day || e.date === day));
  if (found.length === 1) return found[0];
  return stop(found.length ? `Which one: ${found.slice(0, 5).map(costLine).join("; ")}? Tell me its day or amount.` : named.length ? `I found ${named.slice(0, 3).map(costLine).join("; ")}, but not with that day or amount.` : `I can't find a cost for ${what}. A product's own costs are changed on that product.`);
}
const changeExpense = books("Saving…", async ({ find, set, tax, noReceipt }, { tc }) => {
  const e = cost(tc, find), was = expenseToForm(e), f = { ...was, ...set, ...(set.trip ? { trip: tripCalled(tc, set.trip) } : {}) };
  if (e.inventoryAdjustment) stop("That one is a change in your stock's value, so it can only be deleted.");
  const checked = checkExpense({ ...f, taxPaid: tax === null ? String(e.taxPaid || "") : String(tax) });
  good(checked);
  const amount = Number(f.amount), moved = f.amount !== was.amount || f.date !== was.date;
  const rates = moved ? await ratesFor(tc, [f]) : undefined, rate = f.currency === baseCurrencyOf(tc) ? 1 : rates ? Number(rates[`${f.currency}@${f.date}`]) || 0 : Number(e.fxRate) || 0;
  const say: Record<string, (v: Rec) => string> = { desc: (v) => v.desc, amount: (v) => fmt(Number(v.amount) || 0, v.currency), date: (v) => dayText(v.date), cat: (v) => v.cat, trip: (v) => v.trip || "None" };
  const NAMES: Record<string, string> = { desc: "For", amount: "Amount", date: "Day", cat: "Kind", trip: "Trip" };
  const rows: Row[] = Object.keys(say).filter((k) => (f as Rec)[k] !== (was as Rec)[k]).map((k) => [NAMES[k], `${say[k](was)} → ${say[k](f)}`]);
  if (tax !== null && tax !== (Number(e.taxPaid) || 0)) rows.push(["Sales tax in it", `${fmt(Number(e.taxPaid) || 0, f.currency)} → ${fmt(tax, f.currency)}`]);
  if (noReceipt !== null && noReceipt !== !!e.receiptExempt) rows.push(["Receipt", noReceipt ? "None needed" : "Needed"]);
  if (!rows.length) stop("It already says that.");
  return {
    yes: "Change it", rows: [["The cost", costLine(e)], ...rows, ...(moved ? inHome(tc, amount, f, rates) : [])], touch: [["businessExpenses", e.id]], said: "Changed.",
    change: (now) => {
      if (!entry(now, ["businessExpenses", e.id])) throw new Error("It isn't there any more.");
      let next = editExpense(now, e.id, f, amount, rate);
      if (tax !== null) next = { ...next, businessExpenses: next.businessExpenses.map((r: Rec) => { if (r.id !== e.id) return r; const { taxPaid: _was, ...rest } = r; return tax ? { ...rest, taxPaid: cents(tax) } : rest; }) };
      return noReceipt === null ? next : setNoReceiptNeeded(next, e.id, noReceipt);
    },
  };
});
const deleteExpense = books("Deleting…", ({ find }, { tc }) => {
  const e = cost(tc, find);
  if (e.fromBill) stop("That one is a bill you paid, so it stays in your books.");
  if (e.inventoryAdjustment?.physicalStockChanged) stop("Those copies were taken out of your stock too, so this one stays.");
  return { yes: "Delete it", rows: [["The cost", costLine(e)], ["Kind", e.cat], ...(e.receipt ? [["Its receipt", "Goes with it"] as Row] : [])], touch: [["businessExpenses", e.id]], said: "Deleted.", change: (now) => removeExpense(now, e.id) };
});

// ── Costs still to come ──
const noted = (tc: Rec, what: string) => one(pendingList(tc), what, (p) => String(p.desc), `You have no cost noted for ${what}.`);
const expectCost = books("Saving…", (args, { tc, id }) => {
  const f = { ...blankPending(args.currency || baseCurrencyOf(tc)), desc: args.what, cat: sorted(tc, args.what, args.cat), estAmount: args.amount ? String(args.amount) : "", expectedDate: args.day, remindOn: args.remind, note: args.note }, rowId = moveId(id);
  good(checkPending(f));
  return { yes: "Note it", rows: [["For", f.desc], ["About", args.amount ? fmt(args.amount, f.currency) : "Not known yet"], ["Expected", dayText(f.expectedDate)], ["Reminder", f.remindOn ? dayText(f.remindOn) : "None"], ["Kind", f.cat], ["Counts", "Only once it comes"]], touch: [["pendingExpenses", rowId]], said: "Noted.", change: (now) => savePending(now, f, rowId, today()) };
});
const expectedRemind = books("Saving…", ({ what, on }, { tc }) => { const p = noted(tc, what); return { yes: "Set the reminder", rows: [["For", p.desc], ["Reminder", `${p.remindOn ? dayText(p.remindOn) : "None"} → ${dayText(on)}`]], touch: [["pendingExpenses", p.id]], said: "Set.", change: (now) => savePending(now, { ...pendingToForm(p), remindOn: on }, p.id, today()) }; });
const deleteExpected = books("Deleting…", ({ what }, { tc }) => { const p = noted(tc, what); return { yes: "Delete it", rows: [["For", p.desc], ["About", p.estAmount ? fmt(p.estAmount, p.currency) : "Not known"]], touch: [["pendingExpenses", p.id]], said: "Deleted.", change: (now) => deletePending(now, p.id) }; });
const expectedCame = books("Saving…", async ({ what, amount, day }, { tc, id }) => {
  const p = noted(tc, what), f = { ...confirmPrefill(p, today()), date: day || today(), ...(amount ? { amount: String(amount) } : {}) }, rowId = moveId(id), sum = Number(f.amount);
  if (!(sum > 0)) stop("Tell me how much it was.");
  good(checkExpense(f));
  const rates = await ratesFor(tc, [f]);
  return { yes: `Write down ${fmt(sum, f.currency)}`, rows: [...costRows(f, sum), ...inHome(tc, sum, f, rates), ["The note", "Goes away"]], touch: [["businessExpenses", rowId], ["pendingExpenses", p.id]], said: "Written down.", change: (now) => addBusinessExpense(now, f, sum, rowId, new Date(), p.id, rates) };
});

// ── Repeating costs ──
const sub = (tc: Rec, what: string) => one(recurringList(tc), what, (s) => [s.desc, s.vendor].filter(Boolean).join(" "), `You have no repeating cost for ${what}.`);
const each = (f: Pick<SubForm, "amount" | "currency" | "frequency">) => `${fmt(Number(f.amount), f.currency)}, ${frequencyLabel(f.frequency).toLowerCase()}`;
const addRepeatCost = books("Saving…", (args, { tc, id }) => {
  const f: SubForm = { ...blankSub(args.currency || baseCurrencyOf(tc), args.first || today()), desc: args.what, vendor: args.who, cat: sorted(tc, `${args.what} ${args.who}`, args.cat), amount: String(args.amount), frequency: args.every, endDate: args.last }, rowId = `rec-helper-${id}`;
  good(checkSub(f));
  if (isDuplicateSub(tc, f, null)) stop(`${args.what} already repeats. Ask me to change it.`);
  const now = new Date(), due = recurringDueCharges({ ...f, id: rowId, amount: args.amount, paused: false, lastInjected: "" }, now).length;
  return {
    yes: "Add it", said: due ? `Added, with ${n(due, "charge")} already due.` : "Added. Each one is written down on its day.", touch: [["recurring", rowId]],
    rows: [["For", f.desc], ["Amount", fmt(args.amount, f.currency)], ["First one", dayText(f.startDate)], ["Last day", f.endDate ? dayText(f.endDate) : "None"], ["Kind", f.cat], ...(due ? [["Written down now", `${n(due, "charge")} already due`] as Row] : [])],
    change: (cur) => { if (entry(cur, ["recurring", rowId])) return cur; const next = saveSub(cur, f, null), list = next.recurring as Rec[]; return postDueCharges({ ...next, recurring: list.map((s, i) => (i === list.length - 1 ? { ...s, id: rowId } : s)) }, now).taxCenter; },
  };
});
/** Undo of a new repeating cost takes the charges it wrote down away with it. */
const repeatUndo: Finisher["undo"] = async (_args, id) => {
  const rowId = `rec-helper-${id}`;
  await saveSetting("taxCenter", (current) => {
    const tc = (current || {}) as Rec;
    if (!entry(tc, ["recurring", rowId])) throw new Error("It isn't there any more.");
    return { ...removeSub(tc, rowId), businessExpenses: (tc.businessExpenses || []).filter((e: Rec) => e.recurringId !== rowId) };
  });
  return "Taken away again.";
};
const changeRepeatCost = books("Saving…", ({ what, set }, { tc }) => {
  const s = sub(tc, what), was = subToForm(s), f = { ...was, ...set } as SubForm;
  good(checkSub(f));
  const say: Rec = { amount: (v: SubForm) => fmt(Number(v.amount), v.currency), frequency: (v: SubForm) => frequencyLabel(v.frequency), endDate: (v: SubForm) => (v.endDate ? dayText(v.endDate) : "None"), cat: (v: SubForm) => v.cat }, NAMES: Rec = { amount: "Each time", frequency: "How often", endDate: "Last day", cat: "Kind" };
  const rows: Row[] = Object.keys(set).filter((k) => (f as Rec)[k] !== (was as Rec)[k]).map((k) => [NAMES[k], `${say[k](was)} → ${say[k](f)}`]);
  if (!rows.length) stop("It already says that.");
  return { yes: "Change it", rows: [["For", s.desc], ...rows, ["Already written down", "Stays as it is"]], touch: [["recurring", s.id]], said: "Changed.", change: (now) => saveSub(now, f, s.id) };
});
const pauseRepeatCost = books("Saving…", ({ what, on }, { tc }) => {
  const s = sub(tc, what);
  if (!!s.paused === on) stop(on ? "It's paused already." : "It isn't paused.");
  return { yes: on ? "Pause it" : "Start it again", rows: [["For", s.desc], ["Each time", each(subToForm(s))], ["After", on ? "Nothing more is written down until you start it again" : "The months it was paused aren't added"]], touch: [["recurring", s.id]], said: on ? "Paused." : "Started again.", change: (now) => togglePause(now, s.id) };
});
const deleteRepeatCost = books("Deleting…", ({ what }, { tc }) => { const s = sub(tc, what); return { yes: "Delete it", rows: [["For", s.desc], ["Each time", each(subToForm(s))], ["Already written down", "Stays in your books"]], touch: [["recurring", s.id]], said: "Deleted.", change: (now) => removeSub(now, s.id) }; });

// ── Suppliers' bills ──
const billLine = (b: Bill) => `${b.supplier}${b.ref ? ` ${b.ref}` : ""}, ${fmt(b.amount, b.currency)}`;
function theBill(tc: Rec, { who, number }: Rec): Bill {
  const all = billList(tc), open = all.filter((b) => b.status === "open");
  const fit = (list: Bill[]) => (number ? list.filter((b) => normalizeRuleText(b.ref) === normalizeRuleText(number)) : list).filter((b) => !who || matches([b], who, (x) => `${x.supplier} ${x.desc}`).length), found = fit(open);
  if (found.length === 1) return found[0];
  return stop(found.length ? `Which one: ${found.slice(0, 5).map((b) => `${billLine(b)}, due ${dayText(b.dueDate)}`).join("; ")}?` : fit(all).length ? "That bill is already paid." : `I can't find ${number ? `bill ${number}` : `an unpaid bill from ${who}`}.`);
}
const billRows = (b: Bill): Row[] => [["From", b.supplier], ...(b.desc ? [["For", b.desc] as Row] : []), ["Amount", fmt(b.amount, b.currency)], ["Pay by", b.dueDate ? dayText(b.dueDate) : "No day given"]];
const addBill = books("Saving…", (args, { tc, id }) => {
  const pic = paper(args.file), f = { ...blankBill(args.currency || baseCurrencyOf(tc), args.day || today()), supplier: args.supplier, desc: args.what, cat: args.cat || categoryFromRules(tc, `${args.supplier} ${args.what}`, EXPENSE_CATEGORIES) || "Other", amount: String(args.amount), dueDate: args.due, ref: args.number, note: args.note }, rowId = `bill-helper-${id}`;
  good(checkBill(f));
  const twin = args.number && billList(tc).find((b) => normalizeRuleText(b.ref) === normalizeRuleText(args.number) && normalizeRuleText(b.supplier) === normalizeRuleText(args.supplier));
  if (twin) stop(`Bill ${args.number} from ${args.supplier} is already there.`);
  return { yes: "Add the bill", rows: [["From", f.supplier], ...(f.desc ? [["For", f.desc] as Row] : []), ["Amount", fmt(args.amount, f.currency)], ["Pay by", dayText(f.dueDate)], ["Kind", f.cat], ["Counts as a cost", "The day you pay it"], ...pic.rows], first: pic.first, touch: [["bills", rowId]], said: "Added. Tell me when you've paid it.", change: (now) => saveBill(now, f, args.amount, rowId, { now: Date.now(), ...(pic.url() ? { file: pic.url() } : {}) }) };
});
const billPaid = books("Saving…", async (args, { tc, id }) => {
  const b = theBill(tc, args), paidDate = args.day || today(), rates = await ratesFor(tc, [{ currency: b.currency, date: paidDate }]), expenseId = moveId(id);
  return { yes: "Mark it paid", rows: [...billRows(b), ["Paid on", dayText(paidDate)], ...inHome(tc, b.amount, { currency: b.currency, date: paidDate }, rates), ["This", "Only writes it down. It doesn't pay anyone."]], touch: [["bills", b.id], ["businessExpenses", expenseId]], said: "Marked paid, and in your costs.", change: (now) => payBill(now, b.id, { paidDate, expenseId, now: new Date(), rates }) };
});
const changeBill = books("Saving…", (args, { tc }) => {
  const b = theBill(tc, args), was = billToForm(b), f = { ...was, ...args.set };
  good(checkBill(f));
  const say: Rec = { amount: (v: Rec) => fmt(Number(v.amount), v.currency), dueDate: (v: Rec) => dayText(v.dueDate), desc: (v: Rec) => v.desc || "Nothing", note: (v: Rec) => v.note || "Nothing" }, NAMES: Rec = { amount: "Amount", dueDate: "Pay by", desc: "For", note: "Note" };
  const rows: Row[] = Object.keys(args.set).filter((k) => f[k] !== (was as Rec)[k]).map((k) => [NAMES[k], `${say[k](was)} → ${say[k](f)}`]);
  if (!rows.length) stop("It already says that.");
  return { yes: "Change it", rows: [["The bill", billLine(b)], ...rows], touch: [["bills", b.id]], said: "Changed.", change: (now) => saveBill(now, f, Number(f.amount), b.id, { now: Date.now() }) };
});
const deleteBillCard = books("Deleting…", (args, { tc }) => { const b = theBill(tc, args); return { yes: "Delete it", rows: billRows(b), touch: [["bills", b.id]], said: "Deleted.", change: (now) => deleteBill(now, b.id) }; });

// ── Trips, drives, sorting rules ──
const trips = (tc: Rec) => [...new Set([...(tc.trips || []).map((t: Rec) => String(t.name)), ...costsOf(tc).map((e) => String(e.trip || "").trim())].filter(Boolean))] as string[];
const trip = (tc: Rec, said: string) => one(trips(tc), said, (t) => t, `I can't find a trip called ${said}.`);
const tripRows = (f: TripForm, base: string): Row[] => [["Trip", f.name], ...(f.destination ? [["Where", f.destination] as Row] : []), ...(f.startDate ? [["From", dayText(f.startDate)] as Row] : []), ...(f.endDate ? [["Until", dayText(f.endDate)] as Row] : []), ...(f.purpose ? [["Why", f.purpose] as Row] : []), ...(f.budget ? [["Budget", fmt(Number(f.budget), base)] as Row] : [])];
const addTrip = books("Saving…", ({ set }, { tc, id }) => {
  const f = { ...tripToForm(tc, null), ...set } as TripForm, wrong = tripProblem(tc, null, f), rowId = moveId(id);
  if (wrong) stop(wrong);
  return { yes: "Add the trip", rows: tripRows(f, baseCurrencyOf(tc)), touch: [["trips", rowId], ["tripBudgets", f.name]], said: "Added. Say its name with a cost to put the cost under it.", change: (now) => (entry(now, ["trips", rowId]) ? now : saveTrip(now, null, f, today(), rowId).taxCenter) };
});
const changeTrip = books("Saving…", ({ trip: said, set }, { tc, id }) => {
  const name = trip(tc, said), was = tripToForm(tc, name), f = { ...was, ...set } as TripForm, wrong = tripProblem(tc, name, f), count = tripExpenseCount(tc, name);
  if (wrong) stop(wrong);
  if (alike(f, was)) stop("It already says that.");
  return { yes: "Change the trip", rows: [["Now called", name], ...tripRows(f, baseCurrencyOf(tc)), ...(f.name !== name && count ? [["Its costs", `${n(count, "cost")} move to the new name`] as Row] : []), ["To change it back", "Ask me again"]], touch: [], said: "Changed.", change: (now) => saveTrip(now, name, f, today(), moveId(id)).taxCenter };
}, { undo: false, last: [] });
const deleteTripCard = books("Deleting…", ({ trip: said }, { tc }) => { const name = trip(tc, said), count = tripExpenseCount(tc, name); return { yes: "Delete the trip", rows: [...tripRows(tripToForm(tc, name), baseCurrencyOf(tc)), ["Its costs", count ? `${n(count, "cost")} stay, with no trip` : "None"]], touch: [], said: "Deleted.", change: (now) => deleteTrip(now, name) }; }, { undo: false });
const addDrive = books("Saving…", (args, { tc, id }) => {
  const f: DriveForm = { date: args.day || today(), from: args.from, to: args.to, purpose: args.why, distance: String(args.distance), roundTrip: args.both, trip: tripCalled(tc, args.trip), stockist: "" }, wrong = driveProblem(f), rowId = `drive-helper-${id}`, unit = args.unit || mileageOf(tc).unit;
  if (wrong) stop(wrong);
  const priced = pricedDrives(saveDrive(tc, null, f, unit, rowId, today())).find((d) => d.id === rowId)!;
  return { yes: "Write it down", rows: [["To", f.to], ...(f.from ? [["From", f.from] as Row] : []), ["Day", dayText(f.date)], ["Distance", `${distanceText(priced.total, priced.unit)}${f.roundTrip ? ", there and back" : ""}`], ["Worth in your books", priced.rate ? fmt(priced.deduction, baseCurrencyOf(tc)) : "Set up your car under Drives first"]], touch: [["drives", rowId]], said: "Written down.", change: (now) => (entry(now, ["drives", rowId]) ? now : saveDrive(now, null, f, unit, rowId, today())) };
});
const deleteDrive = books("Deleting…", ({ to, day }, { tc }) => {
  const found = matches(pricedDrives(tc), to, (d) => d.to).filter((d) => !day || d.date === day);
  if (found.length !== 1) stop(found.length ? `Which one: ${found.slice(0, 5).map((d) => dayText(d.date)).join("; ")}?` : `I can't find a drive to ${to}.`);
  const d = found[0];
  return { yes: "Delete it", rows: [["To", d.to], ["Day", dayText(d.date)], ["Distance", distanceText(d.total, d.unit)]], touch: [["drives", d.id]], said: "Deleted.", change: (now) => removeDrive(now, d.id) };
});
const ruleFor = (tc: Rec, words: string) => rulesOf(tc).find((r) => normalizeRuleText(r.match) === normalizeRuleText(words));
const sortRule = books("Saving…", ({ words, cat }, { tc, id }) => {
  const was = ruleFor(tc, words), rowId = was?.id ?? `rule-helper-${id}`, made = (now: Rec) => { const r = addRule(now, { match: words, cat }, rowId, new Date().toISOString()); return "error" in r ? stop(r.error) : r.taxCenter; };
  if (was?.cat === cat) stop("That's already how they are filed.");
  made(tc);
  return { yes: "Always file it there", rows: [["Costs with", words], ["Go under", was ? `${was.cat} → ${cat}` : cat]], touch: [["expenseRules", rowId]], said: "Done. New ones go there by themselves.", change: made };
});
const deleteSortRule = books("Deleting…", ({ words }, { tc }) => { const r = ruleFor(tc, words) ?? stop(`There's no rule for ${words}.`); return { yes: "Stop filing them", rows: [["Costs with", r.match], ["Went under", r.cat]], touch: [["expenseRules", r.id]], said: "Stopped.", change: (now) => removeRule(now, r.id) }; });

// ── Sales tax returns: the owner files and pays, this writes it down ──
const SERVICES = ["hair", "wellness", "lessons", "fitness", "studio", "services"];
/** The Sales tax answers the statements need. null: it doesn't collect sales tax. */
export async function salesTaxNow(records: Pick<StockroomRecords, "taxCenter" | "itemTax">): Promise<ShopSalesTax | null> {
  const [settings, week] = await Promise.all([adminApi.getSettings() as Promise<Rec>, adminApi.getFirstWeek()]);
  return shopSalesTax(settings, SERVICES.includes(String(currentSells(week as never))), inPersonTaxInUse(settings, records.taxCenter, baseCurrencyOf(records.taxCenter as Rec), records.itemTax));
}
/** Every return the shop has, as the Tax centre lists them. null: it doesn't collect sales tax. */
export async function returnsNow(count = 8): Promise<{ all: OfficeReturn[]; currency: string } | null> {
  const [records, settings, orders, week] = await Promise.all([loadMoneyRecords(), adminApi.getSettings() as Promise<Rec>, getOrdersCached(), adminApi.getFirstWeek()]), setup = salesTaxSetupOf(settings);
  if (!setup?.registered) return null;
  const sources = sourcesOf(records), model = taxCenterModel(sources, "all");
  return { currency: model.baseCurrency, all: salesTaxReturns({ setup, home: homeProvince(settings), services: SERVICES.includes(String(currentSells(week as never))), orders: orders as Rec[], ledgerRows: model.rows, states: records.states as Rec, taxCenter: records.taxCenter as Rec, currency: model.baseCurrency, now: Date.now(), inPerson: inPersonTaxInUse(settings, records.taxCenter, model.baseCurrency, records.itemTax) }, count) };
}
const lastDay = (p: string) => { const m = /-Q(\d)/.exec(p) ? Number(p.at(-1)) * 3 : Number(p.slice(5)) || 12; return `${p.slice(0, 4)}-${String(m).padStart(2, "0")}-${new Date(Number(p.slice(0, 4)), m, 0).getDate()}`; };
const firstDay = (p: string) => `${p.slice(0, 4)}-${String(/-Q(\d)/.exec(p) ? Number(p.at(-1)) * 3 - 2 : Number(p.slice(5)) || 1).padStart(2, "0")}-01`;
/** The return they mean: for that time and office, else the oldest one that fits. */
async function taxReturn({ period, office }: Rec, fits: (r: OfficeReturn) => boolean, none: string) {
  const now = await returnsNow();
  if (!now) return stop("You don't collect sales tax yet. Set it up under Settings, Sales tax.");
  const timed = now.all.filter((r) => !period || (r.period.start <= firstDay(period) && r.period.end >= lastDay(period)) || (r.period.start >= firstDay(period) && r.period.end <= lastDay(period)));
  const theirs = office ? matches(timed, office, (r) => `${r.office.name} ${r.office.tax} ${r.office.id.replace("ca-cra", "cra")}`) : timed;
  if (!theirs.length) return stop(`I can't find a return for ${[office, period.replace("-", " ")].filter(Boolean).join(", ") || "that"}.`);
  const open = theirs.filter(fits).sort((a, b) => a.period.end.localeCompare(b.period.end)), offices = [...new Set(open.filter((r) => r.period.end === open[0]?.period.end).map((r) => r.office.name))];
  if (offices.length > 1) return stop(`Which tax office: ${offices.join(" or ")}?`);
  return { r: open[0] ?? stop(none), sum: (c: number) => fmt(c / 100, now.currency) };
}
const about = (r: OfficeReturn): Row[] => [["Tax office", r.office.name], ["Tax", r.office.tax], ["For", r.period.label]];
const taxFiled = books("Saving…", async (args) => {
  const { r, sum } = await taxReturn(args, (x) => !x.saved.filedAt && !x.period.open, "There's no finished return left to file.");
  return { yes: "Mark it filed", rows: [...about(r), [r.netCents < 0 ? "Comes back to you" : "To pay", sum(Math.abs(r.netCents))], ["Due", dayText(r.period.due)], ...(args.number ? [["Confirmation number", args.number] as Row] : []), ["This", "Only writes it down. You file it with them yourself."]], touch: [["salesTaxReturns", r.key]], said: r.netCents > 0 ? "Marked filed. Tell me when you've paid it." : "Marked filed.", change: (now) => withFiled(now, r, args.number, new Date().toISOString()) };
});
const taxUnfiled = books("Saving…", async (args) => {
  const { r } = await taxReturn(args, (x) => !!x.saved.filedAt, "That one isn't marked filed.");
  return { yes: "Mark it not filed", rows: [...about(r), ["Filed", dayText(String(r.saved.filedAt))]], touch: [["salesTaxReturns", r.key]], said: "Marked not filed.", change: (now) => withUnfiled(now, r.key) };
});
const taxPaid = books("Saving…", async (args) => {
  const owes = (x: OfficeReturn) => (x.saved.netCents ?? x.netCents) - x.paidCents, { r, sum } = await taxReturn(args, (x) => !!x.saved.filedAt && owes(x) > 0, "Nothing is waiting to be paid. Mark the return filed first."), pays = args.amount === null ? owes(r) : Math.round(args.amount * 100);
  if (pays > owes(r)) stop(`Only ${sum(owes(r))} is left to pay on that one.`);
  return { yes: `Write down ${sum(pays)} paid`, rows: [...about(r), ["Left to pay", `${sum(owes(r))} → ${sum(owes(r) - pays)}`], ["This", "Only writes it down. It doesn't pay anyone."]], touch: [["salesTaxReturns", r.key]], said: "Written down.", change: (now) => withPayment(now, r.key, pays, new Date().toISOString()) };
});

// ── What stock is worth ──
function adjusted(records: StockroomRecords, args: Rec, mode: AdjustmentMode, id: string) {
  const tc = (records.taxCenter || {}) as Rec, book = bookIn(records, args.product), item = stockValue(records.books as Rec[], records.states as Rec, sourcesOf(records).fxRateCache).items.find((i) => i.id === book.id)!;
  if (!(item.unitCost > 0)) stop(`Your records don't say what ${book.title} cost to make, so there's no value to lower.`);
  const form: AdjustmentForm = { bookId: book.id, qty: String(args.qty), nrv: String(args.worth ?? ""), date: args.day || today(), reason: args.why, evidence: args.proof, notes: "" }, built = buildAdjustment(item, mode, form, tc.businessExpenses, `iva_helper_${id}`);
  if ("error" in built) return stop(built.error);
  const off = adjustmentPreview(item, mode, form, tc.businessExpenses);
  return { tc, book, item, form, record: built.record, off };
}
const writeDown = books("Saving…", (args, { records, id }) => {
  const { tc, book, item, form, record, off } = adjusted(records, args, "valuation", id), old = costsOf(tc).find((e) => e.inventoryAdjustment?.type === "section10" && e.inventoryAdjustment.bookId === book.id && String(e.date).slice(0, 4) === form.date.slice(0, 4));
  return { yes: "Lower the value", rows: [["Product", String(book.title)], ["How many", args.qty.toLocaleString()], ["One is worth", `${fmt(item.unitCost, item.currency)} → ${fmt(args.worth, item.currency)}`], ["Cost this year", fmt(off, record.currency)], ...(old ? [["In place of", costLine(old)] as Row] : []), ["Stock", "Stays as it is"]], touch: [["businessExpenses", record.id], ...(old ? [["businessExpenses", old.id] as Touch] : [])], said: "Written down.", change: (now) => withAdjustment(now, record, "valuation") };
});
const writeOff: Finisher = card({
  busy: "Saving…",
  async check(args) { const { book, item, off, record } = adjusted(await load(), args, "disposal", "card"), on = item.publisherStockOnHand; return { yes: `Write off ${args.qty}`, rows: [["Product", String(book.title)], ["On hand", `${on} → ${on - args.qty}`], ["Cost", fmt(off, record.currency)], GONE] }; },
  async run(args, id) {
    const { book, form, record } = adjusted(await load(), args, "disposal", id);
    await saveSetting("taxCenter", (now) => withAdjustment(now as Rec, record, "disposal"));
    try { await saveBook(book.id, (s) => withDisposal(s, book, record, form)); } catch (error) { throw new Error(`The cost is written down, but the count didn't change: ${error instanceof Error ? error.message : "it couldn't be saved."}`); }
    return `${args.qty} written off and out of your stock.`;
  },
});

// ── An author's or partner's share ──
async function share({ who, title, amount }: Rec) {
  const records = await load(), titled = title || !matches(records.books, who, (b) => String(b.author || "")).length;
  const theirs = titled ? [bookIn(records, title || who)] : matches(records.books, who, (b) => String(b.author || ""));
  const all = theirs.map((book) => ({ book, plan: authorMoneyPlan(book, stateOf(records, book.id)) })), found = all.filter(({ plan }) => plan?.hasWork);
  if (!all.some(({ plan }) => plan)) stop(`No share is set for ${theirs.map((b) => b.title).join(", ")}.`);
  if (found.length !== 1) stop(found.length ? `Which title: ${found.map(({ book }) => book.title).join(" or ")}?` : "Everything is settled already.");
  const { book, plan } = found[0], cur = String(book.currency || "CAD"), owed = plan!.balance.amount;
  if (plan!.error) stop("Two settlements overlap. Undo one under Shares and royalties first.");
  if (amount !== null && Math.abs(amount - owed) >= 0.005) stop(`It comes to ${fmt(owed, cur)}, and settling up pays all of it. Is that what was paid?`);
  return { book, plan: plan!, cur };
}
const settled = new Map<string, { book: string; id: string }>();
const sharePaid: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const { book, plan, cur } = await share(args), way = plan.balance.direction;
    return { yes: "Write it down", rows: [["Who", String(book.author || "The author")], ["Title", String(book.title)], [way === "to-publisher" ? "They paid you" : "You paid them", fmt(plan.balance.amount, cur)], ["Day", dayText(args.day || today())], ["This", "Only writes it down. It doesn't pay anyone."], UNDO] } satisfies FinishCheck;
  },
  async run(args, id) {
    if (settled.has(id)) return "It's written down already.";
    const { book, plan } = await share(args);
    await saveBook(book.id, recordSettlement(book, plan.id, { date: args.day || today(), method: args.how }));
    settled.set(id, { book: book.id, id: plan.id });
    return "Written down. Everything is settled.";
  },
  async undo(_args, id) {
    const was = settled.get(id);
    if (!was) throw new Error("This page was reloaded since, so undo it under Shares and royalties.");
    await saveBook(was.book, undoSettlement(was.id));
    settled.delete(id);
    return "Put back as it was.";
  },
});

// ── What someone gets of each sale ──
const tiersOf = (book: Rec): Rec[] => (Array.isArray(book.profitTiers) ? book.profitTiers : []);
const shareWords = (tiers: Rec[], cur: string) => tiers.map((t, i) => `${Number(t.artistPct) || 0}%${tiers.length > 1 ? (Number(t.revenueUpTo) > 0 ? ` up to ${fmt(Number(t.revenueUpTo), cur)} of sales` : i ? " after that" : "") : ""}`).join(", then ") || "No share";
const shares = new Map<string, { book: string; tiers: Rec[]; author: string }>();
const putShare = (id: string, tiers: Rec[], author: string) => saveSetting("catalog", (current) => {
  const catalog = { ...((current as Rec) || {}) };
  if (!catalog[id]) stop("This item is no longer in the stockroom.");
  return { ...catalog, [id]: { ...catalog[id], profitTiers: tiers, author } };
});
const shareAsked = async ({ product, percent, maker }: { product: string; percent: number; maker: string }) => {
  const book = bookIn(await load(), product) as Rec, tiers = percent ? [{ revenueUpTo: null, artistPct: percent }] : [];
  return { book, tiers, author: maker || String(book.author || ""), cur: String(book.currency || SHOP_CURRENCY) };
};
/** A shop with no book tools gets the Shares tab with its first share (Settings › What you sell › Other people's work). */
const showShares = async () => {
  const first = await adminApi.getFirstWeek();
  if (hasPublisherTools(currentSells(first as never)) || first?.sellsMakers) return;
  await adminApi.updateFirstWeek({ sellsMakers: true });
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(SELLS_MAKERS_CHANGED_EVENT, { detail: true }));
};
const setShare: Finisher = card({
  busy: "Saving…",
  async check(args) {
    const { book, tiers, author, cur } = await shareAsked(args), was = shareWords(tiersOf(book), cur), will = shareWords(tiers, cur);
    if (tiers.length && !author) return { stop: "Who gets it? Say their name too." };
    if (was === will && author === String(book.author || "")) return { stop: "That's their share already." };
    return { yes: tiers.length ? "Set the share" : "End the share", rows: [["Product", String(book.title)], ...(author ? [["Who", author === String(book.author || "") || !book.author ? author : `${book.author} → ${author}`] as Row] : []), ["Of the sale price", `${was} → ${will}`], ["Counts for", "Every sale of it, the ones already made too"], UNDO] };
  },
  async run(args, id) {
    const { book, tiers, author } = await shareAsked(args);
    shares.set(id, { book: book.id, tiers: tiersOf(book), author: String(book.author || "") });
    await putShare(book.id, tiers, author);
    if (tiers.length) await showShares().catch(() => {});
    return tiers.length ? "Set. Shares and royalties shows what they are owed." : "Ended.";
  },
  async undo(_args, id) {
    const was = shares.get(id);
    if (!was) throw new Error("This page was reloaded since, so ask me to change it back.");
    await putShare(was.book, was.tiers, was.author);
    return "Put back as it was.";
  },
});

export const MONEY: Record<string, Finisher> = {
  addExpense, addExpenses, addReceipt, changeExpense, deleteExpense, expectCost, expectedRemind, deleteExpected, expectedCame, addRepeatCost: { ...addRepeatCost, undo: repeatUndo }, changeRepeatCost, pauseRepeatCost, deleteRepeatCost,
  addBill, billPaid, changeBill, deleteBill: deleteBillCard, addTrip, changeTrip, deleteTrip: deleteTripCard, addDrive, deleteDrive, sortRule, deleteSortRule, taxFiled, taxUnfiled, taxPaid, writeDown, writeOff, sharePaid, setShare,
};
