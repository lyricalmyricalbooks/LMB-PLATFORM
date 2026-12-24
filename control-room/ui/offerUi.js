// What shops get (control-room/README.md "Redesign four", step 4): the starter websites as pictures with one switch each,
// then features, apps, emails and search as plain rows. Pure DOM through the `el` the page passes in; the figures come
// from the desks named in app.js, and every switch calls back there, where a yes or no is asked first.
import { shopPicture } from "../shopPicture.js";
import { blank, board, facts, nothing, pair, picks, rows } from "./rows.js";
import { adRow } from "./shopRecordUi.js";
import { mark } from "./tiles.js";
import { icon } from "./todayUi.js";

const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
/** "Moth Press", "Moth Press and Kestrel", "Moth Press, Kestrel and 3 more". */
export function namesLine(names, most = 2) {
  if (names.length <= most) return names.join(" and ");
  if (names.length === most + 1) return `${names.slice(0, most).join(", ")} and ${names[most]}`;
  return `${names.slice(0, most).join(", ")} and ${names.length - most} more`;
}

/** One switch. It never moves by itself: `onAsk(next)` asks first, and the page is drawn again after a yes. */
export function offerSwitch({ el }, on, label, onAsk) {
  const b = el("button", { type: "button", className: "cr-flip", role: "switch", ariaChecked: String(on), ariaLabel: label }, el("i", { ariaHidden: "true" }));
  b.addEventListener("click", async () => {
    b.disabled = true;
    try { await onAsk(!on); } finally { b.disabled = false; }
  });
  return b;
}

/** Bars that compare: { words, n, of, note }. The words beside each bar say it all, so the bar is decoration. */
export const bars = ({ el }, list) => el("ul", { className: "cr-compare" }, ...list.map((row) => el("li", {},
  el("div", { className: "cr-compare-words" }, el("h3", { textContent: row.words }), el("span", { textContent: row.end ?? `${row.n} of ${row.of}` })),
  el("span", { className: "cr-meter", ariaHidden: "true" }, el("i", { style: `width: ${row.of ? Math.min(100, (row.n / row.of) * 100) : 0}%` })),
  row.note ? el("p", { textContent: row.note }) : null)));

// ── Websites ──
/** Under a starter's name: who wears it, or that it waits for a yes. */
export function starterLine(starter, wearing) {
  if (starter.state === "waiting") return "New, waiting for your yes";
  const shops = wearing === null ? "" : wearing ? plural(wearing, "shop") : "No shops yet";
  return starter.state === "hidden" ? ["Hidden", shops].filter(Boolean).join(", ") : shops;
}
/** The line under the page's title. */
export function startersLine(starters) {
  const shown = starters.filter((s) => s.state === "shown").length;
  const waiting = starters.filter((s) => s.state === "waiting").length;
  return `Shops pick from ${plural(shown, "starter website")}${waiting ? `. ${waiting === 1 ? "A new one waits" : `${waiting} new ones wait`} for your yes` : ""}`;
}
/** What the page sends to save: every starter in order. One still waiting for a yes stays waiting unless it is `decided`. */
export const startersToSave = (starters, decided = null) => starters.map((s) => ({
  id: s.id, shown: s.state === "shown", fresh: s.fresh === true,
  ...(s.state === "waiting" && s.id !== decided ? { waiting: true } : {}),
  hiddenStyles: (s.styles ?? []).filter((x) => !x.own && !x.shown).map((x) => x.id),
}));

const ownStyle = (starter) => (starter.styles.find((x) => x.own) ?? starter.styles[0]).id;

