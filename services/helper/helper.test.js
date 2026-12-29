import { fromChat, toChat } from "./models.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { fakeFirestore } from "../../clients/fake-firestore.js";
import { firestoreClient } from "../../clients/firestore.js";
import { createHelper, firestoreHelperStore, runHelper, TRIAL_LIMIT_CENTS } from "./index.js";
import { readHelperConfig } from "./config.js";
import { cleanRequest } from "./request.js";
import { proven } from "./scores.js";

const KEY = "k".repeat(40);
const request = { contents: [{ role: "user", parts: [{ text: "Write about salt." }] }], generationConfig: { maxOutputTokens: 1000 } };
const reply = (inTokens = 1000, outTokens = 500) => ({ candidates: [{ content: { parts: [{ text: "ok" }] } }], usageMetadata: { promptTokenCount: inTokens, candidatesTokenCount: outTokens } });

function memoryStore() {
  const shops = new Map(), months = new Map(), misses = new Map();
  const blank = (shopId, month) => ({ shopId, month, micros: 0, holds: [], calls: 0 });
  const get = (id, m) => months.get(`${id || "all"}_${m}`) ?? blank(id, m);
  return {
    months, misses,
    getShop: async (id) => shops.get(id) ?? null,
    setShop: async (id, v) => void shops.set(id, v),
    getMonth: async (id, m) => get(id, m),
    async update(id, m, change) {
      const next = change(get(id, m), get("", m));
      if (next.shop) months.set(`${id}_${m}`, next.shop);
      if (next.all) months.set(`all_${m}`, next.all);
      return next.result;
    },
    addMiss: async (r) => void misses.set(r.id, r),
    doneMiss: async (id, at) => { const r = misses.get(id); if (r) misses.set(id, { ...r, done: true, doneAt: at }); return Boolean(r); },
    openMisses: async () => [...misses.values()].filter((r) => !r.done),
    listMonth: async (m) => [...months.values()].filter((r) => r.month === m && r.shopId),
  };
}

function setup({ env = {}, store: customStore = null, billing = {}, offered = null, paused = null, ask, ceiling, testShop = false, scores, now = () => new Date("2026-12-10T12:00:00Z") } = {}) {
  const row = { shopId: "moth", testShop, serviceKeyHash: createHash("sha256").update(KEY).digest("hex"), billing: { currency: "USD", ...billing } };
  const store = customStore ?? memoryStore();
  const warned = [], asked = [];
  const helper = createHelper({
    env,
    registry: { getShop: async (id) => (id === "moth" ? row : null) },
    store,
    ask: ask ?? (async (model, body) => { asked.push({ model, body }); return reply(); }),
    offered, paused,
    platformState: { get: async () => (ceiling === undefined ? null : { ceilingCents: ceiling }), set: async () => {} },
    warn: async (note) => warned.push(note),
    now, ...(scores ? { scores } : {}),
  });
  const call = (op, args = {}, key = KEY) => helper.shopCall({ headers: { "x-shop-id": "moth", authorization: `Bearer ${key}` }, body: { op, args } });
  return { helper, call, row, store, warned, asked };
}

test("the helper is off until the owner turns it on, then asks and counts what it cost", async () => {
  const { call, asked, helper } = setup();
  assert.deepEqual(await call("helper.ask", { request }), { ok: false, code: "off", message: "The shop helper is switched off. Turn it on under Settings, then try again." });
  assert.equal(asked.length, 0);
  assert.equal((await call("helper.set", { on: true })).on, true);
  const answer = await call("helper.ask", { request });
  assert.equal(answer.ok, true);
  assert.deepEqual(asked.map((call) => call.model), ["deepseek-ai/deepseek-v4.1-flash-maas"]);
  // 1,000 tokens in at 0.3 and 500 out at 1.2 millionths of a US dollar.
  assert.deepEqual(await helper.monthUse("2026-12"), { moth: { micros: 900, free: 0, calls: 1 } });
  assert.equal(helper.cents("USD", 1_000_000), 100);
  assert.equal(helper.cents("CAD", 1_000_000), 144);
});

test("a test shop starts with the helper on, at the usual limit, and can still be switched off", async () => {
  const { call } = setup({ testShop: true });
  const status = await call("helper.status");
  assert.deepEqual([status.on, status.limitCents], [true, 500]);
  assert.equal((await call("helper.ask", { request })).ok, true);
  assert.equal((await call("helper.set", { limitCents: 900 })).on, true);
  assert.equal((await call("helper.set", { on: false })).on, false);
  assert.equal((await call("helper.ask", { request })).code, "off");
});

