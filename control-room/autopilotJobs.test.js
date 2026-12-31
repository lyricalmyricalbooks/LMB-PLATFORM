import { test } from "node:test";
import assert from "node:assert/strict";
import { BY_ITSELF, ControlError } from "./controlRoom.js";
import { createAutopilot } from "./autopilot.js";
import { CAREFUL_AGAIN, GROUPS, SAFE_AGAIN, autopilotJobs } from "./autopilotJobs.js";
import { fakeAutopilotStore, fakeErrorStore, fakePlatformState } from "./fakes.js";
import { JOBS } from "../services/jobs/index.js";
import { DAY, adminClaims, platformWorld } from "../walkthrough/world.js";
import { seedRoom } from "../walkthrough/seedRoom.js";

const HOUR = 3_600_000;
const NOW = new Date("2026-12-28T16:00:00Z"); // Monday, eleven in the morning in Toronto
const ago = (ms) => new Date(NOW.getTime() - ms).toISOString();
const inDays = (n) => new Date(NOW.getTime() + n * DAY).toISOString();
const shop = (more = {}) => ({ shopId: "kestrel", pressName: "Kestrel Books", status: "live", ...more });

/** One job on pretend parts. `calls` is everything it pressed. */
function one(id, parts = {}, { rows = [shop()], at = NOW } = {}) {
  const calls = [];
  const note = (name, answer = {}) => async (...args) => { calls.push([name, ...args]); return typeof answer === "function" ? answer(...args) : answer; };
  const registry = { listShops: async () => structuredClone(rows), getShop: async (shopId) => structuredClone(rows.find((r) => r.shopId === shopId) ?? null), recordEvent: async () => {} };
  const state = fakePlatformState();
  const all = autopilotJobs({ byItself: BY_ITSELF, registry, state, ...(typeof parts === "function" ? parts({ note, calls, state }) : parts) });
  const job = all.find((j) => j.id === id);
  assert.ok(job, `there is a job called ${id}`);
  const number = job.number?.start ?? null;
  const world = { at };
  const actions = fakeAutopilotStore();
  const pilot = createAutopilot({ admins: new Map(), state, actions, registry, jobs: [{ ...job, startsOn: true }], now: () => world.at, log: () => {} });
  return { job, calls, rows, state, actions, pilot, world, find: (now = world.at) => job.find({ number, now }), act: (item, claims = BY_ITSELF) => job.act(item, { claims, by: claims.email, number, now: world.at }) };
}
const refused = (e) => e instanceof ControlError && e.status === 409;

test("a job that charges, writes to people, closes or changes a shop starts switched off, and says what it touches", () => {
  const world = platformWorld({ start: NOW.toISOString() });
  return world.autopilot.view(adminClaims(world.clock)).then(({ jobs }) => {
    assert.equal(jobs.length, 16);
    assert.deepEqual(jobs.filter((j) => j.on).map((j) => j.id), ["repairs-again", "jobs-again", "runs-again", "errors-tidy", "questions-close"]);
    for (const job of jobs) {
      assert.ok(GROUPS.includes(job.group), job.id);
      assert.equal(Boolean(job.touches), !job.startsOn, `${job.id}: off jobs say what they touch, on jobs touch nobody`);
      assert.ok(job.title && job.words && job.button, job.id);
      assert.doesNotMatch(`${job.title} ${job.words} ${job.touches ?? ""}`, /—|lawyer|accountant/i, job.id);
    }
  });
});

test("every scheduled job is either safe to do again, careful, or named here as neither", () => {
  const neither = new Set(["health-checks", "shop-maker", "shop-pages", "web-addresses", "keep-times", "app-alerts", "chitchats-tracking", "ads", "connectors", "press-messages", "letters", "autopilot", "chitchats-note", "switch-note", "weekly-summary", "morning-note", "banned-scan", "deletion-note", "restore-drill"]);
  for (const { name } of JOBS) assert.equal([SAFE_AGAIN.includes(name), CAREFUL_AGAIN.includes(name), neither.has(name)].filter(Boolean).length, 1, name);
});