export function renderStarters({ el, starters, wearersOf, scores, onOpen, onShow }) {
  const cards = starters.map((s) => {
    const wearing = wearersOf(s.id);
    const name = el("button", { type: "button", className: "cr-row-open", textContent: s.name });
    name.addEventListener("click", () => onOpen(s));
    return el("li", { className: "cr-offer-card", dataset: { state: s.state } },
      shopPicture({ name: s.name, website: { starter: s.id, style: ownStyle(s) }, off: s.state === "hidden", size: "offer" }),
      el("div", { className: "cr-offer-foot" },
        el("div", {}, el("h2", {}, name, s.fresh ? el("span", { className: "cr-offer-new", textContent: "New" }) : null), el("p", { textContent: starterLine(s, wearing ? wearing.length : null) })),
        offerSwitch({ el }, s.state === "shown", `Show ${s.name} to shops`, (on) => onShow(s, on))));
  });
  // What is worth knowing, one line each: a newer version some shops haven't taken, and a starter that tested slow.
  const news = [];
  for (const s of starters) {
    const older = (wearersOf(s.id) ?? []).filter((w) => w.version < s.version);
    if (older.length) news.push({ mark: "up", title: `${s.name} has a newer version`, sub: `${namesLine(older.map((w) => w.pressName))} ${older.length === 1 ? "is" : "are"} still on the old one. Studio offers ${older.length === 1 ? "it" : "them"} the new one.`, starter: s, go: "See what changed" });
    const below = scores?.starters?.[s.id]?.below ?? [];
    if (below.length) news.push({ mark: "alert", title: `${s.name} tested ${below.length > 1 ? "low" : below[0] === "speed" ? "slow" : "low for accessibility"}`, sub: "Google tests each starter's sample shop on Sundays. Shops can still pick it.", starter: s, go: "See the test" });
  }
  return [
    el("ul", { className: "cr-offer-grid" }, ...cards),
    news.length ? el("section", { className: "cr-tile cr-offer-news", ariaLabel: "Worth knowing" }, rows({ el }, news.map((n) => {
      const go = el("button", { type: "button", className: "rp-btn rp-btn-primary cr-row-btn", textContent: n.go, ariaLabel: `${n.go}: ${n.title}` });
      go.addEventListener("click", () => onOpen(n.starter));
      return { mark: n.mark, title: n.title, sub: n.sub, action: go };
    }))) : null,
  ];
}

// What Mix your own offers, in the words the shop shows (apps/shop studio/starterMaker/mixYourOwn.ts; a test keeps them in step).
export const MIX_WORDS = Object.freeze({
  feel: { calm: "Calm", soft: "Soft", bold: "Bold", crisp: "Crisp" },
  colour: { forest: "Forest", berry: "Berry", ink: "Ink", night: "Night", clay: "Clay", sand: "Sand", logo: "Their logo's colours" },
  opening: { photo: "Big photo", four: "Four photos", beside: "Side by side", row: "Headline first", card: "Words on a card", top: "Photo on top" },
});

/** Where live shops' websites came from: `worn` is /control/live-looks. A starter no longer offered counts as something else. */
export function websiteChoices(worn, starters) {
  const wearing = starters.map((s) => ({ name: s.name, n: worn.looks.find((look) => look.id === s.id)?.count ?? 0 })).filter((s) => s.n).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const starter = wearing.reduce((sum, s) => sum + s.n, 0);
  const mix = worn.mixes?.count ?? 0;
  return { shops: worn.shops, starter, mix, other: Math.max(0, worn.shops - starter - mix), top: wearing.filter((s) => s.n === wearing[0].n) };
}

/** Which websites owners choose: a starter, a mix or their own, then what the mixes have in common. */
export function renderChoices({ el, worn, starters }) {
  const c = websiteChoices(worn, starters);
  const chosen = board({ el }, { title: "What shops chose", aside: c.shops ? plural(c.shops, "live shop") : null },
    c.shops ? bars({ el }, [
      { words: "A starter website", n: c.starter, of: c.shops, note: c.top.length ? `Most chosen: ${namesLine(c.top.map((s) => s.name))}` : null },
      { words: "Mix your own", n: c.mix, of: c.shops },
      { words: "Something else", n: c.other, of: c.shops, note: c.other ? "Their own design, or a look we no longer offer" : null },
    ]) : nothing({ el }, "No shop is live yet", "This fills in when the first shop opens its website."));
  if (!c.mix) return [chosen];
  const top = (part) => {
    const first = worn.mixes[part].filter((x) => x.count === worn.mixes[part][0].count);
    return { end: `${first[0]?.count ?? 0} of ${c.mix}`, title: namesLine(first.map((x) => MIX_WORDS[part][x.id] ?? "Something else")) };
  };
  return [pair({ el }, "even", chosen, board({ el }, { title: "Popular in Mix your own", aside: plural(c.mix, "shop") },
    rows({ el }, [["feel", "Feel"], ["colour", "Colours"], ["opening", "Top of the home page"]].map(([part, words]) => ({ ...top(part), sub: words })))))];
}

/** A starter's colours, each with its switch; its own always shows. */
export function styleRows({ el }, starter, onStyle) {
  return el("ul", { className: "cr-rows" }, ...starter.styles.map((x) => el("li", {}, el("div", { className: "cr-row-line" },
    shopPicture({ name: starter.name, website: { starter: starter.id, style: x.id }, off: !x.shown }),
    el("div", { className: "cr-row-words" }, el("h3", { textContent: x.name })),
    x.own ? el("span", { className: "cr-state", textContent: "Always shown" }) : offerSwitch({ el }, x.shown, `Show ${starter.name} in ${x.name} to shops`, (on) => onStyle(x, on))))));
}