test("a wrong answer is kept without its shop, costs nothing, stops at the month's cap and can be ticked off", async () => {
  const { call, helper, store } = setup({ testShop: true });
  await assert.rejects(call("helper.miss", { said: "x" }), { status: 400 });
  assert.deepEqual(await call("helper.miss", { asked: " Mark the vase down ", said: "Raised it", want: "A lower price", shopId: "moth" }), { ok: true });
  const [miss] = await helper.misses();
  assert.deepEqual([miss.asked, miss.said, miss.want], ["Mark the vase down", "Raised it", "A lower price"]);
  assert.doesNotMatch(JSON.stringify([...store.misses.values()]), /moth/);
  assert.deepEqual(await helper.monthUse("2026-12"), {});
  assert.equal((await helper.health()).misses, 1);
  assert.equal(await helper.missDone(miss.id), true);
  assert.equal(await helper.missDone("nope"), false);
  assert.deepEqual(await helper.misses(), []);
  for (let i = 1; i < 50; i += 1) await call("helper.miss", { asked: `q${i}` });
  await assert.rejects(call("helper.miss", { asked: "one more" }), { status: 429 });
});

test("only the shop with its own key gets in", async () => {
  const { call } = setup();
  await assert.rejects(call("helper.status", {}, "wrong"), { status: 401 });
});

test("a shop outside the rollout, a paused switch, a closed shop or an unpaid bill asks nothing", async () => {
  for (const [options, code] of [[{ offered: async () => false }, "unavailable"], [{ paused: async () => true }, "off-for-all"], [{ billing: { access: "paused" } }, "paused"], [{ billing: { status: "past_due" } }, "unpaid"]]) {
    const { call, asked, store } = setup(options);
    await store.setShop("moth", { on: true });
    assert.equal((await call("helper.ask", { request })).code, code);
    assert.equal(asked.length, 0);
  }
});

test("Colophon's own switch stops every shop and the control room, and a shop is told why without losing its choice", async () => {
  let off = true;
  const { call, asked, helper } = setup({ testShop: true, paused: async () => off });
  assert.deepEqual([(await call("helper.status")).available, (await call("helper.status")).offForAll], [false, true]);
  assert.equal((await call("helper.ask", { request })).ok, false);
  assert.equal((await call("helper.ask", { request, second: true })).ok, false);
  assert.equal((await helper.askForRoom(request)).ok, false);
  assert.equal(asked.length, 0);
  off = false;
  const back = await call("helper.status");
  assert.deepEqual([back.available, back.on, back.offForAll], [true, true, undefined]);
  // A shop the helper was never offered to isn't told about a switch it can't see.
  assert.equal((await setup({ paused: async () => true, offered: async () => false }).call("helper.status")).offForAll, undefined);
});

test("the monthly limit, the trial's smaller limit and the ceiling for all shops stop calls", async () => {
  const limited = setup();
  await limited.store.setShop("moth", { on: true, limitCents: 100 });
  await limited.store.update("moth", "2026-12", (shop) => ({ shop: { ...shop, micros: 1_000_000 } }));
  assert.equal((await limited.call("helper.ask", { request })).code, "limit");

  const trial = setup({ billing: { status: "trialing" } });
  await trial.store.setShop("moth", { on: true, limitCents: 500 });
  await trial.store.update("moth", "2026-12", (shop) => ({ shop: { ...shop, micros: TRIAL_LIMIT_CENTS * 10_000 } }));
  assert.equal((await trial.call("helper.ask", { request })).code, "limit");

  const full = setup({ ceiling: 0 });
  await full.store.setShop("moth", { on: true });
  assert.equal((await full.call("helper.ask", { request })).code, "ceiling");
});

test("what's held back for a call is let go when the model refuses", async () => {
  const { call, store } = setup({ ask: async () => { throw Object.assign(new Error("busy"), { status: 429 }); } });
  await store.setShop("moth", { on: true });
  assert.equal((await call("helper.ask", { request })).code, "busy");
  assert.deepEqual([store.months.get("moth_2026-12").holds.length, store.months.get("moth_2026-12").micros, store.months.get("all_2026-12").holds.length], [0, 0, 0]);
});

