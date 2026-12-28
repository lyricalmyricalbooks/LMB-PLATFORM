// Behind the scenes › Launch (control-room/README.md "Redesign four", step 3): the one thing to do next, what's left
// after it, and what's done, drawn as the same rows as every other page. The checks themselves are launch.js; this file
// only says them in plain words. Pure DOM through the `el` the page passes in.
import { board, facts, nothing, pair, rows } from "./rows.js";
import { figureTile } from "./tiles.js";
import { SIGN_WORDS } from "./launchSignUi.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (iso) => { const at = new Date(iso); return Number.isNaN(at.getTime()) ? "" : at.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" }); };

/** What each check is, in the owner's words: [what it's called, what is left to do]. A check not named here keeps its own. */
export const LAUNCH_WORDS = Object.freeze({
  stripe: ["Stripe is connected"],
  "connect-events": ["Stripe tells Colophon about shops’ sales"],
  "billing-events": ["Stripe tells Colophon about plan payments"],
  email: ["Email goes out"],
  "test-shop": ["Your test shops are open", "Every test shop has to be open."],
  "test-purchase": ["A purchase and a refund on each test shop", null],
  "shop-making": ["New shops are made by themselves", "Turn on making shops by itself."],
  live: ["Taking real card payments", "Switch from practice payments to real ones, once everything else is ready."],
  transactions: ["Real money, in Canadian and US dollars", "Try a plan, a sale, a refund and a receipt in each."],
  services: ["Services shops can sign up", "Turn it on in Prices once bookings are tried."],
  markets: ["Open to Canada and the US", "Turn on both countries in Prices."],
  journeys: ["Someone has tried each kind of shop", "Books, general and services, in each country and language: twelve in all."],
  recovery: ["Getting a shop back after trouble", "Practise opening a backup and going back a version."],
  reviews: ["Someone else has checked it", "Privacy, tax, terms and safety, looked at by a person who didn’t build it."],
  monitoring: ["Seven calm days", "A full week with no serious trouble."],
  owner: ["Your go-ahead", "Say yes to opening with this version."],
  coverage: ["First-time testers get through alone", "Nine in ten reach their shop without help, and eight in ten make a test sale or booking within an hour."],
  signup: ["Anyone can sign up", "The last thing to turn on, after everything else."],
});
const KIND = { books: "Bookshop", retail: "General shop", services: "Services shop" };
const COUNTRY = { CA: "Canada", US: "United States" };
const LANGUAGE = { en: "English", "fr-CA": "French" };
export const journeyName = (row) => `${KIND[row.kind] ?? row.kind}, ${COUNTRY[row.country] ?? row.country}, ${LANGUAGE[row.language] ?? row.language}`;

/** The checks as rows would say them: { id, title, sub, done }. `testShops` names the ones a purchase is missing on. */
export function launchRows(checks, testShops = []) {
  return checks.map((check) => {
    const [title, left] = LAUNCH_WORDS[check.id] ?? [check.label, check.action];
    const waiting = check.id === "test-purchase" ? testShops.filter((shop) => shop.checkout?.ready !== true).map((shop) => shop.pressName ?? shop.shopId) : [];
    const sub = check.ready ? null : waiting.length ? `Still to try on ${waiting.length > 1 ? `${waiting.slice(0, -1).join(", ")} and ${waiting.at(-1)}` : waiting[0]}.` : left === null ? "Every test shop has to be on the same version." : left ?? null;
    return { id: check.id, title, sub, done: check.ready };
  });
}

/**
 * The whole page above the walk. `steps` is launchSteps(), `checks` launchChecks(), `coverage` journeyReport();
 * `stepBody(step, main)` draws a step's how-to and buttons; `onDownload` saves the testers' list as a file; `sign` is
 * what signs things off (launchSignUi.js).
 */
