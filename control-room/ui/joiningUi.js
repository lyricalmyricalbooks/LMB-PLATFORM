// Shops › Getting started: Setting up and Joining (control-room/README.md "Redesign five"). Setting up: how far new shops
// get, where they stop, a card per shop, and the websites shops wear. Joining: whether new shops can be made, the ones
// being made, and the waitlist. Pure DOM through the `el` the page passes in; app.js reads and does the work.
import { pictureOf } from "../shopPicture.js";
import { cardActions, cardHead, chipOf, chips, face, figureTile, mark, ring } from "./tiles.js";
import { blank, board, facts, nothing, pair, rows } from "./rows.js";
import { daysSince } from "./shopsUi.js";
import { icon } from "./todayUi.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const lower = (words) => words.replace(/^./, (c) => c.toLowerCase());
const daysAgo = (n) => (n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);

// ── Setting up ──
/** Short names for the steps under the columns; the server's own words for any step not listed. */
const STEP_WORDS = { signedUp: "Signed up", reachedHome: "Saw Home", firstProduct: "Added a product", paid: "Takes money", open: "Opened", firstOrder: "First order" };
const STOP_WORDS = { signedUp: ["never saw Home", "They signed up and closed the page."], reachedHome: ["added nothing yet", "They looked around, then left before adding a product or service."], firstProduct: ["can’t take money yet", "They added something to sell, then stopped before getting paid."], paid: ["haven’t opened", "Everything is ready, but shoppers can’t see it yet."], open: ["wait for a first order", "They are open to shoppers."] };

/** The step where most shops stop: { stage, shops } or null. A shop that got its first order hasn't stopped. */
export function biggestStop({ stages = [], stopped = null }) {
  const here = stages.map((stage, i) => ({ stage, n: stage.count - (stages[i + 1]?.count ?? stage.count) })).filter((s) => s.n > 0);
  if (!here.length) return null;
  const most = here.reduce((best, s) => (s.n > best.n ? s : best));
  return { stage: most.stage.id, n: most.n, shops: (stopped ?? []).filter((s) => s.stage === most.stage.id) };
}

/** The mint tile with a column a step, and beside it where they stop. */
export function renderFunnel({ el, funnel, onWrite }) {
  if (!funnel.shops) return board({ el }, { title: "From sign-up to first order", tint: "mint" }, nothing({ el }, "No new shops yet", `Each shop shows here from the moment it’s made. This looks back ${funnel.days} days.`));
  const top = Math.max(1, ...funnel.stages.map((s) => s.count));
  const columns = board({ el }, { title: "From sign-up to first order", aside: `Last ${funnel.days} days`, tint: "mint" },
    el("ol", { className: "cr-steps-up", ariaLabel: "Shops at each step" }, ...funnel.stages.map((s) => el("li", { dataset: s.count ? {} : { none: "" } },
      el("div", { title: `${s.words}: ${s.count} (${s.percent}%)` }, el("b", { textContent: String(s.count) }), el("i", { style: `height: ${Math.round((s.count / top) * 130)}px` })),
      el("span", { textContent: STEP_WORDS[s.id] ?? s.words })))),
    funnel.unread.length ? el("p", { className: "cr-foot-note", textContent: `Couldn’t read ${funnel.unread.map((u) => u.pressName).join(", ")}.` }) : null);
  const stop = biggestStop(funnel);
  if (!stop) return columns;
  const [what, why] = STOP_WORDS[stop.stage] ?? ["stopped here", ""];
  const names = stop.shops.filter((s) => s.live !== false);
  return pair({ el }, "wide-first", columns, figureTile({ el }, { title: "Where they stop", figure: `${stop.n} ${stop.n === 1 && what === "haven’t opened" ? "hasn’t opened" : stop.n === 1 && what === "wait for a first order" ? "waits for a first order" : what}`, small: true, tint: "apricot", lead: `${why} A short note brings some back.` },
    names.length ? rows({ el }, names.map((shop) => {
      const write = el("button", { type: "button", className: "rp-btn rp-btn-secondary cr-row-btn", textContent: "Write", ariaLabel: `Write to ${shop.pressName}` });
      write.addEventListener("click", () => onWrite(shop));
      return { title: shop.pressName, picture: face({ el }, shop.pressName), action: write };
    }), { label: "Shops that stopped here", shown: 3 }) : null));
}

