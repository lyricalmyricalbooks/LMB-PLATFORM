// What shops get › Features (24 December 2026): one switch for every feature, and the emergency switches. The features
// are listed in control-room/features.js; who has each is saved in platformState and read by
// services/featureRollout.js.
//
// A choice reaches a shop in one of five ways (a feature's `how`):
//   desk  Bookings and the six ways keep a switch in the shop's own folder. The desks (bookingsBeta.js, waysBeta.js)
//         flip it, and the registry row says what is true, so the page never shows a hope.
//   ask   the platform is asked when the shop calls. Nothing is written.
//   list  the shop is told the ids that are off for it: platform/features { off, kept } for its server and admin,
//         settings/website.featuresOff for its pages, and `featuresOff` on its registry row for this page.
//   new   the shop is told the ids it has: platform/features { on } for its admin, and `featuresOn` on its registry row. A
//         shop nobody has told keeps things as they were.
//   own   a setting of the platform's own (platformControls.js), like open sign-up.
//
// Turning something off never deletes anything, and what customers already have is looked after (lookedAfter.js).
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { FEATURES_DOC } from "./bookingsBeta.js";
import { stillThere } from "./lookedAfter.js";
import { PLANS } from "../setup/steps.js";
import { FEATURES, LISTED_FEATURES, NEW_FEATURES, SHOP_FEATURES, featureOf, flagIdOf } from "./features.js";
import { DEFAULT_FLAGS, DEFAULT_KILL_SWITCHES, FIRST_FEW, FLAG_RECORD, FLAG_SCOPES, RING_RECORD, earlyRings, exceptOf, hasFlag, inScope, pausedIn, scopeOf } from "../services/featureRollout.js";

export { DEFAULT_FLAGS, DEFAULT_KILL_SWITCHES, FLAG_RECORD, FLAG_SCOPES };

const SHOPS_AT_ONCE = 8;
/** "Refer a shop" is a setting of the platform's own, but its page is in each shop's admin, so shops are told of it too. */
const OWN_LISTED = "refer";

const isLive = (row) => Boolean(row) && row.status === "live" && row.closing?.stage !== "deleted";
const hasWebsite = (row) => (PLANS[row.plan] ?? { shop: true }).shop === true;
const nameOf = (row) => row.pressName ?? row.shopId;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const nested = (values, path) => path.split(".").reduce((at, key) => at?.[key], values);

/** The first few shops to join, oldest first. A shop stays one of them for as long as it is live. */
export function firstFewOf(saved, rows) {
  const real = rows.filter((row) => row.testShop !== true);
  const kept = (saved?.firstFew ?? []).filter((id) => real.some((row) => row.shopId === id));
  const joined = (row) => String(row.liveAt ?? row.createdAt ?? "9999");
  const next = real.filter((row) => !kept.includes(row.shopId)).sort((a, b) => joined(a).localeCompare(joined(b)) || a.shopId.localeCompare(b.shopId));
  return [...kept, ...next.map((row) => row.shopId)].slice(0, FIRST_FEW);
}

/**
 * `bookings` and `ways` are the per-shop desks; `controls` saves the platform's own settings and `settings()` reads
 * them; `rollout` is the live reader (services/featureRollout.js), told to forget after each change.
 */