test("repairs: a shop's checks run again once, and it says when they still fail", async () => {
  const open = [{ id: "r1", shopId: "kestrel", check: "release", problem: "not all on release 5" }, { id: "r2", shopId: "kestrel", check: "profile", problem: "no saved profile" }, { id: "r3", shopId: "kestrel", check: "plan", problem: "the plan has ended" }, { id: "r4", shopId: "gone", check: "release", problem: "x" }];
  let fixes = false;
  const it = one("repairs-again", ({ note }) => ({ repairs: { list: async () => structuredClone(open) }, selfCheck: { check: note("check", () => { if (fixes) open.splice(0, 2); return {}; }) } }));
  const found = await it.find();
  assert.equal(found.length, 1, "one look for both, and closing a shop is never its choice");
  assert.equal((await it.act(found[0])).helped, false);
  fixes = true;
  assert.match((await it.act(found[0])).words, /Fixed/);
  assert.equal(it.calls.length, 2);
});

test("repairs: a plan and a feature that never reached a new shop are put there", async () => {
  const open = [{ id: "r1", shopId: "kestrel", check: "shop-plan", problem: "no plan" }, { id: "r2", shopId: "kestrel", check: "feature-rollout", problem: "no bookings" }];
  const passed = async (shopId, check) => { open.splice(open.findIndex((r) => r.check === check), 1); };
  let trouble = [{ feature: "bookings" }];
  const it = one("new-shop-parts", ({ note }) => ({ repairs: { list: async () => structuredClone(open), passed }, publishPlan: note("plan"), applyFeatures: note("features", () => ({ problems: trouble })) }));
  const [plan, features] = await it.find();
  assert.match((await it.act(plan)).words, /Fixed/);
  assert.equal((await it.act(features)).helped, false);
  trouble = [];
  assert.match((await it.act(features)).words, /Fixed/);
  assert.deepEqual(open, []);
});

const jobRow = (name, more = {}) => ({ name, words: `The ${name}`, waitsOn: null, lastSuccessAt: ago(DAY), lastRun: { ok: false, error: "the disk was full", finishedAt: ago(HOUR) }, ...more });

test("a job that stopped is done again; one that waits for a switch, is fresh, went well or bills shops is not", async () => {
  const rows = [jobRow("nightly-backups"), jobRow("self-checks", { waitsOn: "switch" }), jobRow("search-watch", { lastRun: { ok: false, finishedAt: ago(5 * 60_000) } }), jobRow("phone-speed", { lastRun: { ok: true, finishedAt: ago(HOUR) } }), jobRow("running-costs")];
  let ok = false;
  const parts = ({ note }) => ({ jobs: { jobsStatus: async () => structuredClone(rows) }, runJob: note("run", () => (ok ? { ok: true } : { ok: false, error: "still full" })) });
  const it = one("jobs-again", parts);
  await it.pilot.run();
  assert.deepEqual(it.calls, [["run", "nightly-backups"]]);
  const tries = () => it.calls.filter(([, name]) => name === "nightly-backups").length;
  it.world.at = new Date(NOW.getTime() + 20 * 60_000); await it.pilot.run();
  assert.equal(tries(), 1, "it rests between tries");
  ok = true;
  it.world.at = new Date(NOW.getTime() + HOUR); await it.pilot.run();
  assert.equal(tries(), 2);
  assert.equal([...it.actions.rows.values()][0].state, "done");
  assert.deepEqual((await one("money-jobs-again", parts).find()).map((i) => i.job), ["running-costs"]);
});