const STAGE = { making: "Being made", "not-open": "Not open yet", open: "Open to shoppers", setup: "Setting up", expired: "Removed" };
const MOVING = { yes: "Moving from another shop", fresh: "Starting fresh" };
const LANGUAGES = { fr: "Emails in French", en: "Emails in English" };

/** The counts in words: "One shop is setting up. Two signed up this week." */
export function setupLine(counts) {
  const parts = [[counts.making, "being made"], [counts.inSetup, "setting up"], [counts.notOpenYet, "made but not open yet"]].filter(([n]) => n).map(([n, words]) => `${n} ${words}`);
  return [parts.length ? parts.join(", ") : "Nobody is setting up a shop right now", counts.signedUpThisWeek ? `${counts.signedUpThisWeek} signed up this week` : "", counts.openToShoppers ? `${plural(counts.openToShoppers, "shop")} opened since signing up` : "", counts.designed ? `${counts.designed} designed the shop early` : ""].filter(Boolean).map((words) => `${words}.`).join(" ");
}

function setupCard({ el, person, day, planWords, lookWords, onOpen, onWrite }) {
  const name = person.pressName || "No name yet";
  const who = person.ownerEmail?.replace(/@.*$/, "") ?? "";
  const guide = person.status === "setup" ? person.guide : null;
  const seen = person.idleDays === null || person.idleDays === undefined ? "" : `, last here ${daysAgo(person.idleDays)}`;
  const stuck = person.flag === "stuck" ? { words: "Stuck being made", tint: "alert" } : person.flag === "going-soon" ? { words: `Removed ${day(person.removesOn)}`, tint: "apricot" } : null;
  const address = person.webAddress?.choice === "own" ? `Own address${person.webAddress.domain ? `: ${person.webAddress.domain}` : ", not added yet"}${person.webAddress.seller ? ` (${person.webAddress.seller})` : ""}`
    : person.webAddress?.choice === "free" ? `Free address${person.webAddress.freeName ? `: ${person.webAddress.freeName}` : ""}` : null;
  const warned = Object.keys(person.warned ?? {}).sort((a, b) => b - a);
  const write = el("button", { type: "button", className: "rp-btn rp-btn-secondary", textContent: person.pressName ? `Write to ${person.pressName}` : "Write to them" });
  write.addEventListener("click", () => onWrite(person));
  return board({ el }, {},
    cardHead({ el }, { name, open: onOpen ? () => onOpen(person) : null, picture: face({ el }, person.pressName || who), sub: `${person.ownerEmail ?? "No email"}. Signed up ${person.createdAt ? day(person.createdAt) : "?"}${seen}.`, aside: guide ? ring({ el }, guide.done, guide.total, `${guide.done} of ${guide.total} set-up steps done`) : null }),
    guide?.next ? el("div", { className: "cr-next-step" }, mark({ el }, "up", "sky"), el("div", { className: "cr-row-words" }, el("h3", { textContent: guide.next }), el("p", { textContent: person.stillToDo.length ? `Their next step. Still to add: ${person.stillToDo.map((t) => t.replace("press name", "shop name")).join(", ")}` : "Their next step" }))) : null,
    chips({ el }, [stuck, guide ? null : STAGE[person.stage] ?? person.stage, person.sells ? `Sells ${lower(person.sells)}` : null, MOVING[person.moving] ?? null, person.import ? `Product file, ${plural(person.import.rows ?? 0, "row")}` : null, person.plan ? planWords(person.plan) : "No plan picked",
      person.design ? { words: "Designed their shop", tint: "lilac" } : person.look ? `Website: ${lookWords(person.look)}` : null, person.country || null, LANGUAGES[person.language] ?? null, address,
      warned.length ? `Told ${warned.map((d) => plural(Number(d), "day")).join(" and ")} before removal` : null, person.expiredAt ? `Cleared ${day(person.expiredAt)}` : null]),
    person.shopMessage ? el("p", { className: "cr-todo-why", textContent: person.shopMessage }) : null,
    person.ownerEmail ? cardActions({ el }, write) : null);
}