/** The order shops see, moved one place at a time and saved together. */
export function orderList({ el }, starters, onSave) {
  let list = [...starters];
  const slot = el("div");
  const save = el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: "Save this order", disabled: true });
  const said = el("p", { className: "cr-fix-said", role: "status" });
  const draw = (focus = null) => {
    const move = (i, step) => {
      const next = [...list];
      [next[i], next[i + step]] = [next[i + step], next[i]];
      list = next;
      save.disabled = false;
      draw([list[i + step].id, step]);
    };
    slot.replaceChildren(el("ol", { className: "cr-rows" }, ...list.map((s, i) => {
      const arrow = (step, name, words) => {
        const b = el("button", { type: "button", className: "rp-icon-btn cr-move", ariaLabel: `Move ${s.name} ${words}`, disabled: !list[i + step], dataset: { move: `${s.id}:${step}` } }, icon(name, 18));
        b.addEventListener("click", () => move(i, step));
        return b;
      };
      return el("li", {}, el("div", { className: "cr-row-line" },
        shopPicture({ name: s.name, website: { starter: s.id, style: ownStyle(s) }, off: s.state !== "shown" }),
        el("div", { className: "cr-row-words" }, el("h3", { textContent: s.name }), s.state === "shown" ? null : el("p", { textContent: s.state === "waiting" ? "Waiting for your yes" : "Hidden from shops" })),
        arrow(-1, "raise", "up"), arrow(1, "down", "down")));
    })));
    if (focus) {
      const [id, step] = focus;
      const same = slot.querySelector(`[data-move="${id}:${step}"]`);
      (same?.disabled ? slot.querySelector(`[data-move="${id}:${-step}"]`) : same)?.focus();
    }
  };
  save.addEventListener("click", async () => {
    save.disabled = true;
    said.textContent = "Saving…";
    try { await onSave(list); } catch (failure) { said.textContent = failure.message; save.disabled = false; }
  });
  draw();
  return [el("p", { className: "cr-board-lead", textContent: "Shops see the starters in this order." }), slot, el("div", { className: "cr-run-actions" }, save), said];
}

// ── Features ──
const TYPE_WORDS = { products: "products", services: "services", both: "products and services" };
/** "From products to services, website left for later". */
export const changeWords = (c) => [`From ${TYPE_WORDS[c.from]} to ${TYPE_WORDS[c.to]}`, c.website].filter(Boolean).join(", ");
/** What shops sell, as one bar split three ways, and every change of type an owner made. */
export function renderShopTypes({ el, view, dateOnly, onOpen }) {
  const t = view.totals;
  const parts = [["Products", t.products, "mint"], ["Services", t.services, "lilac"], ["Both", t.both, "sky"]];
  const all = t.products + t.services + t.both;
  return pair({ el }, "even",
    board({ el }, { title: "What shops sell", aside: plural(all, "live shop") },
      all ? el("div", { className: "cr-split", ariaHidden: "true" }, ...parts.filter(([, n]) => n).map(([, n, tint]) => el("i", { dataset: { tint }, style: `flex: ${n} 1 0` }))) : null,
      el("ul", { className: "cr-split-key" }, ...parts.map(([words, n, tint]) => el("li", {}, el("i", { dataset: { tint }, ariaHidden: "true" }), el("span", { textContent: words }), el("b", { textContent: String(n) })))),
      t.books ? el("p", { className: "cr-board-lead", textContent: `${plural(t.books, "product shop sells", "product shops sell")} books.` }) : null),
    board({ el }, { title: "Changed what they sell" },
      view.changes.length ? rows({ el }, view.changes.map((c) => ({
        title: c.pressName, open: () => onOpen(c.shopId), sub: `${changeWords(c)}. ${dateOnly(c.at)}`, level: c.undoneAt ? "none" : "good", words: c.undoneAt ? "Switched back" : "Kept",
      })), { shown: 5, label: "Shops that changed what they sell" }) : nothing({ el }, "No shop has changed yet", "An owner can switch between products, services and both at any time.")));
}