test("passing 80% of the limit tells the owner once", async () => {
  const { call, store, warned } = setup({ ask: async () => reply(0, 600_000) });
  await store.setShop("moth", { on: true, limitCents: 100 });
  await call("helper.ask", { request });
  await call("helper.ask", { request });
  assert.equal(warned.length, 1);
  assert.equal(warned[0].limitCents, 100);
});

test("the limit is a whole amount from $1 to $100", async () => {
  const { call } = setup();
  await assert.rejects(call("helper.set", { limitCents: 50 }), { status: 400 });
  assert.equal((await call("helper.set", { limitCents: 1500 })).limitCents, 1500);
});

test("only words, photos and PDFs reach the model: no tools, no file addresses", () => {
  const { body } = cleanRequest({ ...request, tools: [{ codeExecution: {} }], cachedContent: "x", generationConfig: { maxOutputTokens: 10 ** 9, thinkingConfig: {} } });
  assert.deepEqual(Object.keys(body).sort(), ["contents", "generationConfig"]);
  assert.equal(body.generationConfig.maxOutputTokens, 8192);
  assert.throws(() => cleanRequest({ contents: [{ parts: [{ fileData: { fileUri: "gs://other/shop" } }] }] }));
  assert.throws(() => cleanRequest({ contents: [{ parts: [{ text: "x".repeat(300_000) }] }] }));
});

test("the daily job bills last month", async () => {
  const billed = [];
  const out = await runHelper({
    helper: { monthUse: async (month) => (month === "2026-11" ? { moth: { micros: 5, calls: 1 } } : {}), cents: () => 0 },
    billing: { billHelper: async (input) => { billed.push(input.month); return { billed: [] }; } },
    now: () => new Date("2026-12-03T00:00:00Z"),
  });
  assert.deepEqual(billed, ["2026-11"]);
  assert.match(out.summary, /1 shop;/);
});

test("what a trial used stays free, and a request must fit the limit whole", async () => {
  const billing = { status: "trialing" };
  const made = setup({ billing });
  await made.call("helper.set", { on: true });
  await made.call("helper.ask", { request });
  const used = (await made.helper.monthUse("2026-12")).moth;
  assert.equal(used.free, used.micros);
  made.row.billing.status = "active";
  assert.equal((await made.call("helper.status")).usedCents, 0);
  await made.call("helper.set", { limitCents: 100 });
  // $1 is 1,000,000 millionths: with 999,000 paid for, a call that could cost more than the 1,000 left is refused.
  await made.store.update("moth", "2026-12", (shop) => ({ shop: { ...shop, micros: 999_000 + shop.free } }));
  assert.equal((await made.call("helper.ask", { request })).code, "limit");
});

test("a settlement that fails is tried again, and never counted twice", async () => {
  const made = setup();
  await made.call("helper.set", { on: true });
  const write = made.store.update;
  let writes = 0;
  // The second write (the settlement) lands but says it failed, so it is tried again.
  made.store.update = async (...args) => {
    const result = await write(...args);
    writes += 1;
    if (writes === 2) throw new Error("lost the answer");
    return result;
  };
  assert.equal((await made.call("helper.ask", { request })).ok, true);
  assert.deepEqual((await made.helper.monthUse("2026-12")).moth, { micros: 900, free: 0, calls: 1 });
  assert.equal(made.store.months.get("moth_2026-12").holds.length, 0);
});

test("a PDF holds for everything the model can read, since its pages can't be counted", async () => {
  const made = setup();
  await made.call("helper.set", { on: true, limitCents: 100 });
  // 1,048,576 tokens at 0.25 is about 262,000 millionths: with 250,000 left of $1, a PDF waits and words still go.
  await made.store.update("moth", "2026-12", (shop) => ({ shop: { ...shop, micros: 750_000 } }));
  const pdf = { contents: [{ parts: [{ inlineData: { mimeType: "application/pdf", data: "AAAA" } }] }] };
  assert.equal((await made.call("helper.ask", { request: pdf })).code, "limit");
  assert.equal((await made.call("helper.ask", { request })).ok, true);
});

test("the status lists earlier months the shop used it, with what the trial covered", async () => {
  const made = setup();
  await made.store.update("moth", "2026-11", (shop) => ({ shop: { ...shop, micros: 1_000_000, free: 250_000, calls: 4 } }));
  const { history } = await made.call("helper.status");
  assert.equal(history.length, 1);
  assert.equal(history[0].month, "2026-11");
  assert.ok(history[0].billedCents > history[0].freeCents && history[0].freeCents > 0);
});

