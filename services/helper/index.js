// The shop helper (agentic layer, step 1): the one door to the AI for every Colophon shop. The shop's own server asks
// here (apps/shop/functions/shopHelper.js), proving who it is with its service key as for email and texts, and this
// file decides whether the call may happen at all, makes it, and counts what it cost.
//
// A call happens only when every one of these holds:
//   - the control room offers the helper to the shop ("Shop helper" rollout) and hasn't paused it;
//   - the owner switched it on;
//   - the shop isn't paused or closed, and no bill of theirs is unpaid;
//   - the month's cost so far, plus the most this call could cost, is inside the shop's monthly limit (and inside
//     TRIAL_LIMIT_CENTS during the free trial);
//   - and inside the ceiling for all shops together.
//
// The most a call could cost is held back before it is made and swapped for what it really cost afterwards, so calls
// made at the same moment can't run past a limit together. Records, in the platform project (never the words asked):
//
//   helperShops/{shopId}            { shopId, on, limitCents, changedAt }
//   helperMonths/{shopId}_{month}   { shopId, month, micros, free, holds, calls, failed, seconds, warned, updatedAt }
//   helperMonths/all_{month}        { shopId: "", month, micros, savedMicros, byModel, room, holds, calls, failed, seconds }
//                                   (`failed`: calls no model answered; `seconds`: second opinions asked for;
//                                   `savedMicros`: repeated-text savings; `byModel`: per-model calls/failed/micros/savedMicros/totalMs;
//                                   `room`: the control room's own part)
//
// `micros` are millionths of a US dollar (what Google charges in); `free` is the part used during a free trial, which is
// never billed. Limits are in the shop's own money.
//
// The shop door: POST /api/helper/shop, body { op, args }.
//   helper.status                 { available, on, limitCents, usedCents, currency, trial, stopped,
//                                   offForAll (true, with available false: Colophon switched AI off for every shop),
//                                   history: [{ month, billedCents, freeCents }] (earlier months with any use) }
//   helper.set { on?, limitCents? }  the same, after the change
//   helper.ask { request, second? }  { ok: true, data, model, proven } | { ok: false, code, message }
//                                   `second` asks the backup only: another opinion on an answer the shop doubts.
//                                   `proven` says whether that model passed the repeat test (scores.js).
import { randomUUID } from "node:crypto";
import { serviceKeyMatches } from "../email/http.js";
import { SignupError } from "../../signup/signup.js";
import { monthWords } from "../billing/runningCost.js";
import { readHelperConfig } from "./config.js";
import { googleModel } from "./models.js";
import { BadRequest, cleanRequest } from "./request.js";
import { SCORES, proven } from "./scores.js";

export { googleModel };

export const DEFAULT_LIMIT_CENTS = 500;
export const MAX_LIMIT_CENTS = 10_000;
export const TRIAL_LIMIT_CENTS = 100;
/** CA$10 a month for every shop together (Julian, 24 December 2026; it was CA$50). Google pauses its AI at the same amount. */
export const DEFAULT_CEILING_CENTS = 1_000;
export const WARN_AT = 0.8;
export const CEILING_RECORD = "helperSettings";
/** A shop's server waits 30 seconds, so the two models share a little less than that. */
const FIRST_TIMEOUT_MS = 17_000;
const BACKUP_TIMEOUT_MS = 10_000;
/** A model asked alone (a PDF, a second opinion, the first one resting) has the whole wait to itself. */
const ONLY_TIMEOUT_MS = FIRST_TIMEOUT_MS + BACKUP_TIMEOUT_MS;
/** A hold older than this belongs to a call that ended without being settled, so it no longer counts. */
const HOLD_MS = 5 * 60_000;
const SETTLE_TRIES = 3;
/** A first model that fails this many times in a row is left alone for a while, so nobody waits for it each time. */
const FAILS_TO_REST = 3;
const REST_MS = 2 * 60_000;
/**
 * The most the model can read in one call. A PDF is charged by the page and its pages can't be counted from its size,
 * so a call with one holds for all of this.
 */