/** Everyone setting up, a card each. `mayOpen(person)` says whether there is a shop to open yet. */
export function renderSettingUp({ el, people, mayOpen, ...rest }) {
  if (!people.length) return blank({ el }, { art: "street", tint: "mint", title: "Nobody is setting up", words: "A shop shows here as soon as it signs up." });
  return el("div", { className: "cr-cards", dataset: people.length === 1 ? { alone: "" } : {} }, ...people.map((person) => setupCard({ el, person, ...rest, onOpen: mayOpen(person) ? rest.onOpen : null })));
}

/** What needs a look while shops set up: stuck ones, and set-ups about to be removed. */
export function renderSetupNeeds({ el, counts }) {
  const list = [
    counts.stuck ? { mark: "alert", title: `${plural(counts.stuck, "shop has", "shops have")} been in the making for over a day`, sub: "They can be tried again", action: el("a", { className: "rp-btn rp-btn-secondary cr-row-btn", href: "#making", textContent: "Look" }) } : null,
    counts.goingSoon ? { mark: "clock", title: `${plural(counts.goingSoon, "set-up")} will be removed soon`, sub: "Not visited in 45 days. Removed at 60." } : null,
  ].filter(Boolean);
  return list.length ? board({ el }, { title: "Needs a look", tint: "apricot" }, rows({ el }, list, { label: "Needs a look" })) : null;
}

/** The websites shops wear, as pictures with how many wear each. */
export function renderWebsitesWorn({ el, worn, picked, lookWords }) {
  const picture = (id, name) => {
    const found = id === "mix-your-own" ? { src: "/control/pictures/mix-four.jpg" } : pictureOf({ starter: id }) ?? pictureOf({ starter: `starter-${id}` });
    if (!found) return el("span", { className: "cr-gallery-own" }, icon(id ? "grid" : "spark", 44));
    const box = el("span", { className: "cr-shot" }, el("img", { src: found.src, alt: "", loading: "lazy" }));
    box.firstChild.addEventListener("error", () => box.replaceWith(el("span", { className: "cr-gallery-own" }, icon("grid", 44))));
    box.title = name;
    return box;
  };
  const notes = [worn.welcome.picked || worn.welcome.skipped ? `${worn.welcome.picked} picked one while setting up, ${worn.welcome.skipped} skipped it.` : null, worn.waiting ? `${plural(worn.waiting, "shop")} picked a website but ${worn.waiting === 1 ? "hasn’t" : "haven’t"} published it.` : null,
    worn.withSamples ? `${plural(worn.withSamples, "shop")} still ${worn.withSamples === 1 ? "shows" : "show"} sample words.` : null, worn.unread.length ? `Couldn’t read ${plural(worn.unread.length, "shop")}.` : null].filter(Boolean);
  const list = (items) => facts({ el }, items.map((r) => [r.id ? lookWords(r.id) : "Their own", String(r.count)]));
  return board({ el }, { title: "Websites shops wear", aside: plural(worn.shops, "live shop"), lead: notes.join(" ") || null },
    worn.looks.length ? el("ul", { className: "cr-gallery" }, ...worn.looks.map((r) => el("li", {}, picture(r.id, r.name), el("p", {}, r.id ? r.name : "Their own design", el("span", { textContent: String(r.count) }))))) : nothing({ el }, "No live shops yet"),
    worn.templates.length || picked.length ? el("details", { className: "cr-row-fold cr-fold-plain" }, el("summary", { textContent: "More about looks" }),
      worn.templates.length ? el("div", {}, el("p", { className: "cr-board-lead", textContent: "Full templates live shops show" }), list(worn.templates)) : null,
      picked.length ? el("div", {}, el("p", { className: "cr-board-lead", textContent: "Picked while setting up" }), list(picked)) : null) : null,
    el("p", { className: "cr-foot-note" }, "Which websites shops are offered is on ", el("a", { href: "#starters", textContent: "Websites" }), "."));
}