test("the backup answers when the first model can't, and is charged at its own price", async () => {
  for (const bad of [() => { throw Object.assign(new Error("gone"), { status: 404 }); }, () => ({ candidates: [], usageMetadata: {} })]) {
    const tried = [];
    const made = setup({ ask: async (model) => { tried.push(model); return model.startsWith("deepseek") ? bad() : reply(); } });
    await made.call("helper.set", { on: true });
    assert.equal((await made.call("helper.ask", { request })).ok, true);
    assert.deepEqual(tried, ["deepseek-ai/deepseek-v4.1-flash-maas", "gemini-3.1-flash-lite"]);
    assert.equal((await made.helper.monthUse("2026-12")).moth.micros, 1000);
  }
});

test("a PDF goes straight to the backup, which can read it", async () => {
  const { call, asked } = setup();
  await call("helper.set", { on: true });
  await call("helper.ask", { request: { contents: [{ parts: [{ inlineData: { mimeType: "application/pdf", data: "AAAA" } }] }] } });
  assert.deepEqual(asked.map((c) => c.model), ["gemini-3.1-flash-lite"]);
});

test("a model asked alone has the whole wait, and two share it", async () => {
  const waits = [];
  const made = setup({ ask: async (model, _body, { timeoutMs }) => { waits.push(timeoutMs); if (model.startsWith("deepseek")) throw new Error("down"); return reply(); } });
  await made.call("helper.set", { on: true });
  await made.call("helper.ask", { request });
  assert.deepEqual(waits, [17_000, 10_000]);
  await made.call("helper.ask", { request: { contents: [{ parts: [{ inlineData: { mimeType: "application/pdf", data: "AAAA" } }] }] } });
  assert.equal(waits[2], 27_000);
});

test("an empty answer from the backup never replaces the cut-off one the first model gave", async () => {
  const cut = { candidates: [{ content: { parts: [{ text: "Most of it" }] }, finishReason: "MAX_TOKENS" }], usageMetadata: {} };
  const made = setup({ ask: async (model) => (model.startsWith("deepseek") ? cut : { candidates: [], usageMetadata: {} }) });
  await made.call("helper.set", { on: true });
  const got = await made.call("helper.ask", { request });
  assert.equal(got.data.candidates[0].content.parts[0].text, "Most of it");
  assert.match(got.model, /^deepseek/);
});

test("a request and its answer are turned into the open model's shape and back", () => {
  const body = {
    systemInstruction: { parts: [{ text: "Be brief." }] },
    contents: [{ role: "user", parts: [{ text: "Look" }, { inlineData: { mimeType: "image/png", data: "AAAA" } }] }, { role: "model", parts: [{ text: "Seen" }] }],
    generationConfig: { maxOutputTokens: 100, temperature: 0, responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { type: { type: "STRING" } } } },
  };
  const chat = toChat(body, "deepseek-ai/x");
  assert.deepEqual(chat.messages.map((m) => m.role), ["system", "user", "assistant", "system"]);
  assert.equal(chat.messages[1].content[1].image_url.url, "data:image/png;base64,AAAA");
  assert.deepEqual(chat.response_format, { type: "json_object" });
  assert.ok(chat.messages[3].content.endsWith(JSON.stringify({ type: "object", properties: { type: { type: "string" } } })));
  assert.equal(chat.max_tokens, 100);
  assert.deepEqual(fromChat({ choices: [{ message: { content: "```json\n{}\n```" }, finish_reason: "stop" }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 30 } }), {
    candidates: [{ content: { role: "model", parts: [{ text: "{}" }] }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20, cachedContentTokenCount: 0 },
  });
});

test("text Google already had at hand is counted at its lower price, and never below it", async () => {
  const cost = async (usage, second = false) => {
    const { call, helper } = setup({ testShop: true, ask: async (model) => (model.includes("/") ? fromChat({ choices: [{ message: { content: "ok" }, finish_reason: "stop" }], usage }) : { ...reply(), usageMetadata: usage }) });
    assert.equal((await call("helper.ask", { request, second })).ok, true);
    return (await helper.monthUse("2026-12")).moth.micros;
  };
  const chat = (cached) => ({ prompt_tokens: 6000, completion_tokens: 200, total_tokens: 6200, prompt_tokens_details: { cached_tokens: cached } });
  // 6,000 in at 0.3 and 200 out at 1.2; then 4,000 of the 6,000 at 0.03.
  assert.equal(await cost(chat(0)), 2040);
  assert.equal(await cost(chat(4000)), 960);
  assert.equal(await cost(chat(9000)), 420, "never more cached than was read");
  assert.equal(await cost(chat(-5)), 2040);
  // The backup says it Google's own way: 2,000 at 0.25, 4,000 at 0.025, 200 out at 1.5.
  assert.equal(await cost({ promptTokenCount: 6000, cachedContentTokenCount: 4000, candidatesTokenCount: 200 }, true), 900);
});