export function renderLaunchList({ el, launch, checks, steps, coverage, testShops = [], stepBody, onDownload, sign }) {
  const all = launchRows(checks, testShops);
  const byStep = new Map(steps.required.map((step) => [step.id, step]));
  const left = all.filter((row) => !row.done);
  // The set-up steps come first, in their own order; then the checks nothing on this page can turn on.
  const next = steps.next && left.some((row) => row.id === steps.next.id) && (steps.next.id !== "signup" || left.length === 1) ? steps.next : null;
  const first = next ? null : left[0] ?? null;
  const rest = left.filter((row) => row.id !== (next?.id ?? first?.id));
  const more = (row) => {
    if (row.id === "journeys") return [el("div", { className: "cr-sign" }, ...sign.under("journeys", launch, journeys({ el, launch, coverage, onDownload, sign })))];
    if (Object.hasOwn(SIGN_WORDS, row.id)) return [el("div", { className: "cr-sign" }, ...sign.under(row.id, launch))];
    if (row.id === "test-purchase" && !row.done) return purchase({ el, testShops, sign });
    const step = byStep.get(row.id);
    return step && !step.done ? [step.id === "signup" ? null : el("p", { textContent: step.why }), stepBody(step, false)].filter(Boolean) : null;
  };
  const signedOn = (row) => (row.done && launch.reviews?.[row.id] ? `Signed ${day(launch.reviews[row.id].verifiedAt)}.` : null);
  const line = (row) => ({ title: row.title, sub: row.sub ?? signedOn(row), dot: row.done ? "good" : "none", more: more(row) });
  return el("div", { className: "cr-boards-stack" },
    el("section", { className: "cr-tile cr-board-tile cr-launch-next", dataset: { tint: "good" }, ariaLabel: "Your next step" },
      el("h2", { id: "launch-next-title", textContent: next ? next.title : first ? first.title : "Everything is ready" }),
      el("p", { className: "cr-board-lead", textContent: next ? next.why : first ? first.sub : "Real shops can join." }),
      next ? stepBody(next, true) : first && more(first) ? el("div", { className: "cr-step-inner" }, ...more(first)) : null),
    launch.signedBefore ? el("p", { className: "cr-foot-note", textContent: "Colophon changed since the last sign-offs, so they start again for this version." }) : null,
    rest.length ? board({ el }, { title: "After that" }, rows({ el }, rest.map(line), { label: "Left to do" })) : null,
    all.length > left.length ? board({ el }, {}, el("details", { className: "cr-fold-plain cr-fold-only" },
      el("summary", { textContent: `${plural(all.length - left.length, "thing")} already done` }),
      rows({ el }, all.filter((row) => row.done).map(line), { label: "Done" }))) : null);
}

function journeys({ el, launch, coverage, onDownload, sign }) {
  const save = el("button", { type: "button", className: "cr-link-btn", textContent: "Save the list as a file" });
  save.addEventListener("click", onDownload);
  return [
    coverage.testers ? el("p", { textContent: `${plural(coverage.testers, "person", "people")} so far. ${coverage.independent} got to their shop alone, and ${coverage.withinHour} made a test sale or booking within an hour.` }) : null,
    rows({ el }, coverage.rows.map((row) => {
      const name = journeyName(row);
      return { title: name, dot: row.evidence ? "good" : "none", sub: row.evidence ? `Tried ${day(row.evidence.verifiedAt)} by ${plural(row.evidence.testers, "person", "people")}` : "Not tried yet", action: sign.journeyButtons({ id: row.id, name, evidence: row.evidence }, launch) };
    }), { label: "Each kind of shop" }),
    save,
  ].filter(Boolean);
}

/** What the test purchase waits for: Stripe's test key on a shop, or the check itself. */
function purchase({ el, testShops, sign }) {
  const noKey = testShops.filter((shop) => shop.cardKey === false).map((shop) => shop.pressName ?? shop.shopId);
  if (noKey.length) return [sign.cardKey(noKey)];
  return [el("div", { className: "cr-sign" }, el("p", { textContent: "The check buys something with a practice card, then sends the money back. It runs on every test shop each time they’re updated." }), el("a", { href: "#updates", className: "cr-how-link", textContent: "Go to Updates" }),
    el("details", { className: "cr-fold-plain" }, el("summary", { textContent: "Use a different Stripe test key" }), sign.cardKey([])))];
}

/** The test shops and the extras, side by side. `openButtons(shop)` gives a shop's two buttons. */
export function renderLaunchSides({ el, testShops, extras, google, googleMissing, siteOf, openButtons, stepBody }) {
  const step = (one) => ({ title: one.title, dot: one.done ? "good" : "none", more: [el("p", { textContent: one.why }), stepBody(one, false)] });
  const googleDone = google.filter((one) => one.done).length;
  return pair({ el }, "even",
    board({ el }, { title: "Your test shops" }, testShops.length
      ? rows({ el }, testShops.map((shop) => ({
        shop: { name: shop.pressName, website: siteOf(shop.shopId) }, title: shop.pressName,
        sub: shop.status === "live" ? shop.services ? "Takes bookings" : shop.kind === "books" ? "Sells books" : "Sells other things" : "Not open yet",
        action: openButtons(shop),
      })), { label: "Your test shops" })
      : nothing({ el }, "No test shops yet", "They show here once they’re made.")),
    board({ el }, { title: "Extras, when you want them", lead: "None of these hold the launch back." },
      rows({ el }, [
        ...extras.map(step),
        ...(google.length ? [{ title: "Connect with Google", sub: `${googleDone} of ${google.length} done`, dot: googleDone === google.length ? "good" : "none",
          more: [el("p", { textContent: "One Google sign-in gives each shop visits, shopping ads and email." }), ...google.map((one) => el("div", { className: "cr-launch-sub" }, el("h4", { textContent: one.title }), el("p", { textContent: one.done ? "Done." : one.why }), one.done ? null : stepBody(one, false)))] }] : []),
      ], { label: "Extras" }),
      googleMissing ? el("p", { className: "cr-foot-note", textContent: "The Google list didn’t load. Refresh to try again." }) : null));
}