// ── Joining ──
const CHECK_ICON = { "shared-project": "server", "shared-domain": "globe", "jobs-nudge": "clock", "platform-email": "mail", "stuck-signups": "people", "stale-locks": "lock" };
const CHECK_WORDS = { "shared-project": ["Say where new shops are kept", "places to keep them"], "shared-domain": ["Pick the free address new shops start on", "addresses"], "jobs-nudge": ["Check that a new shop starts right away", "starting right away"], "platform-email": ["Set up Colophon’s email", "emails"], "stuck-signups": ["Try the stuck sign-ups again", "sign-ups"], "stale-locks": ["Try the half-finished set-ups again", "half-finished set-ups"] };

/** Can new shops be made? The things to do, each with an ask to copy, and what works in one line. */
export function renderCanJoin({ el, data, onRefresh, onCopy }) {
  const checks = data?.checks ?? [];
  const todo = checks.filter((c) => !c.ok);
  const fine = checks.filter((c) => c.ok).map((c) => CHECK_WORDS[c.id]?.[1] ?? lower(c.summary).replace(/\.$/, ""));
  const again = el("button", { type: "button", className: "cr-link-btn", textContent: "Check again" });
  again.addEventListener("click", async () => { again.disabled = true; await onRefresh(); });
  if (!todo.length) return figureTile({ el }, { title: "Can new shops be made?", figure: "Yes, all set", small: true, tint: "mint", art: "street", aside: again, lead: fine.length ? `Working: ${fine.join(", ")}.` : null });
  const blocked = todo.filter((c) => c.severity === "block").length;
  const look = todo.length - blocked;
  const lead = [blocked ? `${plural(blocked, "thing")} to switch on` : "", look ? `${look} to check` : ""].filter(Boolean).join(", ");
  return board({ el }, { title: blocked ? "New shops can’t be made yet" : "New shops can be made", aside: again, tint: "apricot", lead: `${lead}.` },
    rows({ el }, todo.map((c) => {
      const copy = el("button", { type: "button", className: "rp-btn rp-btn-secondary cr-row-btn", textContent: "Copy the ask", ariaLabel: `Copy the ask: ${CHECK_WORDS[c.id]?.[0] ?? c.summary}` });
      copy.addEventListener("click", () => onCopy(`${c.summary} ${c.fix ?? ""}`.trim(), copy));
      return { mark: CHECK_ICON[c.id] ?? "alert", title: CHECK_WORDS[c.id]?.[0] ?? c.summary, sub: CHECK_WORDS[c.id] ? c.summary : c.fix, action: c.fix ? copy : null };
    }), { label: "What to do" }),
    fine.length ? el("p", { className: "cr-foot-note", textContent: `Working: ${fine.join(", ")}.` }) : null);
}

/** Sign-ups that stopped half way, each with what to do. */
export function renderStuckSignups({ el, button, stuckSignups = [], onForceResume, onResendWelcome }) {
  if (!stuckSignups.length) return null;
  const run = (words, work) => { const b = button(words, "secondary"); b.addEventListener("click", async () => { b.disabled = true; await work(); b.disabled = false; }); return b; };
  return board({ el }, { title: "Stuck sign-ups", lead: `${plural(stuckSignups.length, "sign-up")} stopped half way.`, tint: "alert" },
    rows({ el }, stuckSignups.map((item) => ({ mark: "alert", title: item.shopId, sub: `${item.reason}. Waiting ${item.ageMinutes >= 120 ? plural(Math.round(item.ageMinutes / 60), "hour") : plural(item.ageMinutes ?? 0, "minute")}`,
      action: el("div", { className: "cr-card-actions" }, run("Try again", () => onForceResume(item.shopId)), run("Send the welcome email again", () => onResendWelcome(item.shopId))) })), { label: "Stuck sign-ups" }));
}