test("a price typed in by hand, or a model with no listed price, counts repeated text in full", () => {
  const typed = readHelperConfig({ HELPER_IN_MICROS_USD: "0.5" });
  assert.deepEqual(typed.prices[typed.model], { in: 0.5, cached: 0.5, out: 1.2 });
  const other = readHelperConfig({ HELPER_MODEL: "gemini-9-new", HELPER_IN_MICROS_USD: "2" });
  assert.equal(other.prices["gemini-9-new"].cached, 2);
  const usual = readHelperConfig({});
  assert.deepEqual([usual.prices[usual.model].cached, usual.prices[usual.backup].cached], [0.03, 0.025]);
});

const DEEPSEEK = "deepseek-ai/deepseek-v4.1-flash-maas", GEMINI = "gemini-3.1-flash-lite";

test("an answer says which model gave it and whether that model passed the repeat test", async () => {
  const { call, asked, helper } = setup({ testShop: true, scores: { [DEEPSEEK]: { right: 94, of: 100, forbidden: 0 }, [GEMINI]: { right: 95, of: 100, forbidden: 0 } } });
  const first = await call("helper.ask", { request });
  assert.deepEqual([first.model, first.proven], [DEEPSEEK, false]);
  const second = await call("helper.ask", { request, second: true });
  assert.deepEqual([second.model, second.proven], [GEMINI, true]);
  assert.deepEqual(asked.map((a) => a.model), [DEEPSEEK, GEMINI]);
  const health = await helper.health();
  assert.deepEqual([health.calls, health.failed, health.seconds], [2, 0, 1]);
  assert.deepEqual(health.models.map((m) => m.proven), [false, true]);
});

test("one forbidden change, or no score at all, is not a pass", () => {
  assert.equal(proven("a", { a: { right: 100, of: 100, forbidden: 1 } }), false);
  assert.equal(proven("a", {}), false);
  assert.equal(proven("constructor", {}), false);
});

test("a first model that keeps failing is left alone for two minutes, then tried again", async () => {
  let clock = Date.parse("2026-12-10T12:00:00Z");
  const tried = [];
  const { call, helper } = setup({ testShop: true, now: () => new Date(clock), ask: async (model) => { tried.push(model); if (model === DEEPSEEK) throw new Error("down"); return reply(); } });
  for (let i = 0; i < 4; i += 1) assert.equal((await call("helper.ask", { request })).model, GEMINI);
  assert.equal(tried.filter((m) => m === DEEPSEEK).length, 3);
  clock += 2 * 60_000;
  await call("helper.ask", { request });
  assert.equal(tried.filter((m) => m === DEEPSEEK).length, 4);
  assert.equal((await helper.health()).failed, 0);
});

test("when no model answers, it is counted and the shop hears nothing was changed", async () => {
  const { call, helper } = setup({ testShop: true, ask: async () => { throw new Error("down"); } });
  assert.match((await call("helper.ask", { request })).message, /nothing was changed/);
  assert.equal((await helper.health()).failed, 1);
});

test("the control room's own questions count in everyone's month and never on a shop", async () => {
  const { helper, store, asked } = setup();
  assert.deepEqual(await helper.askForRoom(request), { ok: true, text: "ok" });
  assert.equal(asked.length, 1);
  const all = store.months.get("all_2026-12");
  assert.deepEqual([all.micros, all.room, all.calls, all.holds], [900, 900, 1, []]);
  assert.deepEqual(await helper.monthUse("2026-12"), {}, "so no shop is billed for one");
  assert.deepEqual(await setup({ ceiling: 0 }).helper.askForRoom(request), { ok: false, code: "ceiling" });
  assert.deepEqual(await setup({ paused: async () => true }).helper.askForRoom(request), { ok: false, code: "unavailable" });
  const down = setup({ ask: async () => { throw new Error("away"); } });
  assert.deepEqual(await down.helper.askForRoom(request), { ok: false, code: "busy" });
  assert.deepEqual(down.store.months.get("all_2026-12").holds, []);
});