/** The product tools and how many shops use each. */
export function renderProductFeatures({ el, totals: t, filterShops = [], unread }) {
  return board({ el }, { title: "Product tools in use", aside: plural(t.shops, "shop") },
    bars({ el }, [
      { words: "Collections", n: t.collections, of: t.shops },
      { words: "Shoppers can filter the shop", n: t.filters, of: t.shops, note: filterShops.length ? namesLine(filterShops, 3) : null },
      { words: "Filters the owner arranged", n: t.filtersChanged, of: t.shops },
      { words: "Product table", n: t.table, of: t.shops },
      { words: "A launch day coming up", n: t.launches, of: t.shops },
      { words: "Early access before a launch", n: t.early, of: t.shops },
      { words: "Tags", n: t.tags, of: t.shops },
      { words: "Customers with an account", n: t.accounts, of: t.shops },
      { words: "Repeat deliveries", n: t.repeats || 0, of: t.shops },
      { words: "Checkout questions", n: t.questions || 0, of: t.shops },
      { words: "Trade accounts", n: t.trade || 0, of: t.shops },
      { words: "Points for coming back", n: t.points || 0, of: t.shops },
      { words: "A birthday treat", n: t.birthday || 0, of: t.shops },
      { words: "Customers added at the till", n: t.till || 0, of: t.shops },
      { words: "A rule switched on", n: t.rules || 0, of: t.shops },
      { words: "Answered a customer's bank", n: t.banks || 0, of: t.shops },
      { words: "A limit per order", n: t.limits, of: t.shops },
      { words: "Products with a kind picked", n: t.withKind, of: t.products, end: t.products ? `${t.withKind} of ${plural(t.products, "product")}` : "No products yet" },
    ]),
    unread.length ? el("p", { className: "cr-board-lead", textContent: `${namesLine(unread.map((u) => u.pressName))} couldn’t be read, so ${unread.length === 1 ? "it isn’t" : "they aren’t"} counted.` }) : null);
}

/** The newer marketing tools and which shops use each. */
export function renderMarketingFeatures({ el, view }) {
  const places = view.channels ?? [];
  const row = (words, names) => ({ words, n: names.length, of: view.shops, note: names.length ? namesLine(names, 3) : null });
  return [pair({ el }, "even", board({ el }, { title: "Marketing tools in use", aside: plural(view.shops, "shop") },
    bars({ el }, [
      row("Newsletters to a group", view.tools.groups),
      row("More than one cart reminder", view.tools.reminders),
      row("Welcome offer", view.tools.welcome),
      row("Campaign links", view.tools.links),
    ]),
    view.unread.length ? el("p", { className: "cr-board-lead", textContent: `${namesLine(view.unread.map((u) => u.pressName))} couldn’t be read, so ${view.unread.length === 1 ? "it isn’t" : "they aren’t"} counted.` }) : null),
  places.length ? board({ el }, { title: "Places shops added", aside: "Added by hand on Channels" },
    bars({ el }, places.map((p) => ({ ...row(p.name, p.added), note: [p.added.length ? namesLine(p.added) : null, p.ads ? `${plural(p.ads, "shop counts", "shops count")} sales from its ads` : null].filter(Boolean).join(". ") || null })))) : null),
  view.ads?.length ? board({ el }, { title: "Ads shops are running", aside: "Paid by each shop to each company" }, rows({ el }, view.ads.map(adRow), { label: "Ads shops are running", shown: 5 })) : null];
}

/** The line under the title on Bookings. */
export const bookingsLine = (t) => (t.on ? `${plural(t.on, "shop takes", "shops take")} bookings` : "No shop takes bookings yet");