test("a stopped run is started again once, and never round and round", async () => {
  const runs = [{ id: "platform", state: "stopped", last: { id: 7, finishedAt: ago(HOUR), title: "Shorter forms" } }, { id: "test-shops", state: "stopped", last: { id: 8, finishedAt: ago(HOUR) } }, { id: "make-test-shops", state: "stopped", last: { id: 9, finishedAt: ago(HOUR) } }];
  let paused = true;
  const it = one("runs-again", ({ note }) => ({ platformRuns: { view: async () => ({ runs: structuredClone(runs), paused }), start: note("start") } }));
  await it.pilot.run();
  assert.deepEqual(it.calls.map(([, , ask]) => ask.id), ["platform"], "the test shops wait while updates are paused");
  // The new run stops as well.
  runs[0].last = { id: 17, finishedAt: ago(-HOUR), title: "Shorter forms" };
  it.world.at = new Date(NOW.getTime() + 3 * HOUR); await it.pilot.run();
  assert.equal(it.calls.length, 1);
  const row = [...it.actions.rows.values()].find((r) => r.key === "platform|17");
  assert.equal(row.state, "gave-up");
  assert.match(row.said, /this one is for you/);
  // One from yesterday is a person's.
  assert.deepEqual(await one("runs-again", () => ({ platformRuns: { view: async () => ({ runs: [{ ...runs[0], last: { id: 1, finishedAt: ago(2 * DAY) } }] }) } })).find(), []);
});

test("errors: only one that was quiet long enough is cleared, and one that came back since is a new one", async () => {
  const store = fakeErrorStore();
  for (const [id, days, state] of [["a", 15, "open"], ["b", 3, "open"], ["c", 20, "fixed"]]) store.rows.set(id, { id, message: `error ${id}`, lastAt: ago(days * DAY), state });
  const it = one("errors-tidy", ({ note }) => ({ errorStore: store, errorsDesk: { setState: note("state") } }));
  const found = await it.find();
  assert.deepEqual(found.map((i) => i.error), ["a"]);
  await it.act(found[0]);
  assert.deepEqual(it.calls[0], ["state", BY_ITSELF, { id: "a", fixed: true, seenAt: ago(15 * DAY) }]);
  store.rows.set("a", { ...store.rows.get("a"), lastAt: ago(14.5 * DAY) });
  assert.notEqual((await it.find())[0].key, found[0].key);
  // Hundreds of newer ones, and hundreds already fixed, don't hide it.
  for (let i = 0; i < 300; i += 1) for (const [id, days, state] of [["new", 1, "open"], ["done", 14.2, "fixed"]]) store.rows.set(`${id}-${i}`, { id: `${id}-${i}`, message: "x", lastAt: ago(days * DAY), state });
  assert.deepEqual((await it.find()).map((i) => i.error), ["a"]);
});

test("questions: closed when they are answered and quiet, never when the last word is theirs", async () => {
  const say = (...from) => from.map((who) => ({ from: who }));
  const tickets = [{ id: "q1", subject: "Sizes", status: "answered", updatedAt: ago(15 * DAY), messages: say("press", "support") }, { id: "q2", subject: "New", updatedAt: ago(3 * DAY), messages: say("press", "support") }, { id: "q3", subject: "Theirs", updatedAt: ago(15 * DAY), messages: say("support", "press") }];
  const it = one("questions-close", ({ note }) => ({ tickets: { list: async () => tickets }, inbox: { close: note("close"), write: note("write") } }));
  const found = await it.find();
  assert.deepEqual(found.map((i) => i.ticket), ["q1"]);
  await it.act(found[0]);
  assert.deepEqual(it.calls, [["close", BY_ITSELF, { id: "q1", seen: 2 }]]);
});

test("a new shop is carried on only once its own tries are over", async () => {
  const row = (shopId, more) => ({ shopId, pressName: shopId, status: "waiting", canRetry: true, createdAt: ago(DAY), lastTryAt: ago(HOUR), message: "It stopped.", ...more });
  const it = one("signup-again", ({ note }) => ({ openAgain: note("open"), signups: { listByStatus: async () => [row("stuck"), row("trying", { nextTryAt: inDays(1) }), row("address", { waitingSince: ago(HOUR), waitingReason: "securing-address" }), row("person", { canRetry: false }), row("fresh", { lastTryAt: ago(60_000) })] } }));
  const found = await it.find();
  assert.deepEqual(found.map((i) => i.shopId), ["stuck"]);
  await it.act(found[0]);
  assert.deepEqual(it.calls[0], ["open", BY_ITSELF, { shopId: "stuck" }]);
  const over = (now_) => one("signup-again", { openAgain: async () => {}, signups: { listByStatus: async () => [], get: async () => now_ } }).job.over({ shopId: "stuck" });
  assert.deepEqual(await Promise.all([over({ status: "queued" }), over({ status: "making" }), over({ status: "ready" }), over(null)]), [false, false, true, true]);
});