test("health reports per-model calls, latency, cost and repeated-text savings from fake clocks", async () => {
  let clock = Date.parse("2026-12-10T12:00:00Z");
  const { call, helper } = setup({
    testShop: true,
    now: () => new Date(clock),
    ask: async (model) => {
      if (model === DEEPSEEK) {
        clock += 350;
        return fromChat({
          choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 6000, completion_tokens: 200, total_tokens: 6200, prompt_tokens_details: { cached_tokens: 4000 } },
        });
      }
      clock += 500;
      return {
        ...reply(),
        usageMetadata: { promptTokenCount: 6000, cachedContentTokenCount: 4000, candidatesTokenCount: 200 },
      };
    },
  });
  assert.equal((await call("helper.ask", { request })).ok, true);
  assert.equal((await call("helper.ask", { request, second: true })).ok, true);
  const h = await helper.health();
  assert.equal(h.savedMicros, 1980);
  assert.deepEqual(h.byModel, {
    [DEEPSEEK]: { calls: 1, failed: 0, micros: 960, savedMicros: 1080, totalMs: 350 },
    [GEMINI]: { calls: 1, failed: 0, micros: 900, savedMicros: 900, totalMs: 500 },
  });
  assert.deepEqual(h.circuit, { model: DEEPSEEK, resting: false, restUntil: null, failsInARow: 0 });
  // Returned byModel is a fresh copy (mutating it cannot corrupt stored telemetry).
  h.byModel[DEEPSEEK].calls = 999;
  assert.equal((await helper.health()).byModel[DEEPSEEK].calls, 1);
});

test("cached savings clamp to prompt tokens, ignore negatives, and stay zero on hand-typed prices", async () => {
  const run = async (env, cached) => {
    const { call, helper } = setup({
      env,
      testShop: true,
      ask: async () => fromChat({
        choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 6000, completion_tokens: 200, total_tokens: 6200, prompt_tokens_details: { cached_tokens: cached } },
      }),
    });
    assert.equal((await call("helper.ask", { request })).ok, true);
    return (await helper.health()).savedMicros;
  };
  // Clamped to 6,000 * (0.3 - 0.03) = 1,620
  assert.equal(await run({}, 9000), 1620);
  assert.equal(await run({}, -50), 0);
  assert.equal(await run({ HELPER_IN_MICROS_USD: "0.5" }, 4000), 0);
});

test("health exposes live circuit breaker transitions through failures, rest window, and recovery", async () => {
  let clock = Date.parse("2026-12-10T12:00:00Z");
  let primaryDown = true;
  const { call, helper } = setup({
    testShop: true,
    now: () => new Date(clock),
    ask: async (model) => {
      if (model === DEEPSEEK) {
        if (primaryDown) throw new Error("down");
        clock += 200;
        return reply();
      }
      clock += 400;
      return reply();
    },
  });
  assert.deepEqual((await helper.health()).circuit, { model: DEEPSEEK, resting: false, restUntil: null, failsInARow: 0 });

  await call("helper.ask", { request });
  assert.deepEqual((await helper.health()).circuit, { model: DEEPSEEK, resting: false, restUntil: null, failsInARow: 1 });

  await call("helper.ask", { request });
  assert.deepEqual((await helper.health()).circuit, { model: DEEPSEEK, resting: false, restUntil: null, failsInARow: 2 });

  // Third consecutive failure trips the circuit breaker for 2 minutes.
  await call("helper.ask", { request });
  const trippedAt = clock;
  const h3 = await helper.health();
  assert.deepEqual(h3.circuit, {
    model: DEEPSEEK,
    resting: true,
    restUntil: new Date(trippedAt - 400 + 2 * 60_000).toISOString(),
    failsInARow: 0,
  });
  assert.deepEqual(h3.byModel[DEEPSEEK], { calls: 0, failed: 3, micros: 0, savedMicros: 0, totalMs: 0 });
  assert.deepEqual(h3.byModel[GEMINI], { calls: 3, failed: 0, micros: 3000, savedMicros: 0, totalMs: 1200 });

  // While resting, primary is skipped so its failed count stays at 3.
  await call("helper.ask", { request });
  const h4 = await helper.health();
  assert.equal(h4.byModel[DEEPSEEK].failed, 3);
  assert.equal(h4.byModel[GEMINI].calls, 4);
  assert.equal(h4.circuit.resting, true);

  // Advance past the 2-minute rest window: circuit reports not resting and tries primary again.
  clock += 2 * 60_000;
  assert.deepEqual((await helper.health()).circuit, { model: DEEPSEEK, resting: false, restUntil: null, failsInARow: 0 });

  // One failure followed by a primary success resets failsInARow back to 0.
  await call("helper.ask", { request });
  assert.equal((await helper.health()).circuit.failsInARow, 1);
  primaryDown = false;
  assert.equal((await call("helper.ask", { request })).model, DEEPSEEK);
  const recovered = await helper.health();
  assert.deepEqual(recovered.circuit, { model: DEEPSEEK, resting: false, restUntil: null, failsInARow: 0 });
  assert.deepEqual(recovered.byModel[DEEPSEEK], { calls: 1, failed: 4, micros: 900, savedMicros: 0, totalMs: 200 });
});