const MAX_INPUT_TOKENS = 1_048_576;
/** Wrong answers one shop can send in a month, and how many the control room lists. */
const MISSES_A_MONTH = 50;
const MISSES_SHOWN = 200;

/** A month's counts after one more call. */
const tally = (record, data, second = false) => ({ calls: record.calls + (data ? 1 : 0), failed: (record.failed ?? 0) + (data ? 0 : 1), seconds: (record.seconds ?? 0) + (second ? 1 : 0) });

/** Per-model month counts merged immutably, so transaction retries and in-memory stores never mutate prior records. */
function mergeByModel(existing, delta) {
  const next = {};
  for (const [name, stats] of Object.entries(existing ?? {})) {
    if (!stats || typeof stats !== "object") continue;
    next[name] = {
      calls: Number(stats.calls) || 0,
      failed: Number(stats.failed) || 0,
      micros: Number(stats.micros) || 0,
      savedMicros: Number(stats.savedMicros) || 0,
      totalMs: Number(stats.totalMs) || 0,
    };
  }
  for (const [name, add] of Object.entries(delta ?? {})) {
    if (!add || typeof add !== "object") continue;
    const prev = next[name] ?? { calls: 0, failed: 0, micros: 0, savedMicros: 0, totalMs: 0 };
    next[name] = {
      calls: prev.calls + (Number(add.calls) || 0),
      failed: prev.failed + (Number(add.failed) || 0),
      micros: prev.micros + (Number(add.micros) || 0),
      savedMicros: prev.savedMicros + (Number(add.savedMicros) || 0),
      totalMs: prev.totalMs + (Number(add.totalMs) || 0),
    };
  }
  return next;
}

const monthOf = (date) => date.toISOString().slice(0, 7);
const header = (headers, name) => {
  const found = Object.entries(headers ?? {}).find(([key]) => key.toLowerCase() === name);
  return typeof found?.[1] === "string" ? found[1] : "";
};

const currencyOf = (row) => (String(row?.billing?.currency ?? "").toUpperCase() === "USD" ? "USD" : "CAD");
/** Why this shop's helper must wait whatever the owner chose, or "". */
function stopReason(row) {
  if (row?.status === "abandoned" || ["paused", "closed"].includes(row?.billing?.access)) return "paused";
  if (row?.billing?.status === "past_due" || row?.billing?.status === "unpaid") return "unpaid";
  return "";
}
const WORDS = Object.freeze({
  unavailable: "The shop helper isn't open for your shop yet.",
  "off-for-all": "The Helper is off for every shop on Colophon right now. Nothing was changed. It comes back by itself.",
  off: "The shop helper is switched off. Turn it on under Settings, then try again.",
  paused: "This shop is paused, so the shop helper is waiting.",
  unpaid: "The shop helper is waiting until your last bill is paid.",
  limit: "This month's limit for the shop helper is used up. It starts again next month, or raise the limit under Settings.",
  ceiling: "The shop helper is taking a short rest across Colophon. Try again later.",
  busy: "The shop helper couldn't answer just now, so nothing was changed. Try again in a minute.",
});
const no = (code) => ({ ok: false, code, message: WORDS[code] });

/** Stored month records: helperShops and helperMonths in the platform project (clients/firestore.js). */
export function firestoreHelperStore(firestore) {
  const month = (shopId, m) => `helperMonths/${shopId || "all"}_${m}`;
  const blank = (shopId, m) => ({ shopId, month: m, micros: 0, holds: [], calls: 0 });
  return {
    getShop: (shopId) => firestore.get(`helperShops/${shopId}`),
    setShop: (shopId, record) => firestore.set(`helperShops/${shopId}`, record),
    getMonth: async (shopId, m) => (await firestore.get(month(shopId, m))) ?? blank(shopId, m),
    /** Reads the shop's month and everyone's together and writes what `change` returns ({ shop, all, result }). */
    update: (shopId, m, change) => firestore.transaction(async (tx) => {
      const shop = (await tx.get(month(shopId, m))) ?? blank(shopId, m);
      const all = (await tx.get(month("", m))) ?? blank("", m);
      const next = change(shop, all);
      if (next.shop) tx.set(month(shopId, m), next.shop);
      if (next.all) tx.set(month("", m), next.all);
      return next.result;
    }),
    /** Wrong answers shops told us about: words only, never which shop. */
    addMiss: (record) => firestore.set(`helperMisses/${record.id}`, record),
    async doneMiss(id, at) {
      const record = await firestore.get(`helperMisses/${id}`);
      if (record) await firestore.set(`helperMisses/${id}`, { ...record, done: true, doneAt: at });
      return Boolean(record);
    },
    async openMisses(limit) {
      const rows = await firestore.query("helperMisses", { where: [["done", "==", false]], limit });
      return rows.map((row) => row.data);
    },
    async listMonth(m) {
      const rows = await firestore.query("helperMonths", { where: [["month", "==", m]], limit: 20000 });
      return rows.map((row) => row.data).filter((row) => row.shopId);
    },
  };
}