test("a shop's own address is swapped only when it is its main one, really down, and for two hours", async () => {
  const down = (hours, more = {}) => ({ mainDomain: "kestrel.example", domains: [{ name: "kestrel.example", state: "failed", brokeAt: ago(hours * HOUR), ...more }] });
  const rows = [shop({ shopId: "a", ...down(3) }), shop({ shopId: "b", ...down(1) }), shop({ shopId: "c", ...down(3), mainDomain: null }), shop({ shopId: "d", ...down(3, { state: "live" }) }), shop({ shopId: "e", ...down(3), testShop: true }), shop({ shopId: "f", ...down(3), closure: { at: ago(DAY) } })];
  const it = one("free-address", ({ note }) => ({ freeAddress: note("free", { own: "a.shop.example" }) }), { rows });
  const found = await it.find();
  assert.deepEqual(found.map((i) => i.shopId), ["a"]);
  assert.match((await it.act(found[0])).words, /a\.shop\.example/);
  assert.deepEqual(it.calls[0][2], { shopId: "a", domain: "kestrel.example" });
});

test("the waiting list: the longest waiting first, a few a week whoever invited them, and no address in the records", async () => {
  const people = [["new@a.example", 1], ["old@a.example", 30], ["mid@a.example", 9], ["in@a.example", 40]].map(([email, days]) => ({ email, name: "", press: "", joinedAt: ago(days * DAY), invited: email.startsWith("in@") }));
  const recent = [{}, {}, {}];
  const it = one("waitlist-in", ({ note }) => ({ waitlist: async () => ({ people }), invite: note("invite", { sent: true }), invites: { recent: async () => recent } }));
  assert.deepEqual((await it.find()).map((i) => i.email), ["old@a.example", "mid@a.example"], "five a week, three went already");
  assert.equal((await it.find(new Date("2026-12-28T04:00:00Z")))[0].notNow, true, "never at night");
  // Blocked from starting a shop: never invited, so they hold nobody else up.
  people.push({ email: "bad@b.example", name: "", press: "", joinedAt: ago(60 * DAY), invited: false, blocked: true });
  assert.deepEqual((await it.find()).map((i) => i.email), ["old@a.example", "mid@a.example"]);
  await it.pilot.run();
  assert.equal(it.calls.length, 2);
  assert.doesNotMatch(JSON.stringify([...it.actions.rows.values(), await it.state.get("autopilotRuns")]), /@a\.example/);
});

test("a failed payment: reminded on day three and day seven, in the daytime, never on top of your own", async () => {
  const bill = (days, more = {}) => ({ status: "past_due", access: "open", troubleSince: ago(days * DAY), ...more });
  const it = (billing, now) => one("payment-reminder", ({ note }) => ({ billing: { remindPayment: note("remind", { sent: true }) } }), { rows: [shop({ billing })] }).find(now);
  assert.equal((await it(bill(2))).length, 0);
  assert.match((await it(bill(3.1)))[0].key, /\|1$/);
  assert.match((await it(bill(7.1)))[0].key, /\|2$/);
  assert.match((await it(bill(7.1, { remindedAt: ago(4 * DAY) })))[0].key, /\|2$/, "the first one was sent");
  assert.equal((await it(bill(5, { remindedAt: ago(1.9 * DAY) }))).length, 0, "the first one was sent");
  assert.equal((await it(bill(8, { remindedAt: ago(1.5 * DAY) }))).length, 0, "you wrote yesterday");
  assert.equal((await it(bill(60))).length, 0, "long over");
  for (const no of [{ status: "active" }, { access: "paused" }, { noBillingEmail: true }]) assert.equal((await it(bill(3.1, no))).length, 0, JSON.stringify(no));
  assert.equal((await it(bill(4.1), new Date("2026-12-28T04:00:00Z")))[0].notNow, true);
  const no = one("payment-reminder", ({ note }) => ({ billing: { remindPayment: note("remind", { sent: false, why: "Nothing is owed on this shop's plan." }) } }), { rows: [shop({ billing: bill(3.1) })] });
  await assert.rejects(no.act((await no.find())[0]), refused);
});

