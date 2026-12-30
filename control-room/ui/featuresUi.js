// What shops get › Features (24 December 2026, Julian: "build on/off switches for all features in the control room").
// One switch per feature, drawn from control-room/features.js and what featureFlags.js answers. A switch works at
// once with Undo; it asks first only when a shop that uses the feature would lose it. The first half is plain
// reckoning (featuresUi.test.js), the second draws. Pure DOM through the `el` the page passes in.
import { FEATURES, FEATURE_GROUPS, featureOf } from "../features.js";
import { shopPicture } from "../shopPicture.js";
import { board, facts, picks, rows } from "./rows.js";
import { mark } from "./tiles.js";
import { icon } from "./todayUi.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const namesOf = (names) => (names.length < 3 ? names.join(" and ") : `${names[0]}, ${names[1]} and ${names.length - 2 === 1 ? names[2] : `${names.length - 2} more`}`);

// ── Who has what ──
/** Whether this scope reaches this shop. */
export const covers = (scope, shop) => scope === "all" || (scope !== "off" && shop.testShop) || (scope === "canary" && shop.first);
/** The shops that could have a feature: Bookings and the ways need a website. */
export const shopsFor = (feature, view) => view.shops.filter((s) => feature.how !== "desk" || s.website);
const choiceOf = (feature, view) => view.features.find((x) => x.id === feature.id) ?? { scope: "off", except: {}, on: false };
/** Whether one shop has a feature under a choice ({ scope, except }). */
export const hasIt = (choice, shop) => choice.except?.[shop.shopId] ?? covers(choice.scope, shop);
/** Whether a feature is on: for one shop, or for anybody. */
export function isOn(feature, view, shop = null) {
  const choice = choiceOf(feature, view);
  if (feature.how === "own") return choice.on === true;
  if (shop) return shopsFor(feature, view).includes(shop) && hasIt(choice, shop);
  // A switch in the shops' own folders (Bookings, the six ways) is on only where a shop really has it.
  const can = shopsFor(feature, view);
  return can.some((s) => hasIt(choice, s)) || (choice.scope !== "off" && !can.some((s) => covers(choice.scope, s)));
}
/** The feature this one can't work without, when that one is off. */
export function blockedBy(feature, view, shop = null) {
  const needs = feature.needs ? featureOf(feature.needs) : null;
  return needs && !isOn(needs, view, shop) ? needs : null;
}
/** The few words beside a switch, only when there is something to say. */
export function saidOf(feature, view, shop = null) {
  const needs = blockedBy(feature, view, shop);
  if (needs) return `Needs ${needs.name}`;
  if (feature.how === "own") return "";
  const choice = choiceOf(feature, view), { scope, except } = choice;
  if (shop) return !shopsFor(feature, view).includes(shop) ? "Needs a website" : except[shop.shopId] !== undefined ? "Only this shop" : "";
  if (!isOn(feature, view)) return "";
  const own = Object.values(except), more = own.filter(Boolean).length, less = own.length - more;
  if (scope === "all") return less ? `All but ${plural(less, "shop")}` : "";
  // Counted when some of the shops it was given to go without.
  if (scope === "off" || less) return `Only ${plural(shopsFor(feature, view).filter((s) => hasIt(choice, s)).length, "shop")}`;
  const words = scope === "test" ? "Test shops" : "First few shops";
  return more ? `${words} and ${more} more` : words;
}
/** The shops that have a feature now and would not after `next` ({ scope, except }). */
export const losing = (feature, view, next) => shopsFor(feature, view).filter((s) => hasIt(choiceOf(feature, view), s) && !hasIt(next, s));
/** The choice after picking who has it, kept in step with featureFlags.js `wanted`: shops given it by hand stay. */
export const pickedScope = (feature, view, scope) => (scope === "off" ? { scope, except: {} } : { scope, except: Object.fromEntries(Object.entries(choiceOf(feature, view).except).filter(([, on]) => on)) });
export const flippedShop = (feature, view, shopId, on) => { const { scope, except } = choiceOf(feature, view); return { scope, except: { ...except, [shopId]: on } }; };