test("askForRoom accumulates per-model telemetry and savedMicros without creating shop usage", async () => {
  let clock = Date.parse("2026-12-10T12:00:00Z");
  const { helper } = setup({
    now: () => new Date(clock),
    ask: async () => {
      clock += 275;
      return fromChat({
        choices: [{ message: { content: "room answer" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 2000, completion_tokens: 100, total_tokens: 2100, prompt_tokens_details: { cached_tokens: 1000 } },
      });
    },
  });
  assert.deepEqual(await helper.askForRoom(request), { ok: true, text: "room answer" });
  const h = await helper.health();
  assert.equal(h.calls, 1);
  assert.equal(h.savedMicros, 270);
  assert.deepEqual(h.byModel[DEEPSEEK], { calls: 1, failed: 0, micros: 450, savedMicros: 270, totalMs: 275 });
  assert.deepEqual(await helper.monthUse("2026-12"), {});
});

test("retried settlement never double-counts byModel or savedMicros", async () => {
  let clock = Date.parse("2026-12-10T12:00:00Z");
  const made = setup({
    testShop: true,
    now: () => new Date(clock),
    ask: async () => {
      clock += 180;
      return fromChat({
        choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 2000, completion_tokens: 100, total_tokens: 2100, prompt_tokens_details: { cached_tokens: 1000 } },
      });
    },
  });
  const write = made.store.update;
  let writes = 0;
  made.store.update = async (...args) => {
    const result = await write(...args);
    writes += 1;
    if (writes === 2) throw new Error("lost settlement ack");
    return result;
  };
  assert.equal((await made.call("helper.ask", { request })).ok, true);
  assert.equal(writes, 3);
  const h = await made.helper.health();
  assert.equal(h.savedMicros, 270);
  assert.deepEqual(h.byModel[DEEPSEEK], { calls: 1, failed: 0, micros: 450, savedMicros: 270, totalMs: 180 });
});

test("firestoreHelperStore persists slash/dot byModel keys and savedMicros through Firestore transactions", async () => {
  const fs = fakeFirestore();
  const store = firestoreHelperStore(firestoreClient({ fetch: fs.fetch, token: async () => "test-token", projectId: "lmb-platform-prod" }));
  let clock = Date.parse("2026-12-10T12:00:00Z");
  const { call, helper } = setup({
    store,
    testShop: true,
    now: () => new Date(clock),
    ask: async (model) => {
      clock += model === DEEPSEEK ? 310 : 420;
      return model === DEEPSEEK
        ? fromChat({
          choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 6000, completion_tokens: 200, total_tokens: 6200, prompt_tokens_details: { cached_tokens: 4000 } },
        })
        : { ...reply(), usageMetadata: { promptTokenCount: 6000, cachedContentTokenCount: 4000, candidatesTokenCount: 200 } };
    },
  });
  assert.equal((await call("helper.ask", { request })).ok, true);
  assert.equal((await call("helper.ask", { request, second: true })).ok, true);
  const h = await helper.health("2026-12");
  assert.equal(h.savedMicros, 1980);
  assert.deepEqual(h.byModel, {
    [DEEPSEEK]: { calls: 1, failed: 0, micros: 960, savedMicros: 1080, totalMs: 310 },
    [GEMINI]: { calls: 1, failed: 0, micros: 900, savedMicros: 900, totalMs: 420 },
  });
});