test("a shop you closed stops being billed a day later, and not before", async () => {
  const closed = (hours, billing = { status: "active" }) => shop({ closure: { at: ago(hours * HOUR) }, billing });
  const it = one("closed-billed", ({ note }) => ({ billCare: { end: note("end") } }), { rows: [{ ...closed(25), shopId: "a" }, { ...closed(5), shopId: "b" }, { ...closed(30, { status: "active", cancelAtPeriodEnd: true }), shopId: "c" }, { ...closed(30, { status: "canceled" }), shopId: "d" }, shop({ shopId: "e", billing: { status: "active" } })] });
  const found = await it.find();
  assert.deepEqual(found.map((i) => i.shopId), ["a"]);
  await it.act(found[0]);
  await assert.rejects(it.act({ shopId: "e" }), refused, "opened again since");
  assert.deepEqual(it.calls[0], ["end", BY_ITSELF, { shopId: "a", when: "today" }]);
});

test("plans: only one Stripe tells differently is touched, and it says when that didn't settle it", async () => {
  let off = { ours: "paid", theirs: "ended" };
  const it = one("plan-in-step", ({ note }) => ({ billing: { compareWithStripe: async (id) => (id === "a" ? off : null), refresh: note("refresh", () => { off = null; }) } }), { rows: [shop({ shopId: "a", billing: {} }), shop({ shopId: "b", billing: {} }), shop({ shopId: "t", billing: {}, testShop: true })] });
  const found = await it.find();
  assert.deepEqual(found.map((i) => [i.shopId, i.words]), [["a", "Stripe says ended, our record says paid"]]);
  assert.match((await it.act(found[0])).words, /same as Stripe/);
  assert.deepEqual(it.calls, [["refresh", "a"]]);
  // One plan Stripe can't find doesn't keep the others from being put right.
  const lost = one("plan-in-step", { billing: { compareWithStripe: async (id) => { if (id === "a") throw new Error("No such subscription"); return { ours: "paid", theirs: "ended" }; }, refresh: async () => {} } }, { rows: [shop({ shopId: "a", billing: {} }), shop({ shopId: "b", billing: {} })] });
  assert.deepEqual((await lost.find()).map((i) => i.shopId), ["b"]);
  // Stripe away: nothing is guessed.
  const away = one("plan-in-step", { billing: { compareWithStripe: async () => { throw new Error("Stripe is away"); }, refresh: async () => {} } }, { rows: [shop({ billing: {} })] });
  assert.equal((await away.pilot.run()).ok, false);
});

test("a bank's question: the owner is written to in their language, once, before the last day", async () => {
  const row = (id, days) => ({ id, shopId: "kestrel", name: "Kestrel Books", dueAt: inDays(days), cents: 4200, currency: "CAD", reason: "fraudulent" });
  // The language chosen on the Plan page (billing) wins over the one they signed up in.
  for (const [chose, says] of [[{ language: "en" }, /Answer by/], [{ language: "fr" }, /À répondre/], [{ billing: { language: "fr" } }, /À répondre/], [{ language: "fr", billing: { language: "en" } }, /Answer by/]]) {
    const it = one("dispute-nudge", ({ note }) => ({ disputes: { toAnswer: async () => [row("kestrel_dp_1", 4), row("kestrel_dp_2", 9)] }, inbox: { close: note("close"), write: note("write") }, tickets: { list: async () => [] } }), { rows: [shop(chose)] });
    await it.pilot.run();
    it.world.at = new Date(NOW.getTime() + 30 * HOUR); await it.pilot.run();
    assert.equal(it.calls.length, 1);
    const [, who, note] = it.calls[0];
    assert.equal(who, BY_ITSELF);
    assert.match(note.subject, says);
    assert.match(note.body, /42/);
    assert.match(note.requestId, /^[A-Za-z0-9-]{8,64}$/);
  }
});