export function createFlagDesk({ admins, platformState, registry, shopData = null, activity = null, bookings = null, ways = null, controls = null, settings = async () => ({}), rollout = null, now = () => new Date() }) {
  const at = () => now().toISOString();

  async function read() {
    if (!platformState) throw new ControlError(503, "Platform state isn't set up here.");
    const [saved, rings, rows, own] = await Promise.all([platformState.get(FLAG_RECORD), platformState.get(RING_RECORD), registry.listShops(), settings()]);
    const shops = rows.filter(isLive);
    const withFew = { ...(saved ?? {}), firstFew: firstFewOf(saved, shops) };
    return { saved: withFew, rings: earlyRings(withFew, rings?.shops ?? {}), rows: shops, own: own ?? {} };
  }

  /** Whether a shop could have this feature at all: Bookings and the ways need a website. */
  const canHave = (feature, row) => feature.how !== "desk" || hasWebsite(row);
  /** Whether a desk feature is on in this shop now, from its registry row. */
  const deskHas = (feature, row) => (feature.id === "bookings" ? row.bookingsBeta === true : Array.isArray(row.waysBeta) && row.waysBeta.includes(feature.id));

  /** One feature's choice as it is now. A desk feature's shop-by-shop choices are read from the shops themselves. */
  function choiceOf(feature, { saved, rings, rows }) {
    const id = flagIdOf(feature);
    const scope = scopeOf(saved, id);
    if (feature.how !== "desk") return { scope, except: { ...exceptOf(saved, id) } };
    const except = {};
    for (const row of rows) if (canHave(feature, row) && deskHas(feature, row) !== inScope(scope, row, rings)) except[row.shopId] = deskHas(feature, row);
    return { scope, except };
  }

  /** The ids that are off for one shop, in the list's order. */
  function offFor(row, { saved, rings, own }) {
    const off = LISTED_FEATURES.filter((x) => !hasFlag(saved, flagIdOf(x), row, rings)).map((x) => x.id);
    return own.referrals?.on === false ? [...off, OWN_LISTED] : off;
  }

  /** The new features one shop has, in the list's order (hasFlag waits for what each one needs). */
  const onFor = (row, { saved, rings }) => NEW_FEATURES.filter((x) => hasFlag(saved, flagIdOf(x), row, rings)).map((x) => x.id);
  /** Whether a shop already knows both. */
  const knows = (row, state) => same(offFor(row, state), row.featuresOff ?? []) && same(onFor(row, state), row.featuresOn ?? []);

  function overview(state, more = {}) {
    const { saved, rings, rows, own } = state;
    return {
      features: FEATURES.map((x) => {
        if (x.how === "own") return { id: x.id, on: nested(own, x.setting) === true };
        const { scope, except } = choiceOf(x, state);
        return { id: x.id, scope, except };
      }),
      shops: rows.map((row) => ({ shopId: row.shopId, name: nameOf(row), testShop: row.testShop === true, first: inScope("canary", row, rings), website: hasWebsite(row) }))
        .sort((a, b) => a.testShop - b.testShop || a.name.localeCompare(b.name)),
      // Shops that haven't been told of the latest choices yet: their records couldn't be reached.
      behind: rows.filter((row) => !knows(row, state)).map((row) => ({ shopId: row.shopId, name: nameOf(row) })),
      last: saved.last ? { id: saved.last.id, change: saved.last.change, at: saved.last.at, by: saved.last.by } : null,
      killSwitches: DEFAULT_KILL_SWITCHES.map((k) => ({ ...k, paused: pausedIn(saved, k.id), updatedAt: saved.killSwitches?.[k.id]?.at ?? null, updatedBy: saved.killSwitches?.[k.id]?.by ?? null })),
      ...more,
    };
  }

  /** Brings the shops' own switches in line with a desk feature's choice. */
  async function applyDesk(claims, feature, choice, { rings, rows }) {
    const desk = feature.id === "bookings" ? bookings : ways;
    if (!desk) throw new ControlError(503, `${feature.name} isn't connected here.`);
    const problems = [];
    await eachInTurn(rows.filter((row) => canHave(feature, row)), SHOPS_AT_ONCE, async (row) => {
      const on = choice.except[row.shopId] ?? inScope(choice.scope, row, rings);
      if (on === deskHas(feature, row)) return;
      try {
        await desk.set(claims, { shopId: row.shopId, on, ...(feature.id === "bookings" ? {} : { way: feature.id }) });
      } catch (failure) {
        problems.push({ shopId: row.shopId, name: nameOf(row), problem: failure.message });
      }
    });
    return problems;
  }

  /** Tells one shop which features are off for it, and which new ones it has. Writes nothing when it already knows. */
  async function tell(row, state) {
    if (knows(row, state)) return false;
    const off = offFor(row, state), on = onFor(row, state);
    if (!shopData?.set) throw new Error("The shop's own records can't be reached from here.");
    if (!same(on, row.featuresOn ?? [])) {
      await shopData.set(row.shopId, FEATURES_DOC, { on }, { fields: ["on"] });
      await registry.updateShop(row.shopId, { featuresOn: on });
    }
    if (same(off, row.featuresOff ?? [])) return true;
    const kept = [];
    for (const id of off) if (featureOf(id).keeps && (await stillThere(shopData, row.shopId, id))) kept.push(id);
    await shopData.set(row.shopId, FEATURES_DOC, { off, kept }, { fields: ["off", "kept"] });
    if (hasWebsite(row)) await shopData.set(row.shopId, "settings/website", { featuresOff: off }, { fields: ["featuresOff"] });
    // Last, so a shop that couldn't be told all of it is tried again.
    await registry.updateShop(row.shopId, { featuresOff: off });
    return true;
  }

  async function tellAll(state) {
    const problems = [];
    await eachInTurn(state.rows, SHOPS_AT_ONCE, async (row) => {
      try { await tell(row, state); } catch (failure) { problems.push({ shopId: row.shopId, name: nameOf(row), problem: failure.message }); }
    });
    return problems;
  }

  const save = (saved) => platformState.set(FLAG_RECORD, saved);

  /** Only the shops that differ from the rollout need a line of their own. */
  const tidy = ({ scope, except }, { rings, rows }) => ({
    scope,
    except: Object.fromEntries(Object.entries(except).filter(([shopId, on]) => {
      const row = rows.find((r) => r.shopId === shopId);
      return row && on !== inScope(scope, row, rings);
    })),
  });

  /** The choice a request asks for, from the one there is now. */
  function wanted(feature, { scope, shopId, on }, state) {
    const id = flagIdOf(feature);
    const now_ = choiceOf(feature, state);
    if (shopId !== undefined) {
      const row = state.rows.find((r) => r.shopId === shopId);
      if (!row) throw new ControlError(404, "There's no live shop with that id.");
      if (typeof on !== "boolean") throw new ControlError(400, "Say whether it should be on or off.");
      if (on && !canHave(feature, row)) throw new ControlError(409, "This shop's plan has no website, so it can't have this.");
      return { choice: { ...now_, except: { ...now_.except, [shopId]: on } }, change: { shopId, name: nameOf(row), on } };
    }
    if (scope === undefined && on === true) {
      // On again: whoever had it before it went off, else every shop.
      const was = state.saved.flags?.[id]?.was;
      const choice = was ? { scope: was.scope, except: { ...was.except } } : { scope: "all", except: {} };
      return { choice, change: { scope: choice.scope, on: true } };
    }
    const next = scope === undefined && on === false ? "off" : scope;
    if (!FLAG_SCOPES.includes(next)) throw new ControlError(400, "Pick off, test, canary or all.");
    if (next === "off") return { choice: { scope: "off", except: {} }, change: { scope: "off", on: false } };
    // Choices made shop by shop stay. So does a shop that turned Bookings on for itself; one that simply never had the
    // feature is not a choice, so a wider rollout reaches it.
    const chosen = exceptOf(state.saved, id);
    const except = Object.fromEntries(Object.entries(now_.except).filter(([shop, has]) => has || chosen[shop] === false));
    return { choice: { scope: next, except }, change: { scope: next } };
  }

  /** Makes a feature's choice so, tells the shops, and remembers what it was. */
  async function choose(claims, by, feature, choice, change, state) {
    const id = flagIdOf(feature);
    const stamp = at();
    const before = choiceOf(feature, state);
    const next = tidy(choice, state);
    const isOff = (c) => c.scope === "off" && !Object.values(c.except).some(Boolean);
    const saved = {
      ...state.saved,
      flags: { ...(state.saved.flags ?? {}), [id]: { ...next, by, at: stamp, ...(isOff(next) ? { was: isOff(before) ? state.saved.flags?.[id]?.was ?? null : before } : {}) } },
      last: { id: feature.id, change, at: stamp, by, before },
    };
    await save(saved);
    const problems = feature.how === "desk" ? await applyDesk(claims, feature, next, state) : [];
    return { saved, problems };
  }

  /** One of the platform's own settings. platformControls.js has the last word, such as Launch before open sign-up. */
  async function chooseOwn(claims, by, feature, on, state) {
    if (typeof on !== "boolean") throw new ControlError(400, "Say whether it should be on or off.");
    if (!controls) throw new ControlError(503, "The platform's own settings aren't connected here.");
    const before = { on: nested(state.own, feature.setting) === true };
    await controls.saveSettings(claims, { values: { [feature.setting]: on } });
    const saved = { ...state.saved, last: { id: feature.id, change: { on }, at: at(), by, before } };
    await save(saved);
    return { saved, problems: [] };
  }

  return {
    /** Every feature with who has it, the live shops, the last change and the emergency switches. */
    async flags(claims) {
      adminOf(claims, admins, now().getTime());
      return overview(await read());
    },

    /**
     * One change: { id, scope } who has it; { id, on } off for everyone, or back to whoever had it; { id, shopId, on }
     * one shop; { undo: true } the last change; { again: true } shops not told yet; { id, paused } an emergency switch.
     * Answers with the whole page as it now is, and any shop that couldn't be told.
     */
    async setFlag(claims, ask = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const state = await read();
      const { id, scope, shopId, on, paused, undo, again } = ask;
      let feature = null, change = null, problems = [];
      if (DEFAULT_KILL_SWITCHES.some((k) => k.id === id)) {
        if (typeof paused !== "boolean") throw new ControlError(400, "Say whether it should be paused (true or false).");
        await save({ ...state.saved, killSwitches: { ...(state.saved.killSwitches ?? {}), [id]: { paused, by, at: at() } } });
      } else if (again !== true) {
        const last = state.saved.last;
        if (undo === true && !last) throw new ControlError(409, "There's nothing to undo.");
        feature = featureOf(undo === true ? last.id : id);
        if (!feature) throw new ControlError(404, "There's no feature with that id.");
        if (feature.how === "own") {
          change = { on: undo === true ? last.before.on : on };
          ({ problems } = await chooseOwn(claims, by, feature, change.on, state));
        } else {
          const { choice, change: said } = undo === true ? { choice: last.before, change: { undo: true, scope: last.before.scope } } : wanted(feature, { scope, shopId, on }, state);
          change = said;
          ({ problems } = await choose(claims, by, feature, choice, change, state));
        }
      }
      rollout?.forget();
      const told = await tellAll(await read());
      problems = [...problems, ...told.filter((t) => !problems.some((p) => p.shopId === t.shopId))];
      if (activity && again !== true) await activity.record(activityEntry({ at: at(), by, what: "flag-changed", shopId: change?.shopId ?? null, detail: { id: feature?.id ?? id, name: feature?.name ?? null, ...(change ?? { paused }), problems: problems.length } }));
      return overview(await read(), { problems });
    },

    /**
     * A shop the shop maker just finished: the features kept in its own folder are put as the page says, and it is told
     * what is off. Making a Services shop turns Bookings on by itself, which only "Nobody" overrides. Safe to repeat.
     * Problems are returned, never thrown.
     */
    async applyToNewShop(shopId) {
      const state = await read();
      const row = state.rows.find((r) => r.shopId === shopId);
      if (!row) return { shopId, turnedOn: [], problems: [] };
      if (!same(state.saved.firstFew, (await platformState.get(FLAG_RECORD))?.firstFew)) await save(state.saved);
      const turnedOn = [], problems = [];
      for (const feature of SHOP_FEATURES.filter((x) => x.how === "desk" && canHave(x, row))) {
        const scope = scopeOf(state.saved, flagIdOf(feature));
        const wants = exceptOf(state.saved, flagIdOf(feature))[shopId] ?? inScope(scope, row, state.rings);
        const has = deskHas(feature, row);
        if (wants === has || (has && scope !== "off")) continue;
        try {
          const desk = feature.id === "bookings" ? bookings : ways;
          await desk.apply({ shopId, on: wants, by: "rollout", ...(feature.id === "bookings" ? {} : { way: feature.id }) });
          if (wants) turnedOn.push(feature.id);
        } catch (failure) {
          problems.push({ id: feature.id, problem: failure.message });
        }
      }
      rollout?.forget();
      try { await tell((await registry.getShop(shopId)) ?? row, state); } catch (failure) { problems.push({ id: "features", problem: failure.message }); }
      return { shopId, turnedOn, problems };
    },
  };
}

//   GET  /api/control/flags: every feature, the shops, the last change and the emergency switches
//   POST /api/control/flags/set: one change (setFlag above lists what it takes)
export function flagRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/flags": (claims) => desk.flags(claims),
    "POST /api/control/flags/set": (claims, request) => desk.setFlag(claims, body(request)),
  };
}