const MAKING = { starting: "Trial not started", "in-line": "Waiting for its day", later: "Country not open yet", queued: "In line", making: "Being made", failed: "Stopped", "plan-change-stopped": "Plan change stopped", waiting: "Waiting", "needs-help": "Needs your help", abandoned: "Given up" };
/** Shops being made right now. Nothing being made: one quiet line. */
export function renderMaking({ el, button, shops, when, onRetry }) {
  if (!shops.length) return null;
  return board({ el }, { title: "Shops being made", lead: "Usually about a minute each." }, rows({ el }, shops.map((shop) => {
    const retry = ["starting", "in-line", "later", "queued", "making"].includes(shop.status) ? null : button("Try again", "secondary");
    retry?.classList.add("cr-row-btn");
    retry?.addEventListener("click", () => onRetry(shop, retry));
    const waiting = shop.waitingSince ? `Waiting on its web address since ${when(shop.waitingSince)}${shop.waitedTooLong ? ", over a day" : ""}` : `Started ${when(shop.createdAt)}`;
    return { picture: face({ el }, shop.pressName), title: shop.pressName, sub: [waiting, shop.ownerEmail, shop.message].filter(Boolean).join(". "), level: shop.canRetry ? "bad" : shop.waitedTooLong ? "warn" : "none", words: shop.waitingSince ? "Waiting" : shop.status === "waiting" && shop.canRetry ? "Hit a snag" : MAKING[shop.status] ?? shop.status, action: retry };
  }), { label: "Shops being made" }));
}

/** Everyone waiting, the longest wait first, then those already invited. */
export const inLine = (people) => [...people].sort((a, b) => Number(Boolean(a.invited)) - Number(Boolean(b.invited)) || String(a.joinedAt).localeCompare(String(b.joinedAt)));

/** The mint count of people waiting. */
export function renderWaitingCount({ el, people, making = 0, now = Date.now() }) {
  const waiting = inLine(people).filter((p) => !p.invited);
  return figureTile({ el }, { title: "Waiting for an invite", figure: String(waiting.length), tint: "mint", lead: waiting.length ? `The longest has waited ${plural(daysSince(waiting[0].joinedAt, now), "day")}.${making ? ` ${plural(making, "shop is", "shops are")} being made.` : ""}` : "Nobody is in line." });
}

/** The waitlist itself. */
export function renderWaitlist({ el, button, people, planWords, day, now = Date.now(), onInvite }) {
  if (!people.length) return board({ el }, { title: "The waitlist" }, nothing({ el }, "Nobody is on the waitlist yet", "People who join from the website show here, the longest wait first."));
  return board({ el }, { title: "The waitlist", aside: "Longest wait first" }, rows({ el }, inLine(people).map((person) => {
    const name = person.press || person.name || person.email;
    const send = person.invited ? null : button("Invite", "secondary");
    send?.classList.add("cr-row-btn");
    send?.setAttribute("aria-label", `Invite ${name}`);
    send?.addEventListener("click", () => onInvite(person, send));
    return { picture: face({ el }, name), title: name, sub: [person.press ? person.name : null, name === person.email ? "No name yet" : person.email].filter(Boolean).join(", "), tag: el("span", { className: "cr-wants" }, chipOf({ el }, planWords(person.plan))),
      end: person.invited ? null : plural(daysSince(person.joinedAt, now), "day"), action: person.invited ? chipOf({ el }, "Invited", "mint") : send, data: { joined: day(person.joinedAt) } };
  }), { label: "The waitlist", shown: 25 }));
}