test("an update goes by itself only after its days on the test shops, on a weekday morning, and never when it can't", async () => {
  const seen = { canSend: true, test: { version: "v9", at: ago(4 * DAY), passed: true }, shops: 2, notes: [{}, {}], quiet: null };
  const it = (more, now) => one("send-updates", ({ note }) => ({ sendUpdate: { view: async () => ({ ...seen, ...more }), send: note("send") } })).find(now);
  assert.equal((await it({}))[0].notNow, false);
  assert.equal((await it({}, new Date("2027-01-01T16:00:00Z")))[0].notNow, true, "a Friday");
  assert.equal((await it({}, new Date("2026-12-28T21:00:00Z")))[0].notNow, true, "late in the day");
  assert.equal((await it({ quiet: { reason: "holidays" } }))[0].notNow, true);
  for (const no of [{ canSend: false }, { test: { ...seen.test, passed: false } }, { test: { ...seen.test, at: ago(2 * DAY) } }, { shops: 0 }, { askedBefore: true }]) assert.equal((await it(no)).length, 0, JSON.stringify(no));
  const go = one("send-updates", ({ note }) => ({ sendUpdate: { view: async () => seen, send: note("send") } }));
  await go.pilot.run();
  go.world.at = new Date(NOW.getTime() + 2 * HOUR); await go.pilot.run();
  assert.deepEqual(go.calls, [["send", BY_ITSELF, { version: "v9" }]]);
});

test("on the real desks: stuck emails go again when switched on, once, with autopilot named in the history", async () => {
  const world = platformWorld({ start: NOW.toISOString() });
  const claims = adminClaims(world.clock);
  await world.registry.createShop("kestrel", { shopId: "kestrel", pressName: "Kestrel Books", status: "live", ownerEmail: "kit@example.com" });
  await world.shopData.set("kestrel", "emailOutbox/one", { status: "failed", kind: "receipt", createdAt: ago(20 * HOUR), lastError: "mailbox is full" });
  await world.morning.run();
  const look = await world.ask(claims, "POST", "/api/control/autopilot/look", { id: "stuck-emails" });
  assert.equal(look.body.jobs.find((j) => j.id === "stuck-emails").waiting[0].title, "Kestrel Books");
  assert.equal((await world.shopData.get("kestrel", "emailOutbox/one")).status, "failed", "off: it only looked");
  assert.equal((await world.ask(claims, "POST", "/api/control/autopilot/turn", { id: "stuck-emails", on: true })).status, 200);
  const did = await world.ask(claims, "POST", "/api/control/autopilot/look", { id: "stuck-emails" });
  assert.equal(did.body.did[0].said, "1 email on its way.");
  assert.equal((await world.shopData.get("kestrel", "emailOutbox/one")).status, "pending");
  await world.ask(claims, "POST", "/api/control/autopilot/look", { id: "stuck-emails" });
  const { body } = await world.ask(claims, "POST", "/api/control/activity", {});
  const said = body.entries.filter((e) => e.what === "emails-sent-again");
  assert.deepEqual(said.map((e) => e.by), ["autopilot"]);
});