export function renderBookings({ el, view, moneyWords, websiteOf, onOpen }) {
  const t = view.totals;
  const month = new Date(`${view.month}-01T12:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC" });
  const on = view.shops.filter((s) => s.on);
  const off = view.shops.filter((s) => !s.on);
  const row = (s) => {
    const sub = [s.testShop ? "Test shop" : null, s.month ? `${plural(s.month.bookings, "booking")} in ${month}` : null, s.month && Object.keys(s.month.money).length ? `${moneyWords(s.month.money)} kept` : null, s.month?.cancelled ? `${s.month.cancelled} cancelled` : null, s.month?.noShows ? plural(s.month.noShows, "no-show") : null, s.google ? "Google Calendar joined" : null].filter(Boolean).join(", ");
    return { shop: { name: s.pressName, website: websiteOf(s.shopId) }, title: s.pressName, open: () => onOpen(s.shopId), sub, ...(!s.on ? {} : s.problem ? { level: "bad", words: "Couldn’t be read" } : s.live ? { level: "good", words: "On the website" } : { level: "none", words: "Not on the website yet" }) };
  };
  return [
    view.needsLook.length ? board({ el }, { title: "Needs a look", tint: "warn" }, rows({ el }, view.needsLook.map((n) => ({ title: n.pressName, open: () => onOpen(n.shopId), sub: n.why })))) : null,
    board({ el }, { title: "Shops with bookings on", aside: t.bookings ? `${plural(t.bookings, "booking")} in ${month}, ${moneyWords(t.money)} kept` : null },
      on.length ? rows({ el }, on.map(row), { label: "Shops with bookings on" }) : nothing({ el }, "None yet", "Turn it on from a shop’s own page, under Features.")),
    off.length ? board({ el }, { title: "Shops without it", aside: String(off.length) }, rows({ el }, off.map(row), { shown: 4, label: "Shops without bookings" })) : null,
  ];
}

const WAY_MARKS = { events: "flag", classes: "people", digital: "globe", giving: "heart", memberships: "card", rentals: "key" };
export function waysLine(view) {
  const using = view.shops.filter((s) => s.ways.length).length;
  return using ? `${plural(using, "shop sells", "shops sell")} something besides products` : "No shop has one of these on yet";
}
export function renderWays({ el, view, websiteOf, onOpen }) {
  const people = (list, words) => (list.length ? rows({ el }, list.map((s) => ({ shop: { name: s.pressName, website: websiteOf(s.shopId) }, title: s.pressName, open: () => onOpen(s.shopId), sub: [s.testShop ? "Test shop" : null, words(s)].filter(Boolean).join(", ") }))) : null);
  return board({ el }, { title: "Other things a shop can sell", lead: "Turn one on from a shop’s own page, under Features." },
    rows({ el }, view.ways.map((way) => {
      const on = view.shops.filter((s) => s.ways.includes(way.id));
      const asked = view.shops.filter((s) => s.asked.includes(way.id) && !s.ways.includes(way.id));
      const more = [people(on, () => "Has it on"), people(asked, () => "Asked for it at sign-up")].filter(Boolean);
      return {
        mark: WAY_MARKS[way.id] ?? "grid", title: way.label,
        sub: !way.built ? "Not built yet" : asked.length ? `${plural(asked.length, "shop")} asked for it at sign-up` : null,
        end: on.length ? plural(on.length, "shop") : "No shops", more,
      };
    }), { label: "Ways to sell" }));
}

const FLAG_MARKS = { bookings: ["calendar", "lilac"], "ways-to-sell": ["tag", "apricot"], "bank-feed": ["card", "sky"], "receipt-mail": ["file", "mint"], "sms-reminders": ["chat", "sky"], "shop-helper": ["spark", "lilac"], "custom-domains": ["globe", "mint"], "plaid-sync": ["card", "sky"], "bulk-email": ["mail", "apricot"], "shop-provisioning": ["shops", "mint"], "shop-helper-calls": ["spark", "lilac"] };
const flagMark = (id) => FLAG_MARKS[id] ?? ["grid", "paper"];
const SCOPE_WORDS = [["off", "Nobody"], ["test", "Test shops"], ["canary", "First few"], ["all", "Everyone"]];
export const scopeSaid = { off: "no shop", test: "the test shops only", canary: "the test shops and the first few shops", all: "every shop" };
/** Who gets each feature, then the pauses that stop one for everybody. */
export function renderFlags({ el, data, onScope, onPause }) {
  const paused = data.killSwitches.filter((k) => k.paused);
  return [
    paused.length ? el("section", { className: "cr-tile cr-board-tile", dataset: { tint: "alert" }, role: "status" }, el("h2", { textContent: `${namesLine(paused.map((k) => (k.onOff ? "AI" : k.label)))} ${paused.length === 1 ? "is" : "are"} paused for every shop` })) : null,
    board({ el }, { title: "Who gets it", lead: "A change works straight away. A shop that has one on keeps its work when it goes off." },
      el("ul", { className: "cr-rows cr-who" }, ...data.flags.map((flag) => el("li", {}, el("div", { className: "cr-row-line" }, mark({ el }, ...flagMark(flag.id)),
        el("div", { className: "cr-row-words" }, el("h3", { textContent: flag.label }), el("p", { textContent: flag.summary }),
          flag.adoptedCount || flag.lastApply?.problems ? el("p", { textContent: [flag.adoptedCount ? `${plural(flag.adoptedCount, "shop uses", "shops use")} it` : null, flag.lastApply?.problems ? `${plural(flag.lastApply.problems, "shop")} couldn’t be changed last time` : null].filter(Boolean).join(". ") }) : null),
        el("div", { className: "cr-who-picks", role: "group", ariaLabel: `Who gets ${flag.label}` }, ...SCOPE_WORDS.map(([scope, words]) => {
          const b = el("button", { type: "button", textContent: words, ariaPressed: String(flag.scope === scope) });
          b.addEventListener("click", () => { if (flag.scope !== scope) onScope(flag, scope); });
          return b;
        }))))))),
    board({ el }, { title: "Pause for everybody", lead: "Stops one thing in every shop at once, until you start it again." },
      rows({ el }, data.killSwitches.map((k) => {
        const b = el("button", { type: "button", className: `rp-btn ${k.paused ? "rp-btn-primary" : "cr-outline"} cr-row-btn`, textContent: k.onOff ? (k.paused ? "Turn on" : "Turn off") : k.paused ? "Start again" : "Pause", ariaLabel: k.onOff ? `Turn ${k.paused ? "on" : "off"} ${k.label}` : `${k.paused ? "Start" : "Pause"} ${k.label}${k.paused ? " again" : ""}` });
        b.addEventListener("click", () => onPause(k, !k.paused));
        return { mark: flagMark(k.id)[0], tint: flagMark(k.id)[1], title: k.label, sub: k.summary, level: k.paused ? "bad" : "good", words: k.onOff ? (k.paused ? "Off" : "On") : k.paused ? "Paused" : "Running", action: b };
      }), { label: "Pause for everybody" })),
  ];
}

// ── Apps ──
export const appsLine = (waiting, failing) => [waiting ? `${plural(waiting, "app waits", "apps wait")} for your yes` : "No app is waiting for you", failing ? `${plural(failing, "app isn’t", "apps aren’t")} getting its alerts`.replace("aren’t getting its", "aren’t getting their") : null].filter(Boolean).join(". ");

/** Apps whose alerts gave up this week, each with one Send again. */
export function renderFailing({ el, failing, onAgain }) {
  if (!failing.length) return null;
  return board({ el }, { title: "Alerts that aren’t getting through", tint: "warn" }, rows({ el }, failing.map((row) => {
    const again = el("button", { type: "button", className: "rp-btn rp-btn-primary cr-row-btn", textContent: "Send again", ariaLabel: `Send ${row.appName ?? row.appId}’s alerts again` });
    again.addEventListener("click", async () => { again.disabled = true; try { await onAgain(row); } finally { again.disabled = false; } });
    return { title: row.appName ?? row.appId, sub: `${plural(row.alerts, "alert")} from ${plural(row.shops, "shop")} gave up this week: the app ${row.lastError ?? "didn’t answer"}.`, action: again };
  })));
}

const OWN_NEEDS = { secret: "Waiting for its app details", company: "Waiting for the company’s yes", zapier: "Waiting to be listed on Zapier" };
/** Colophon's own apps, one row each; a connected one folds out to the shops using it. `linked` is { title: { lead, shops } }. */
export function renderOwnApps({ el, apps, reach, linked, tileOf, websiteOf, onOpen }) {
  const names = [...apps.map((a) => ({ ...a, linked: linked[a.title] })), ...Object.entries(linked).filter(([title]) => !apps.some((a) => a.title === title)).map(([title, l]) => ({ title, linked: l, extra: true }))];
  if (!names.length) return null;
  return board({ el }, { title: "Made by Colophon", aside: plural(names.length, "app") }, rows({ el }, names.map((a) => {
    const shops = a.linked?.shops ?? [];
    const trouble = shops.filter((s) => s.level === "bad" || s.level === "warn").length;
    const n = Math.max(reach(a.appId) ?? 0, shops.length);
    const more = [
      a.linked?.lead ? el("p", { textContent: a.linked.lead }) : null,
      shops.length ? rows({ el }, shops.map((s) => ({ shop: { name: s.name, website: websiteOf(s.shopId) }, title: s.name, open: () => onOpen(s.shopId), sub: s.sub, level: s.level, words: s.words, below: s.notes?.length ? el("ul", { className: "cr-app-notes" }, ...s.notes.map((words) => el("li", { textContent: words }))) : null }))) : null,
    ].filter(Boolean);
    const state = trouble ? { level: "warn", words: `${plural(trouble, "shop needs", "shops need")} a look` }
      : a.onStore || (a.extra && a.linked?.ready) ? { level: "good", words: "On the store" }
        : a.builtIn ? { level: "good", words: "Ready to connect" }
        : a.takenOff ? { level: "warn", words: "Taken off by you" } : { level: "none", words: OWN_NEEDS[a.needs] ?? "Not on the store yet" };
    return { ...(tileOf(a.title) ? { picture: tileOf(a.title) } : { mark: "grid" }), title: a.title, sub: n ? `On ${plural(n, "shop")}` : "No shops yet", ...state, more: shops.length ? more : [] };
  }), { label: "Apps made by Colophon" }));
}

// ── Emails ──
/** The picture beside an email: its colour by kind, its icon by what it is about. */
const MAIL_TINT = { "signing-up": "mint", bills: "sky", address: "lilac", safety: "apricot", notices: "sky", tips: "mint", you: "lilac", orders: "mint", payments: "sky", bookings: "lilac", ways: "apricot", customers: "lilac", team: "sky" };
const MAIL_MARKS = [
  [/gift|reward|giving|fundrais|thank you/i, "gift"], [/pay|paid|bill|receipt|refund|card|fee|payout|permit/i, "card"], [/sign-in|key|code|account/i, "lock"], [/ship|deliver|parcel|chit chats|picked up/i, "truck"],
  [/address|website|name is/i, "globe"], [/booking|visit|event|class|place|time|calendar|ticket|season/i, "calendar"], [/member|team|invite|privacy|support|review|answer|message|contact|missed you/i, "people"],
  [/problem|alert|stopped|went wrong|deleted|cancel|low stock|not enough/i, "alert"], [/tip|helper|check-up|summary|quiet/i, "spark"], [/app|link/i, "link"], [/trial|kept until|soon|starting|reminder|waiting|terms/i, "clock"], [/order|stock|download|data|bag/i, "box"], [/shop|setup|plan/i, "shops"],
];
const mailIcon = (name) => MAIL_MARKS.find(([is]) => is.test(name))?.[1] ?? "mail";

/**
 * The emails of one kind at a time: the kinds as choices, a search across all of them, then rows. `rowOf(email)` gives a
 * row's { sub, level, words, end }; `wordsOf(email)` is what the search looks through.
 */
export function mailBoard({ el, sections, chips, emails, rowOf, wordsOf, onOpen, start, onPick = () => {} }) {
  const listed = new Set(chips.map(([id]) => id));
  const kinds = [...chips, ...(emails.some((e) => !listed.has(e.section)) ? [["other", "Other"]] : [])].map(([id, words]) => ({ id, words, list: emails.filter((e) => (id === "other" ? !listed.has(e.section) : e.section === id)) })).filter((k) => k.list.length);
  let pick = kinds.some((k) => k.id === start) ? start : kinds[0]?.id;
  let typed = "";
  const search = el("input", { className: "rp-input", type: "search", placeholder: "Search every email", ariaLabel: "Search every email", autocomplete: "off" });
  const slot = el("div");
  const titleOf = (id) => sections.find((s) => s.id === id)?.words ?? kinds.find((k) => k.id === id)?.words ?? "Emails";
  const draw = () => {
    const needle = typed.trim().toLowerCase();
    const found = needle ? emails.filter((e) => wordsOf(e).toLowerCase().includes(needle)) : kinds.find((k) => k.id === pick)?.list ?? [];
    choices.dataset.searching = String(Boolean(needle));
    slot.replaceChildren(board({ el }, { title: needle ? `Emails with “${typed.trim()}”` : titleOf(pick), aside: found.length ? plural(found.length, "email") : null },
      found.length ? rows({ el }, found.map((e) => ({ mark: mailIcon(e.name), tint: MAIL_TINT[e.section] ?? "paper", title: e.name, open: () => onOpen(e), ...rowOf(e) })), { label: "Emails" }) : nothing({ el }, "No email matches", "Try another word. The search looks at names, subjects and when each one goes.")));
  };
  const choices = picks({ el }, kinds.map(({ id, words }) => ({ id, words })), pick, (id) => { pick = id; typed = ""; search.value = ""; onPick(id); draw(); }, "Kinds of email");
  search.addEventListener("input", () => { typed = search.value; draw(); });
  draw();
  return el("div", { className: "cr-boards-stack" }, el("div", { className: "cr-mail-bar" }, choices, search), slot);
}

// ── Search ──
export const SEARCH_LEVEL = { error: ["bad", "Hidden from Google"], warning: ["warn", "Could be better"], fine: ["good", "Google can find it"] };
export const searchStateOf = (shop) => (shop.problems.some((p) => p.level === "error") ? "error" : shop.problems.length ? "warning" : "fine");
export function searchLine(view) {
  if (!view.at) return "The first check runs tonight";
  const hidden = view.shops.filter((s) => searchStateOf(s) === "error").length;
  return hidden ? `Google can’t show ${plural(hidden, "shop’s website", "shops’ websites")}` : "Google can find every live website";
}

export function renderSearch({ el, view, when, websiteOf, onOpen }) {
  if (!view.shops.length) return [blank({ el }, { art: "finder", tint: "sky", ...(view.at ? { title: "No live websites yet", words: "A shop shows here once its website is live." } : { title: "Not checked yet", words: "Every live website is read each night before dawn." }) })];
  const rank = { error: 0, warning: 1, fine: 2 };
  const list = [...view.shops].sort((a, b) => rank[searchStateOf(a)] - rank[searchStateOf(b)] || (b.searchConsole?.clicks ?? -1) - (a.searchConsole?.clicks ?? -1));
  const row = (s) => {
    const [level, words] = SEARCH_LEVEL[searchStateOf(s)];
    const clicks = s.searchConsole?.clicks;
    const more = s.problems.length > 1 ? `, and ${plural(s.problems.length - 1, "more thing")}` : "";
    return {
      shop: { name: s.pressName, website: websiteOf(s.shopId) }, title: s.pressName, open: () => onOpen(s),
      sub: s.problems.length ? `${s.problems[0].words.replace(/\.$/, "")}${more}` : [s.own ? "Our own site" : s.testShop ? "Test shop" : null, clicks != null ? plural(clicks, "visit") + " from Google in 28 days" : s.searchConsole?.reconnect ? "Google needs connecting again" : null].filter(Boolean).join(", ") || null,
      level, words,
    };
  };
  const hidden = list.filter((s) => searchStateOf(s) === "error");
  const rest = list.filter((s) => searchStateOf(s) !== "error");
  return [
    hidden.length ? board({ el }, { title: "Hidden from Google", tint: "alert", lead: "Shoppers can’t find these shops by searching until it’s fixed." }, rows({ el }, hidden.map((s) => {
      const see = el("button", { type: "button", className: "rp-btn rp-btn-primary cr-row-btn", textContent: "See why", ariaLabel: `See why ${s.pressName} is hidden` });
      see.addEventListener("click", () => onOpen(s));
      const first = s.problems.find((p) => p.level === "error");
      return { shop: { name: s.pressName, website: websiteOf(s.shopId) }, title: s.pressName, sub: `${first.words}${first.since ? ` Since ${when(first.since)}.` : ""}`, action: see };
    }))) : null,
    view.totals.shops ? board({ el }, { title: "What would bring more visits" }, facts({ el }, [
      ["Google not connected", String(view.totals.notConnected ?? 0)],
      ["Home page still on its starting words", String(view.totals.firstWords ?? 0)],
      ["Losing visits from Google", String(view.totals.losing ?? 0)],
    ])) : null,
    rest.length ? board({ el }, { title: hidden.length ? "Every other website" : "Every live website", aside: view.at ? `Checked ${when(view.at)}` : null, lead: view.totals.clicks ? `${plural(view.totals.clicks, "visit")} from Google in the last 28 days, from the ${plural(view.totals.onConsole, "shop")} that connected it.` : null }, rows({ el }, rest.map(row), { shown: 8, label: "Live websites" })) : null,
  ];
}

/** How ready products are for Google across every shop. */
export function renderReadyForGoogle({ el, totals: t, unread }) {
  if (!t.live) return board({ el }, { title: "Products on Google" }, nothing({ el }, "No live products yet"));
  return board({ el }, { title: "Products on Google", aside: `${plural(t.live, "live product")} in ${plural(t.shops, "shop")}` },
    bars({ el }, [{ words: "Ready for Google", n: t.ready, of: t.live }]),
    facts({ el }, [
      ["No words to search for", String(t.missingWords)],
      ["Photos with no description", String(t.photosNotDescribed)],
      ["No photo", String(t.noPhoto)],
      t.keptOff ? ["Kept off Google by the shop", String(t.keptOff)] : null,
      t.aiAway ? ["Shops that ask AI tools to stay away", String(t.aiAway)] : null,
    ]),
    el("p", { className: "cr-board-lead", textContent: `Each shop fixes its own under Marketing, Search.${unread.length ? ` ${namesLine(unread.map((u) => u.pressName))} couldn’t be read.` : ""}` }));
}