/** What the last change did, in a few words. */
export function changeSaid(change) {
  if (!change) return "";
  const to = { off: "Off for every shop", test: "On for the test shops", canary: "On for the first few shops", all: "On for every shop" };
  if (change.undo) return change.on === undefined ? "Put back as it was" : change.on ? "Turned on" : "Turned off";
  if (change.name) return `${change.on ? "On" : "Off"} for ${change.name}`;
  if (change.scope) return change.on === true && change.scope !== "all" ? "On again, for the shops that had it" : to[change.scope] ?? "Changed";
  return change.on ? "Turned on" : "Turned off";
}
/** "Today, 4:52 PM", "Yesterday, 9:10 AM" or "Dec 3". */
export function whenSaid(at, now = new Date()) {
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const then = new Date(at), days = Math.round((day(now) - day(then)) / 86_400_000);
  const time = then.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
  return days === 0 ? `Today, ${time}` : days === 1 ? `Yesterday, ${time}` : then.toLocaleDateString("en", { month: "short", day: "numeric", ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/** What a feature is holding in the shops that would lose it: "14 members pay every month". */
const HELD = {
  bookings: (n) => `${plural(n, "booking is", "bookings are")} coming up`, memberships: (n) => `${plural(n, "member pays", "members pay")} to belong`,
  rentals: (n) => `${plural(n, "rental is", "rentals are")} out or coming up`, repeats: (n) => `${plural(n, "repeat order is", "repeat orders are")} running`, wallview: (n) => `${plural(n, "product shows", "products show")} on a wall`, shopcard: (n) => `${plural(n, "customer has", "customers have")} a card`, giftcards: (n) => `${plural(n, "card still has", "cards still have")} money on ${n === 1 ? "it" : "them"}`,
  ads: (n) => `${plural(n, "ad isn’t", "ads aren’t")} ended yet`,
};
/** What to ask before these shops lose a feature, or null when nobody would notice. */
export function askBefore(feature, lose, use) {
  if (!lose.length || feature.how === "own") return null;
  if (!use) return { users: [], held: null, unsure: "Colophon couldn’t check who uses it just now." };
  const ids = new Set(use.use[feature.id] ?? []);
  const users = lose.filter((s) => ids.has(s.shopId));
  if (users.length) {
    const n = users.reduce((sum, s) => sum + (use.counts?.[feature.id]?.[s.shopId] ?? 0), 0);
    return { users, held: n && HELD[feature.id] ? HELD[feature.id](n) : null, unsure: null };
  }
  if (use.unseen.includes(feature.id)) return { users: [], held: null, unsure: "Colophon can’t see who uses this one, so a shop may be using it." };
  const unread = lose.filter((s) => use.unread.some((u) => u.shopId === s.shopId));
  return unread.length ? { users: [], held: null, unsure: `${namesOf(unread.map((s) => s.name))} couldn’t be checked, so ${unread.length === 1 ? "it" : "they"} may be using it.` } : null;
}
/** Whether a feature shows under the picked pill and the typed words. */
export function shows(feature, view, { show, typed, shop, use }) {
  if (typed && !`${feature.name} ${feature.line} ${feature.group}`.toLowerCase().includes(typed)) return false;
  if (show === "all") return true;
  const on = isOn(feature, view, shop) && !blockedBy(feature, view, shop);
  if (show === "off") return !on;
  if (show === "some") return on && feature.how !== "own" && (choiceOf(feature, view).scope !== "all" || Object.keys(choiceOf(feature, view).except).length > 0);
  const users = use?.use[feature.id] ?? [];
  return on && view.shops.some((s) => users.includes(s.shopId) && (!shop || s === shop) && hasIt(choiceOf(feature, view), s));
}

// ── The page ──
const WHO = [["all", "Every shop"], ["canary", "First few"], ["test", "Test shops"], ["off", "Nobody"]];
const PAUSE_MARKS = { "plaid-sync": ["card", "sky"], "bulk-email": ["mail", "lilac"], "shop-provisioning": ["shops", "mint"], "shop-helper-calls": ["spark", "apricot"] };

/**
 * Draws into `host`. `api(method, path, body)` asks the platform; `room` holds the panel and the questions;
 * `websiteOf(shopId)` gives a shop's picture; `extra(feature)` answers more for a feature's panel ({ nodes }, or null);
 * `onPause(switch, paused)` answers whether an emergency switch moved; `onChange` hears of every change, and
 * `onView` of every reading of the switches.
 */
export function createFeaturesPage({ el, api, host, room, websiteOf, extra = async () => null, onPause, onChange = () => {}, onView = () => {}, openShop, now = () => new Date() }) {
  let view = null, use = null, useAsked = null, shop = null, wantShop = null, show = "all", typed = "", busy = false, look = {}, open = null;
  const fill = (node, ...kids) => node.replaceChildren(...kids.filter(Boolean));
  const btn = (words, className, onClick, props = {}) => { const b = el("button", { type: "button", className, textContent: words, ...props }); b.addEventListener("click", onClick); return b; };
  const flipper = (key, on, label, onClick, off = false) => { const b = el("button", { type: "button", className: "fx-switch", role: "switch", ariaChecked: String(on), ariaLabel: label, disabled: off, dataset: { key } }, el("i")); b.addEventListener("click", () => { if (!busy) onClick(b); }); return b; };
  const markOf = (feature) => mark({ el }, feature.icon, feature.tint);
  const faceOf = (s) => shopPicture({ name: s.name, website: websiteOf(s.shopId), size: "small" });

  const panel = el("dialog", { className: "fx-panel" }), question = el("dialog", { className: "fx-ask" }), toast = el("div", { className: "fx-toast", role: "status", popover: "manual" });
  for (const d of [panel, question]) d.addEventListener("click", (event) => { if (event.target === d) d.close(); });
  panel.addEventListener("close", () => { open = null; });
  room.append(panel, question, toast);
  panel.setAttribute("aria-labelledby", "fx-panel-title");
  question.setAttribute("aria-labelledby", "fx-ask-title");

  // The page's fixed parts; draw() fills them.
  const top = el("div", { className: "fx-top" }), behind = el("div"), groups = el("div", { className: "fx-groups" }), pauses = el("div", { className: "fx-pauses" });
  const search = el("input", { type: "search", placeholder: "Find a feature", ariaLabel: "Find a feature", autocomplete: "off" });
  search.addEventListener("input", () => { typed = search.value.trim().toLowerCase(); drawGroups(); });
  const chooser = el("select", { className: "rp-select" });
  chooser.addEventListener("change", () => pickShop(chooser.value));
  const narrow = el("div");
  const bar = el("div", { className: "fx-bar" }, search, narrow, el("label", {}, "Switches for", chooser));

  let timer;
  function say(words, undo) {
    fill(toast, el("span", { textContent: words }), undo ? btn("Undo", "", () => change({ undo: true })) : null);
    // A popover opened after a dialog sits above it.
    if (toast.matches?.(":popover-open")) toast.hidePopover();
    toast.showPopover?.();
    clearTimeout(timer);
    timer = setTimeout(() => { if (toast.matches?.(":popover-open")) toast.hidePopover(); }, undo ? 9000 : 6000);
  }

  /** Redraws, keeping the keyboard where it was. */
  function draw() {
    const key = document.activeElement?.dataset?.key;
    const inPanel = panel.contains(document.activeElement);
    drawTop(); drawBar(); drawBehind(); drawGroups(); drawPauses();
    if (open) drawPanel();
    if (key) (inPanel ? panel : host).querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }

  async function change(ask, control = null) {
    if (busy) return;
    busy = true;
    host.setAttribute("aria-busy", "true");
    if (control) { control.setAttribute("aria-checked", String(control.getAttribute("aria-checked") !== "true")); control.dataset.busy = ""; }
    let words = null, undo = false;
    try {
      const answer = await api("POST", "/control/flags/set", ask);
      view = answer;
      onView(view);
      syncShop();
      const stuck = answer.problems ?? [];
      const said = answer.last && !ask.again ? `${featureOf(answer.last.id)?.name}: ${lower(changeSaid(answer.last.change))}.` : stuck.length ? "" : "Every shop knows now.";
      words = [said, stuck.length ? `${namesOf(stuck.map((p) => p.name))} couldn’t be told yet.` : ""].filter(Boolean).join(" ");
      undo = ask.undo !== true && ask.again !== true;
    } catch (failure) { words = failure.message; }
    busy = false;
    host.removeAttribute("aria-busy");
    draw();
    say(words, undo);
    onChange(ask);
  }
  const lower = (words) => words.charAt(0).toLowerCase() + words.slice(1);

  /** Makes the change, asking first when somebody would lose something they use. */
  async function carefully(feature, next, ask, control, who = null) {
    if (busy) return;
    const lose = losing(feature, view, next);
    if (lose.length && !use) { control?.setAttribute("data-busy", ""); await readUse(); control?.removeAttribute("data-busy"); }
    const asked = askBefore(feature, lose, use);
    if (!asked) return change(ask, control);
    drawQuestion(feature, asked, who, () => change(ask, control));
  }

  function flip(feature, control) {
    const on = isOn(feature, view, shop);
    if (feature.how === "own") return change({ id: feature.id, on: !on }, control);
    if (shop) return carefully(feature, flippedShop(feature, view, shop.shopId, !on), { id: feature.id, shopId: shop.shopId, on: !on }, control, shop);
    return on ? carefully(feature, { scope: "off", except: {} }, { id: feature.id, on: false }, control) : change({ id: feature.id, on: true }, control);
  }

  // ── The top: every feature as a square, and the last change ──
  function drawTop() {
    const list = FEATURES.filter((x) => !(shop && x.how === "own"));
    const live = (x) => isOn(x, view, shop) && !blockedBy(x, view, shop);
    const state = (x) => (!live(x) ? "off" : !shop && x.how !== "own" && (choiceOf(x, view).scope !== "all" || Object.keys(choiceOf(x, view).except).length) ? "some" : "on");
    const phone = window.matchMedia?.("(max-width: 767px)").matches;
    const said = { on: "on", some: "on for some shops", off: "off" };
    const last = view.last ? featureOf(view.last.id) : null;
    fill(top,
      el("section", { className: "fx-hero", ariaLabel: "Every feature" },
        el("div", { className: "fx-herotop" },
          el("div", {}, el("h2", { textContent: shop ? shop.name : "Every shop" }), el("p", { className: "cr-figure" }, String(list.filter(live).length), el("small", { textContent: ` of ${list.length} on` }))),
          el("ul", { className: "fx-key", ariaHidden: "true" }, el("li", {}, el("i"), "On"), shop ? null : el("li", { dataset: { is: "some" } }, el("i"), "Some shops"), el("li", { dataset: { is: "off" } }, el("i"), "Off"))),
        el("div", { className: "fx-wall" }, ...FEATURE_GROUPS.filter((g) => g.features.some((x) => list.includes(x))).map((g) => el("div", { className: "fx-col" },
          el("div", { className: "fx-bricks" }, ...g.features.map((x) => {
            const dataset = { tint: g.tint, is: state(x), key: `square-${x.id}` };
            // Too small to press on a phone, where every feature has its own row just below: there they are only a picture.
            return phone ? el("i", { ariaHidden: "true", dataset }) : btn("", "", () => openPanel(x.id), { title: x.name, ariaLabel: `${x.name}, ${said[state(x)]}`, dataset });
          })),
          el("span", { textContent: g.name }))))),
      last ? el("section", { className: "fx-last" }, el("h2", { textContent: "Last change" }),
          el("div", { className: "fx-lastrow" }, markOf(last), el("div", {}, el("p", { className: "fx-lastname", textContent: last.name }), el("p", { textContent: changeSaid(view.last.change) }))),
          el("div", { className: "fx-lastfoot" }, el("span", { textContent: whenSaid(view.last.at, now()) }), btn("Open", "rp-btn cr-outline cr-row-btn", () => openPanel(last.id), { ariaLabel: `Open ${last.name}` }), view.last.change?.undo ? null : btn("Undo", "rp-btn rp-btn-primary cr-row-btn", () => change({ undo: true })))) : null);
  }

  function drawBar() {
    const choices = [["all", "All"], ["used", "In use"], ...(shop ? [] : [["some", "Some shops"]]), ["off", "Off"]].map(([id, words]) => ({ id, words }));
    fill(narrow, picks({ el }, choices, show, async (id) => { show = id; if (id === "used" && !use) { drawGroups(); await readUse(); } drawGroups(); }));
    const option = (s) => el("option", { value: s.shopId, textContent: s.name, selected: shop?.shopId === s.shopId });
    const part = (label, list) => (list.length ? el("optgroup", { label }, ...list.map(option)) : null);
    fill(chooser, el("option", { value: "", textContent: "Every shop", selected: !shop }), part("Shops", view.shops.filter((s) => !s.testShop)), part("Test shops", view.shops.filter((s) => s.testShop)));
  }

  function drawBehind() {
    fill(behind, view.behind.length ? el("p", { className: "fx-behind", role: "status" }, el("span", { textContent: `${namesOf(view.behind.map((b) => b.name))} ${view.behind.length === 1 ? "hasn’t" : "haven’t"} been told of the latest switches yet.` }), btn("Tell them now", "cr-link-btn", () => change({ again: true }))) : null);
  }

  function rowOf(feature) {
    const blocked = blockedBy(feature, view, shop), cant = shop && !shopsFor(feature, view).includes(shop);
    const on = isOn(feature, view, shop) && !blocked;
    const words = !blocked && look[feature.id] ? `${look[feature.id]} to look at` : saidOf(feature, view, shop);
    return el("li", {}, el("div", { className: "fx-row", dataset: { off: String(!on) } }, markOf(feature),
      el("div", { className: "cr-row-words" }, el("h3", {}, btn(feature.name, "cr-row-open", () => openPanel(feature.id), { dataset: { key: `open-${feature.id}` } })), el("p", { textContent: feature.line })),
      words ? el("span", { className: "fx-said", dataset: !blocked && look[feature.id] ? { tint: "apricot" } : {}, textContent: words }) : null,
      flipper(`flip-${feature.id}`, on, feature.name, (b) => flip(feature, b), Boolean(blocked || cant))));
  }
  function drawGroups() {
    if (show === "used" && !use) { groups.dataset.one = "true"; return fill(groups, el("div", {}, board({ el }, { className: "fx-none", title: useAsked ? "Reading who uses what" : "Who uses what couldn’t be read", lead: useAsked ? "This takes a few seconds." : "Try again in a minute." }))); }
    const list = FEATURE_GROUPS.map((g) => ({ ...g, features: g.features.filter((x) => !(shop && x.how === "own") && shows(x, view, { show, typed, shop, use })) })).filter((g) => g.features.length);
    // Two columns of about the same height, in reading order.
    const cols = [[], []], tall = [0, 0];
    for (const g of list) { const c = tall[0] <= tall[1] ? 0 : 1; cols[c].push(board({ el }, { title: g.name }, el("ul", { className: "cr-rows" }, ...g.features.map(rowOf)))); tall[c] += g.features.length + 1; }
    groups.dataset.one = String(list.length < 2);
    if (list.length) return fill(groups, ...cols.filter((c) => c.length).map((c) => el("div", {}, ...c)));
    const none = typed ? ["No feature matches", "Try another word."] : show === "off" ? ["Nothing is off", shop ? `${shop.name} has everything.` : "Every feature is on for somebody."] : show === "used" ? ["Nothing in use yet", "A feature shows here once a shop uses it."] : ["Every shop has the same", "A feature only some shops have shows here."];
    fill(groups, el("div", {}, board({ el }, { className: "fx-none", title: none[0], lead: none[1] })));
  }

  // ── Below the switches: what stops one thing everywhere, and what is never off ──
  function drawPauses() {
    fill(pauses, shop ? null : board({ el }, { title: "Pause for everybody", lead: "For an emergency. Stops one thing in every shop at once, until you start it again." },
      rows({ el }, view.killSwitches.map((k) => {
        const words = k.onOff ? (k.paused ? "Turn on" : "Turn off") : k.paused ? "Start again" : "Pause";
        const b = btn(words, `rp-btn ${k.paused ? "rp-btn-primary" : "cr-outline"} cr-row-btn`, async () => { if (!busy && (await onPause(k, !k.paused))) await load(); }, { ariaLabel: `${words}: ${k.label}` });
        const [name, tint] = PAUSE_MARKS[k.id] ?? ["grid", "paper"];
        return { mark: name, tint, title: k.label, sub: k.summary, level: k.paused ? "bad" : "good", words: k.onOff ? (k.paused ? "Off" : "On") : k.paused ? "Paused" : "Running", action: b };
      }), { label: "Pause for everybody" })),
    el("section", { className: "cr-tile cr-board-tile fx-always" }, mark({ el }, "lock"), el("div", { className: "cr-row-words" }, el("h2", { textContent: "Always on" }), el("p", { className: "cr-board-lead", textContent: "Products, orders, checkout, card payments, shipping, sales tax, customers, backups and sign-in. A shop can’t run without them." }))));
  }

  // ── One feature, from the side ──
  const then = (list) => el("ul", { className: "fx-then" }, ...list.filter(Boolean).map(([name, words]) => el("li", {}, icon(name, 20), el("span", { textContent: words }))));
  const leaves = (feature) => feature.gone ?? (feature.keeps ? "It leaves the shop’s website. The owner keeps its page while there’s something to look after." : "It leaves the shop’s menu and website.");
  let extras = { id: null, node: null }, allShown = false, sought = "";
  function openPanel(id) {
    const fresh = open !== id;
    open = id;
    if (fresh) { allShown = false; sought = ""; extras = { id, node: null }; extra(featureOf(id)).then((nodes) => { if (open === id && nodes) { extras = { id, node: nodes }; drawPanel(); } }).catch(() => {}); }
    drawPanel();
    if (!panel.open) { panel.showModal(); panel.scrollTop = 0; }
    if (!use) readUse().then(() => { if (open === id) drawPanel(); });
  }
  function drawPanel() {
    const feature = featureOf(open);
    if (!feature) return;
    const at = panel.scrollTop, choice = choiceOf(feature, view), own = feature.how === "own";
    const users = use?.use[feature.id] ?? [], counts = use?.counts?.[feature.id] ?? {};
    const can = shopsFor(feature, view);
    const using = can.filter((s) => users.includes(s.shopId) && hasIt(choice, s)).length;
    const needs = blockedBy(feature, view);
    const line = (s) => {
      const has = hasIt(choice, s), uses = users.includes(s.shopId), n = counts[s.shopId];
      return el("li", {}, faceOf(s), el("div", { className: "cr-row-words" }, el("h3", {}, btn(s.name, "cr-row-open", () => { panel.close(); openShop(s.shopId); })), uses || s.testShop ? el("p", { textContent: [s.testShop ? "Test shop" : null, uses ? (has ? (n && HELD[feature.id] ? HELD[feature.id](n) : "Uses it") : "Used it. Its work is kept") : null].filter(Boolean).join(", ") }) : null),
        flipper(`one-${s.shopId}`, has, `${feature.name} for ${s.name}`, (b) => carefully(feature, flippedShop(feature, view, s.shopId, !has), { id: feature.id, shopId: s.shopId, on: !has }, b, s)));
    };
    const sorted = [...can].sort((a, b) => users.includes(b.shopId) - users.includes(a.shopId) || a.testShop - b.testShop || a.name.localeCompare(b.name));
    const list = el("ul", { className: "fx-shops" });
    const more = el("div");
    const drawList = () => {
      const found = sorted.filter((s) => !sought || s.name.toLowerCase().includes(sought));
      const cut = allShown || sought ? found.length : 10;
      fill(list, ...found.slice(0, cut).map(line));
      fill(more, found.length > cut ? btn(`Show ${found.length - cut} more`, "cr-link-btn", () => { allShown = true; drawList(); }) : !found.length ? el("p", { className: "cr-board-lead", textContent: sought ? "No shop by that name." : "No shop yet." }) : null);
    };
    let finder = null;
    if (can.length > 10) {
      finder = el("input", { type: "search", className: "fx-find", placeholder: "Find a shop", ariaLabel: "Find a shop", value: sought, dataset: { key: "find-shop" } });
      finder.addEventListener("input", () => { sought = finder.value.trim().toLowerCase(); drawList(); });
    }
    drawList();
    fill(panel,
      el("div", { className: "fx-panelhead" }, markOf(feature), el("div", {}, el("h2", { id: "fx-panel-title", textContent: feature.name }), el("p", { textContent: feature.line })), (() => { const b = btn("", "cr-round", () => panel.close(), { ariaLabel: "Close" }); b.append(icon("x", 20)); return b; })()),
      needs ? el("section", { className: "fx-card fx-needs", dataset: { tint: "apricot" } }, el("p", { textContent: `This needs ${needs.name}, which is off for every shop.` }), btn(`Open ${needs.name}`, "cr-link-btn", () => openPanel(needs.id))) : null,
      own ? el("section", { className: "fx-card fx-ownrow" }, el("h3", { textContent: choice.on ? "On" : "Off" }), flipper(`own-${feature.id}`, choice.on === true, feature.name, (b) => flip(feature, b)))
        : el("section", { className: "fx-card" }, el("h3", { textContent: "Who has it" }), el("div", { className: "fx-who", role: "group", ariaLabel: `Who has ${feature.name}` }, ...WHO.map(([id, words]) => btn(words, "", () => { if (id !== choice.scope || (id === "off" && isOn(feature, view))) carefully(feature, pickedScope(feature, view, id), { id: feature.id, scope: id }); }, { ariaPressed: String(choice.scope === id), dataset: { key: `who-${id}` } })))),
      extras.id === feature.id ? extras.node : null,
      el("section", { className: "fx-card" }, el("h3", { textContent: "When it’s off" }), then([["list", own ? "New shops no longer see it." : leaves(feature)], ["shield", feature.kept]])),
      own ? null : el("section", { className: "fx-card" }, el("div", { className: "fx-cardhead" }, el("h3", { textContent: "Shop by shop" }), el("span", { textContent: !use ? (useAsked ? "Reading who uses it" : "") : use.unseen.includes(feature.id) ? "" : using ? `${plural(using, "shop uses", "shops use")} it` : "Nobody uses it yet" })), finder, list, more));
    panel.scrollTop = at;
  }

  function drawQuestion(feature, { users, held, unsure }, who, yes) {
    const go = btn("Turn it off", "rp-btn rp-btn-primary", () => { question.close(); yes(); });
    const no = btn("Keep it on", "rp-btn cr-outline", () => question.close());
    fill(question,
      el("div", { className: "fx-askhead" }, markOf(feature), el("h2", { id: "fx-ask-title", textContent: `Turn off ${feature.name}${who ? ` for ${who.name}` : ""}?` })),
      el("div", { className: "fx-whouses" }, users.length ? el("div", { className: "fx-faces" }, ...users.slice(0, 4).map(faceOf)) : null,
        el("p", {}, ...(users.length ? [el("b", { textContent: users.length < 4 ? `${namesOf(users.map((s) => s.name))} ${users.length === 1 ? "uses" : "use"} it` : `${users.length} shops use it` }), held ? el("br") : null, held ? `${held}.` : null] : [unsure]))),
      then([["list", feature.gone ?? (feature.keeps ? "It leaves the shop’s website straight away. The owner keeps its page while there’s something to look after." : "It leaves the shop’s menu and website straight away.")], ["shield", feature.kept], ["refresh", "Nothing is deleted. Turn it back on any time."]]),
      el("div", { className: "fx-askfoot" }, no, go));
    question.showModal();
    no.focus();
  }

  // ── Reading ──
  function readUse() {
    useAsked ??= api("GET", "/control/features/use").then((found) => { use = found; }).catch(() => {}).finally(() => { useAsked = null; if (view && show === "used") drawGroups(); });
    return useAsked;
  }
  const syncShop = () => { shop = view.shops.find((s) => s.shopId === (wantShop ?? "")) ?? null; if (shop && show === "some") show = "all"; };
  function pickShop(shopId) { wantShop = shopId || null; if (view) { syncShop(); draw(); } }

  async function load() {
    view = await api("GET", "/control/flags");
    onView(view);
    syncShop();
    if (!host.contains(top)) fill(host, top, bar, behind, groups, pauses);
    draw();
    readUse();
  }
  return {
    load, pickShop, openPanel,
    /** How many things to look at a feature has: { bookings: 2 }. */
    setLook(next) { look = next; if (view) drawGroups(); },
    close() { for (const d of [panel, question]) if (d.open) d.close(); if (toast.matches?.(":popover-open")) toast.hidePopover(); },
  };
}

/** What a feature's panel adds for Bookings: this month's figures and what needs a look (bookingsBeta.js `overview`). */
export function bookingsExtra({ el, view, moneyWords, onOpen }) {
  const month = new Date(`${view.month}-01T12:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC" });
  const cancelled = view.shops.reduce((n, s) => n + (s.month?.cancelled ?? 0), 0), missed = view.shops.reduce((n, s) => n + (s.month?.noShows ?? 0), 0);
  return el("div", { className: "fx-extra" },
    view.needsLook.length ? el("section", { className: "fx-card", dataset: { tint: "apricot" } }, el("h3", { textContent: "Needs a look" }), rows({ el }, view.needsLook.map((n) => ({ title: n.pressName, open: () => onOpen(n.shopId), sub: n.why })))) : null,
    view.totals.bookings ? el("section", { className: "fx-card" }, el("h3", { textContent: month }), facts({ el }, [["Bookings", String(view.totals.bookings)], ["Kept by shops", moneyWords(view.totals.money)], cancelled ? ["Cancelled", String(cancelled)] : null, missed ? ["Didn’t come", String(missed)] : null])) : null);
}
/** What it adds for one of the six ways: the shops that asked for it when they joined and don't have it. */
export function askedExtra({ el, view, id, websiteOf, onOpen }) {
  const asked = view.shops.filter((s) => s.asked.includes(id) && !s.ways.includes(id));
  return asked.length ? el("section", { className: "fx-card" }, el("h3", { textContent: "Asked for it when they joined" }), rows({ el }, asked.map((s) => ({ shop: { name: s.pressName, website: websiteOf(s.shopId) }, title: s.pressName, open: () => onOpen(s.shopId) })))) : null;
}