/** Trying the sign-up as a shop: a row per step with a tick that stays on this computer. */
export function renderWalk({ el, steps, ticks, onTick }) {
  return rows({ el }, steps.map((one, i) => {
    const box = el("input", { type: "checkbox", checked: ticks.has(one.id), ariaLabel: `${one.title}: tried` });
    box.addEventListener("change", () => onTick(one.id, box.checked));
    const away = one.href && !one.href.startsWith("#");
    return {
      title: `${i + 1}. ${one.title}`, sub: one.needs.length ? `${one.try} First: ${one.needs.join(", ")}.` : one.try,
      action: el("span", { className: "cr-walk-tools" },
        one.href ? el("a", { href: one.href, ...(away ? { target: "_blank", rel: "noopener" } : {}), className: "rp-btn cr-outline cr-row-btn", textContent: away ? "Open" : "Go there" }) : null,
        el("label", { className: "rp-check" }, box, "Tried")),
    };
  }), { label: "Try it as a shop" });
}

/**
 * The breach register: a row per entry, newest first. `day` and `when` write dates; `mark(entry, field)` writes one
 * thing down; `nameOf(shopId)` names a shop.
 */
export function renderBreaches({ el, breaches, day: dayOnly, when, nameOf, mark }) {
  if (!breaches.length) return figureTile({ el }, { title: "Privacy breaches", figure: "None", lead: "If someone sees what they shouldn’t have, write it down below the day you find out.", tint: "mint", small: true, art: "safe" });
  const press = (words, run) => {
    const b = el("button", { type: "button", className: "rp-btn cr-outline", textContent: words });
    b.addEventListener("click", async () => { b.disabled = true; try { await run(); } finally { b.disabled = false; } });
    return b;
  };
  const open = breaches.filter((b) => !(b.reportedToCommissioner && b.peopleTold)).length;
  return pair({ el }, "wide-first", board({ el }, { title: "Written down" }, rows({ el }, breaches.map((entry) => {
    const settled = entry.reportedToCommissioner && entry.peopleTold;
    return {
      mark: settled ? "check" : "alert", tint: entry.overdue ? "alert" : settled ? "mint" : "apricot", title: entry.what,
      sub: [`Found ${dayOnly(entry.foundOn)}`, entry.shops.map(nameOf).join(", ")].filter(Boolean).join(", "),
      level: entry.overdue ? "bad" : settled ? "good" : "warn",
      words: entry.overdue ? "Report is overdue" : settled ? "Reported and told" : entry.peopleTold ? "People told" : "Open",
      more: [
        facts({ el }, [
          ["Who it touched", entry.people],
          ["Privacy Commissioner", entry.reportedToCommissioner ? `Told ${when(entry.reportedAt)}` : entry.deadlineAt ? `Not told. Within three days means by ${dayOnly(entry.deadlineAt)}` : "Not told"],
          ["The people it touched", entry.peopleTold ? `Told ${when(entry.toldAt)}` : "Not told yet"],
          ["Kept until at least", dayOnly(entry.keepUntil)],
        ]),
        ...entry.history.filter((h) => h.note).map((h) => el("p", { textContent: `${dayOnly(h.at)}: ${h.note}` })),
        settled ? null : el("div", { className: "cr-run-actions" },
          entry.reportedToCommissioner ? null : press("I’ve told the Commissioner", () => mark(entry, "reportedToCommissioner")),
          entry.peopleTold ? null : press("I’ve told the people", () => mark(entry, "peopleTold"))),
      ].filter(Boolean),
    };
  }), { label: "Privacy breaches" })), figureTile({ el }, { title: "Still open", figure: String(open), lead: open ? "Until the Commissioner and the people it touched are told." : "Everyone who had to be told has been.", tint: breaches.some((b) => b.overdue) ? "alert" : open ? "apricot" : "mint", art: open ? null : "safe" }));
}

/** "Kestrel Books, moth-press" as shop ids: names or addresses, any case. `unknown` lists what matched no shop. */
export function shopIdsFrom(words, shops) {
  const ids = [], unknown = [];
  for (const word of String(words ?? "").split(",").map((w) => w.trim()).filter(Boolean)) {
    const low = word.toLowerCase();
    const shop = shops.find((s) => s.shopId.toLowerCase() === low || (s.pressName ?? "").toLowerCase() === low);
    if (shop) { if (!ids.includes(shop.shopId)) ids.push(shop.shopId); } else unknown.push(word);
  }
  return { ids, unknown };
}