test("on the real desks: Stripe's word, one reminder and the end of a closed shop's plan, each once", async () => {
  const world = platformWorld({ start: NOW.toISOString() });
  await seedRoom(world);
  const claims = () => adminClaims(world.clock);
  const ask = (path, body) => world.ask(claims(), "POST", `/api/control/autopilot/${path}`, body);
  const jobIn = (answer, id) => answer.body.jobs.find((j) => j.id === id);
  const plan = [...world.stripe.world.subscriptions.values()].find((sub) => sub.metadata.lmb_shop_id === "kestrel");
  assert.deepEqual(jobIn(await ask("look", { id: "plan-in-step" }), "plan-in-step").waiting, [], "in step to begin with");

  // A payment failed at Stripe and the news never came.
  plan.status = "past_due";
  await ask("turn", { id: "plan-in-step", on: true });
  const step = await ask("look", { id: "plan-in-step" });
  assert.equal(step.body.did[0].said, "Our record says the same as Stripe now.");
  assert.equal((await world.registry.getShop("kestrel")).billing.status, "past_due");

  const mails = () => world.email.list().filter((m) => m.kind === "payment-failed" && m.shopId === "kestrel").length;
  const before = mails();
  await ask("turn", { id: "payment-reminder", on: true });
  world.clock.tick(3 * DAY + HOUR);
  await ask("look", { id: "payment-reminder" });
  assert.equal(mails(), before + 1);
  await ask("look", { id: "payment-reminder" });
  world.clock.tick(DAY);
  await ask("look", { id: "payment-reminder" });
  assert.equal(mails(), before + 1, "once, though it still isn't paid");

  await world.registry.updateShop("kestrel", { closure: { by: "x", reason: "y", at: world.clock.date().toISOString() } });
  await ask("turn", { id: "closed-billed", on: true });
  await ask("look", { id: "closed-billed" });
  assert.equal(plan.status, "past_due", "not on the first day");
  world.clock.tick(DAY + HOUR);
  const end = await ask("look", { id: "closed-billed" });
  assert.match(end.body.did[0].said, /nothing more is charged/);
  assert.equal(world.stripe.world.subscriptions.get(plan.id).status, "canceled");
  assert.deepEqual(jobIn(await ask("look", { id: "closed-billed" }), "closed-billed").waiting, []);
});

test("on the real desks: an invitation whose email failed is sent at the next try, and only then counts as sent", async () => {
  const world = platformWorld({ start: NOW.toISOString(), waitlisted: [{ email: "ada@moth.example", name: "Ada", press: "Moth Press", firstSignedUpAt: ago(20 * DAY) }] });
  const claims = () => adminClaims(world.clock);
  const ask = (path, body) => world.ask(claims(), "POST", `/api/control/autopilot/${path}`, body);
  const send = world.email.sendPlatform;
  world.email.sendPlatform = async () => { throw new Error("the mailbox is away"); };
  await ask("turn", { id: "waitlist-in", on: true });
  await ask("look", { id: "waitlist-in" });
  assert.equal((await world.ask(claims(), "GET", "/api/control/waitlist")).body.people[0].invited, false, "still waiting for the email");
  world.email.sendPlatform = send;
  world.clock.tick(HOUR);
  const did = await ask("look", { id: "waitlist-in" });
  assert.equal(did.body.did[0].said, "Invited.");
  assert.equal(world.email.list().filter((m) => m.kind === "waitlist-invite").length, 1);
  assert.equal((await world.ask(claims(), "GET", "/api/control/waitlist")).body.people[0].invited, true);
});

test("on the real desks: a question they wrote on again since is never closed", async () => {
  const world = platformWorld({ start: NOW.toISOString() });
  const admin = adminClaims(world.clock);
  const kit = { uid: "kit", email: "kit@example.com", email_verified: true };
  const { ticket } = await world.support.open(kit, { subject: "Sizes", body: "Can one print have two sizes?" });
  await world.support.answer(admin, { id: ticket.id, body: "Yes, add a choice called Size." });
  await world.support.addTo(kit, { id: ticket.id, body: "And for a frame as well?" });
  await assert.rejects(world.support.close(BY_ITSELF, { id: ticket.id, seen: 2 }), (e) => e.status === 409);
  assert.equal((await world.support.close(admin, { id: ticket.id })).ticket.status, "closed");
});

test("on the real desks: an error met again since it was looked at is left open", async () => {
  const world = platformWorld({ start: NOW.toISOString() });
  const id = "a".repeat(24);
  world.errorStore.rows.set(id, { id, message: "It broke", route: "GET /x", state: "open", lastAt: ago(HOUR), count: 9 });
  await assert.rejects(world.ask(adminClaims(world.clock), "POST", "/api/control/errors/state", { id, fixed: true, seenAt: ago(20 * DAY) }).then((a) => { if (a.status !== 200) throw Object.assign(new Error(a.body.message), a); }), (e) => e.status === 409);
  assert.equal(world.errorStore.rows.get(id).state, "open");
  assert.equal((await world.ask(adminClaims(world.clock), "POST", "/api/control/errors/state", { id, fixed: true, seenAt: ago(HOUR) })).status, 200);
  assert.equal(world.errorStore.rows.get(id).state, "fixed");
});