export function createHelper({ env = process.env, registry, store, ask: model, offered = null, paused = null, platformState = null, warn = null, ownAi = null, scores = SCORES, now = () => new Date() } = {}) {
  if (!registry?.getShop) throw new Error("The shop helper needs the shop registry");
  if (!store?.getShop || !store?.update || !store?.listMonth) throw new Error("The shop helper needs its records");
  if (typeof model !== "function") throw new Error("The shop helper needs a model to ask");
  const config = readHelperConfig(env);

  /** `cachedTokens`: the part of `inTokens` Google charged at its lower price for repeated text. */
  const costMicros = (model, inTokens, outTokens, cachedTokens = 0) => {
    const price = config.prices[model];
    const cached = Math.min(Math.max(cachedTokens, 0), inTokens);
    return Math.ceil((inTokens - cached) * price.in + cached * price.cached + outTokens * price.out);
  };
  /** Millionths of a US dollar saved by the lower price on repeated text. */
  const savedMicrosOf = (model, inTokens, cachedTokens = 0) => {
    const price = config.prices[model];
    const cached = Math.min(Math.max(cachedTokens, 0), inTokens);
    return Math.round(cached * Math.max(0, price.in - price.cached));
  };
  /** The models to try, first to last. PDFs go straight to the backup: the first one can't read them. */
  const modelsFor = (clean, second) => [...new Set(clean.pdfs || second ? [config.backup] : [config.model, config.backup])];
  /** The most the call could cost: every model it may try, each reading and writing all it can, nothing at the lower price. */
  const mostFor = (clean, reads, second) => modelsFor(clean, second).reduce((total, model) => total + costMicros(model, reads, clean.body.generationConfig.maxOutputTokens), 0);

  let failsInARow = 0;
  let restUntil = 0;
  function firstModelDid(well) {
    failsInARow = well ? 0 : failsInARow + 1;
    if (failsInARow < FAILS_TO_REST) return;
    restUntil = now().getTime() + REST_MS;
    failsInARow = 0;
    console.error(`helper: ${config.model} failed ${FAILS_TO_REST} times in a row and rests for ${REST_MS / 60_000} minutes`);
  }

  /** Asks each model in turn until one answers: { data, answered, failure, spent, saved, byModel }. */
  async function answer(clean, who, second) {
    let data = null;
    let answered = "";
    let failure = null;
    let spent = 0;
    let saved = 0;
    const byModel = {};
    const addModel = (name, delta) => {
      const prev = byModel[name] ?? { calls: 0, failed: 0, micros: 0, savedMicros: 0, totalMs: 0 };
      byModel[name] = {
        calls: prev.calls + delta.calls,
        failed: prev.failed + delta.failed,
        micros: prev.micros + delta.micros,
        savedMicros: prev.savedMicros + delta.savedMicros,
        totalMs: prev.totalMs + delta.totalMs,
      };
    };
    let models = modelsFor(clean, second);
    if (models.length > 1 && now().getTime() < restUntil) models = models.slice(1);
    for (const [i, name] of models.entries()) {
      const started = now().getTime();
      try {
        const got = await model(name, clean.body, { timeoutMs: models.length === 1 ? ONLY_TIMEOUT_MS : i < models.length - 1 ? FIRST_TIMEOUT_MS : BACKUP_TIMEOUT_MS });
        const elapsedMs = Math.max(0, now().getTime() - started);
        const used = got?.usageMetadata ?? {};
        const inTokens = Number(used.promptTokenCount) || 0;
        const outTokens = (Number(used.candidatesTokenCount) || 0) + (Number(used.thoughtsTokenCount) || 0);
        const cachedTokens = Number(used.cachedContentTokenCount) || 0;
        const callCost = costMicros(name, inTokens, outTokens, cachedTokens);
        const callSaved = savedMicrosOf(name, inTokens, cachedTokens);
        spent += callCost;
        saved += callSaved;
        addModel(name, { calls: 1, failed: 0, micros: callCost, savedMicros: callSaved, totalMs: elapsedMs });
        const first = got?.candidates?.[0];
        const wrote = Boolean(first?.content?.parts?.some((part) => part.text));
        // An empty answer never replaces the cut-off one the model before it gave.
        if (wrote || !data) { data = got; answered = name; }
        if (name === config.model) firstModelDid(true);
        // An empty or cut-off answer is no use to a shop: the next model gets a try.
        if (wrote && first.finishReason !== "MAX_TOKENS") break;
      } catch (error) {
        failure = error;
        addModel(name, { calls: 0, failed: 1, micros: 0, savedMicros: 0, totalMs: 0 });
        if (name === config.model) firstModelDid(false);
        console.error(`helper: ${name} didn't answer ${who}: ${error?.status ?? ""} ${error?.message ?? error}`);
      }
    }
    return { data, answered, failure: data ? null : failure, spent, saved, byModel };
  }
  /** A month's millionths of a US dollar in the shop's money, in cents. */
  const cents = (currency, micros) => Math.round((micros * (currency === "USD" ? 1 : config.usdCad)) / 10_000);
  const microsOf = (currency, amount) => Math.floor((amount * 10_000) / (currency === "USD" ? 1 : config.usdCad));

  const ceilingCents = async () => {
    const saved = platformState ? await platformState.get(CEILING_RECORD) : null;
    return Number.isInteger(saved?.ceilingCents) && saved.ceilingCents >= 0 ? saved.ceilingCents : DEFAULT_CEILING_CENTS;
  };
  /** The holds still in flight, without `id` when given. */
  const liveHolds = (record, id) => (record.holds ?? []).filter((h) => h.id !== id && now().getTime() - h.at < HOLD_MS);
  const held = (record) => liveHolds(record).reduce((total, h) => total + h.micros, 0);
  /** Colophon's own switch, in the control room: off means no shop's helper, and no question of ours, reaches an AI. */
  const offForAll = async () => Boolean(paused && (await paused()));
  const isOffered = async (row) => config.on && (!offered || (await offered(row)) === true);
  const isOpen = async (row) => !(await offForAll()) && (await isOffered(row));
  /** Off until the owner turns it on, except in a test shop (Julian, 22 December 2026), which starts on. */
  const settingsOf = (saved, row) => ({
    on: saved ? saved.on === true : row?.testShop === true,
    limitCents: Number.isInteger(saved?.limitCents) ? saved.limitCents : DEFAULT_LIMIT_CENTS,
  });
  const trialing = (row) => row?.billing?.status === "trialing";
  const allowedCents = (row, limitCents) => (trialing(row) ? Math.min(limitCents, TRIAL_LIMIT_CENTS) : limitCents);
  /** What counts against the owner's limit: after the trial, only what they pay for. */
  const counted = (row, month) => month.micros - (trialing(row) ? 0 : month.free ?? 0);

  /** The five months before this one, newest first: what each cost the shop (and what the trial covered). */
  async function earlier(shopId, currency) {
    const today = now();
    const months = [1, 2, 3, 4, 5].map((back) => monthOf(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - back, 1))));
    const records = await Promise.all(months.map((m) => store.getMonth(shopId, m)));
    return records.filter((r) => r.calls > 0).map((r) => ({ month: r.month, billedCents: cents(currency, r.micros - (r.free ?? 0)), freeCents: cents(currency, r.free ?? 0) }));
  }

  async function status(shopId, row) {
    const closed = { available: false, on: false, limitCents: DEFAULT_LIMIT_CENTS, usedCents: 0, currency: currencyOf(row), trial: false, stopped: "" };
    if (!(await isOffered(row))) return closed;
    if (await offForAll()) return { ...closed, offForAll: true };
    const settings = settingsOf(await store.getShop(shopId), row);
    const month = await store.getMonth(shopId, monthOf(now()));
    const currency = currencyOf(row);
    return {
      available: true, ...settings, usedCents: cents(currency, counted(row, month)), currency,
      trial: trialing(row), trialLimitCents: TRIAL_LIMIT_CENTS, stopped: stopReason(row),
      history: await earlier(shopId, currency),
    };
  }

  async function set(shopId, row, args) {
    if (!(await isOpen(row))) throw new SignupError(403, WORDS.unavailable);
    const before = settingsOf(await store.getShop(shopId), row);
    const next = { ...before };
    if (args.on !== undefined) next.on = args.on === true;
    if (args.limitCents !== undefined) {
      if (!Number.isInteger(args.limitCents) || args.limitCents < 100 || args.limitCents > MAX_LIMIT_CENTS) throw new SignupError(400, "Choose a monthly limit from $1 to $100.");
      next.limitCents = args.limitCents;
    }
    await store.setShop(shopId, { shopId, ...next, changedAt: now().toISOString() });
    return status(shopId, row);
  }

  async function ask(shopId, row, args) {
    if (!(await isOffered(row))) return no("unavailable");
    if (await offForAll()) return no("off-for-all");
    const settings = settingsOf(await store.getShop(shopId), row);
    if (!settings.on) return no("off");
    const stopped = stopReason(row);
    if (stopped) return no(stopped);
    let clean;
    try {
      clean = cleanRequest(args.request);
    } catch (error) {
      if (error instanceof BadRequest) return { ok: false, code: "bad-request", message: error.message };
      throw error;
    }
    const currency = currencyOf(row);
    // The most it could cost: about three characters a token, a photo at most 20,000, a PDF everything the model can
    // read, and every word of the answer the request allows.
    const reads = clean.pdfs ? MAX_INPUT_TOKENS : Math.min(MAX_INPUT_TOKENS, Math.ceil(clean.chars / 3) + clean.files * 20_000);
    const second = args.second === true;
    const hold = mostFor(clean, reads, second);
    const limit = microsOf(currency, allowedCents(row, settings.limitCents));
    const ceiling = microsOf("CAD", await ceilingCents());
    const month = monthOf(now());
    const id = randomUUID();
    const entry = { id, micros: hold, at: now().getTime() };
    const refusal = await store.update(shopId, month, (shop, all) => {
      // The most this call could cost has to fit whole, beside what is already in flight.
      if (counted(row, shop) + held(shop) >= limit || counted(row, shop) + held(shop) + hold > limit) return { result: "limit" };
      if (all.micros + held(all) + hold > ceiling) return { result: "ceiling" };
      return { shop: { ...shop, holds: [...liveHolds(shop), entry] }, all: { ...all, holds: [...liveHolds(all), entry] }, result: "" };
    });
    if (refusal) return no(refusal);

    const { data, answered, failure, spent, saved, byModel } = await answer(clean, `${shopId}'s request`, second);
    // Swap the hold for the real cost. Tried again if the records can't be written; a hold that is already gone means
    // an earlier try did land, so nothing is counted twice.
    const settle = () => store.update(shopId, month, (shop, all) => {
      if (!(shop.holds ?? []).some((h) => h.id === id)) return { result: false };
      const micros = shop.micros + spent;
      const free = (shop.free ?? 0) + (trialing(row) ? spent : 0);
      const crossed = !shop.warned && limit > 0 && counted(row, { micros, free }) >= limit * WARN_AT;
      return {
        shop: { ...shop, micros, free, holds: liveHolds(shop, id), ...tally(shop, data, second), ...(crossed ? { warned: true } : {}), updatedAt: now().toISOString() },
        all: { ...all, micros: all.micros + spent, savedMicros: (all.savedMicros ?? 0) + saved, byModel: mergeByModel(all.byModel, byModel), holds: liveHolds(all, id), ...tally(all, data, second) },
        result: crossed,
      };
    });
    let warnNow = false;
    for (let attempt = 1; attempt <= SETTLE_TRIES; attempt += 1) {
      try {
        warnNow = await settle();
        break;
      } catch (error) {
        // The answer still goes back. The hold runs out by itself, so the shop's budget is never stuck.
        if (attempt === SETTLE_TRIES) console.error(`helper: ${spent} millionths used by ${shopId} weren't recorded: ${error?.message ?? error}`);
      }
    }
    if (warnNow && warn) {
      await warn({ shopId, row, month, monthWords: monthWords(month), limitCents: allowedCents(row, settings.limitCents), currency })
        .catch((error) => console.error(`helper: the limit email for ${shopId} didn't go: ${error?.message ?? error}`));
    }
    if (failure) return no("busy");
    return { ok: true, data: { candidates: data.candidates ?? [] }, model: answered, proven: proven(answered, scores) };
  }

  /**
   * The control room's own questions (control-room/ask.js, draftAnswers.js). Counted only in everyone's month, under
   * `room`, and inside the same ceiling. It never touches a shop's record, so no shop is ever billed for one.
   */
  async function askForRoom(request) {
    if (!config.on || (await offForAll())) return { ok: false, code: "unavailable" };
    const clean = cleanRequest(request);
    const hold = mostFor(clean, Math.min(MAX_INPUT_TOKENS, Math.ceil(clean.chars / 3) + clean.files * 20_000));
    const ceiling = microsOf("CAD", await ceilingCents());
    const month = monthOf(now());
    const id = randomUUID();
    const refused = await store.update("", month, (_mine, all) => (all.micros + held(all) + hold > ceiling
      ? { result: true } : { all: { ...all, holds: [...liveHolds(all), { id, micros: hold, at: now().getTime() }] }, result: false }));
    if (refused) return { ok: false, code: "ceiling" };
    const { data, spent, saved, byModel } = await answer(clean, "the control room");
    for (let attempt = 1; attempt <= SETTLE_TRIES; attempt += 1) {
      try {
        await store.update("", month, (_mine, all) => ((all.holds ?? []).some((h) => h.id === id)
          ? { all: { ...all, micros: all.micros + spent, savedMicros: (all.savedMicros ?? 0) + saved, byModel: mergeByModel(all.byModel, byModel), room: (all.room ?? 0) + spent, holds: liveHolds(all, id), ...tally(all, data) }, result: true } : { result: false }));
        break;
      } catch (error) {
        if (attempt === SETTLE_TRIES) console.error(`helper: ${spent} millionths used by the control room weren't recorded: ${error?.message ?? error}`);
      }
    }
    const text = (data?.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("");
    return text ? { ok: true, text } : { ok: false, code: "busy" };
  }

  /** An owner said an answer was wrong. The shop already took its customers out of the words (functions/shopMisses.js). */
  async function miss(shopId, row, args) {
    if (!(await isOpen(row))) throw new SignupError(403, WORDS.unavailable);
    const words = (value) => (typeof value === "string" ? value.trim().slice(0, 600) : "");
    const asked = words(args.asked);
    if (!asked) throw new SignupError(400, "The question is missing.");
    const count = (record) => ({ ...record, misses: (record.misses ?? 0) + 1 });
    const full = await store.update(shopId, monthOf(now()), (shop, all) => ((shop.misses ?? 0) >= MISSES_A_MONTH ? { result: true } : { shop: count(shop), all: count(all), result: false }));
    if (full) throw new SignupError(429, "Colophon has plenty from you this month. Thank you.");
    await store.addMiss({ id: randomUUID(), asked, said: words(args.said), want: words(args.want), at: now().toISOString(), done: false });
    return { ok: true };
  }

  const OPS = {
    "helper.status": (shopId, _args, row) => status(shopId, row),
    "helper.set": (shopId, args, row) => set(shopId, row, args),
    "helper.miss": (shopId, args, row) => miss(shopId, row, args),
    "helper.ask": (shopId, args, row) => ask(shopId, row, args),
    // The owner's own Claude or ChatGPT (ownAi.js): what is connected, and taking one away.
    "helper.links": async (shopId, _args, row) => (ownAi && (await isOpen(row)) ? ownAi().links(shopId) : { address: "", links: [] }),
    "helper.unlink": (shopId, args) => (ownAi ? ownAi().unlink(shopId, args.id, args.by) : { address: "", links: [] }),
  };

  return {
    cents,
    /** The same answer as the shop's own Settings (ownAi.js asks before it lets an outside AI in). */
    statusOf: status,
    ceilingCents,
    offForAll,
    askForRoom,
    async setCeiling(value) {
      if (!platformState) throw new SignupError(503, "The platform's records aren't connected.");
      if (!Number.isInteger(value) || value < 0 || value > 1_000_000) throw new SignupError(400, "Choose a ceiling from $0 to $10,000.");
      await platformState.set(CEILING_RECORD, { ceilingCents: value, changedAt: now().toISOString() });
      return value;
    },
    /** How well the helper answered this month, everywhere, and how each model did on the repeat test. */
    async health(month = monthOf(now())) {
      const record = await store.getMonth("", month);
      const { calls = 0, failed = 0, seconds = 0, misses = 0, savedMicros = 0 } = record;
      const resting = now().getTime() < restUntil;
      const circuit = {
        model: config.model,
        resting,
        restUntil: resting ? new Date(restUntil).toISOString() : null,
        failsInARow,
      };
      return {
        month,
        calls,
        failed,
        seconds,
        savedMicros: Number(savedMicros) || 0,
        byModel: mergeByModel(record.byModel, null),
        circuit,
        misses,
        models: [...new Set([config.model, config.backup])].map((model) => ({ model, ...(scores[model] ?? {}), proven: proven(model, scores) })),
      };
    },
    /** The wrong answers not yet added to the test, newest first. */
    async misses() {
      return (await store.openMisses(MISSES_SHOWN)).sort((a, b) => b.at.localeCompare(a.at)).map(({ id, asked, said, want, at }) => ({ id, asked, said, want, at }));
    },
    missDone: (id) => store.doneMiss(id, now().toISOString()),
    /** Each shop's month: { [shopId]: { micros, calls } }. */
    async monthUse(month) {
      return Object.fromEntries((await store.listMonth(month)).filter((r) => r.calls > 0).map((r) => [r.shopId, { micros: r.micros, free: r.free ?? 0, calls: r.calls }]));
    },
    async shopCall(request = {}) {
      const shopId = header(request.headers, "x-shop-id");
      const row = shopId ? await registry.getShop(shopId) : null;
      // One answer for "no such shop" and "wrong key", so the door can't be used to find shop ids.
      if (!row || !serviceKeyMatches(header(request.headers, "authorization").replace(/^Bearer\s+/i, ""), row.serviceKeyHash)) {
        throw new SignupError(401, "This shop can't use the shop helper.");
      }
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const op = Object.hasOwn(OPS, body.op) ? OPS[body.op] : null;
      if (!op) throw new SignupError(400, "Unknown call.");
      const args = body.args && typeof body.args === "object" && !Array.isArray(body.args) ? body.args : {};
      return op(shopId, args, row);
    },
  };
}

export function helperShopDoorRoutes(helper) {
  return { "POST /api/helper/shop": async (request) => helper.shopCall(request) };
}

/** The daily job (job "helper"): put last month's use on each shop's next bill, once per shop and month. */
export async function runHelper({ helper, billing, now = () => new Date() }) {
  const today = now();
  const month = monthOf(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)));
  const use = await helper.monthUse(month);
  const billed = await billing.billHelper({ month, use, cents: helper.cents });
  const shops = Object.keys(use).length;
  return { summary: `${month}: the shop helper was used by ${shops} shop${shops === 1 ? "" : "s"}; billed ${billed.billed.length}`, billed };
}
