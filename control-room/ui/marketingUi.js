// Marketing (control-room/marketing.js): how shops find Colophon and what each one costs, the campaigns and one of them,
// the shops that said yes to being shown, and the people to reach. Pure DOM through the `el` the page passes in; the
// drawers and every save are marketingPage.js, the picture maker is postMaker.js, the sums are marketingWords.js.
import { artSrc } from "../artwork.js";
import { pictureOf } from "../shopPicture.js";
import { qrSvg } from "../qr.js";
import { bestOf, bestWords, costOfShop, inWords, isRunning, placeIcon, placeWords, reachKind, REACH_STEPS, shopsWords, withDays } from "../marketingWords.js";
import { keptCents, renderHouses, renderJourney, renderWhatIf } from "./growthUi.js";
import { backLine, letterButton as press, plural } from "./lettersUi.js";
import { board } from "./rows.js";
import { icon } from "./todayUi.js";

const DAY = 86_400_000;
export const longDay = (day) => new Date(`${String(day).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en", { day: "numeric", month: "long", timeZone: "UTC" });
/** An amount without empty cents: CA$38, CA$4.50. */
export const short = (money, currency) => (cents) => money(cents, currency).replace(/\.00$/, "");
const Upper = (words) => words.charAt(0).toUpperCase() + words.slice(1);
const mark = ({ el }, name, tint) => el("span", { className: "cr-mk-mark", dataset: { tint } }, icon(name, 20));
const place = (name, tint, words, href) => ({ name, tint, words, href });

/** The website a campaign or a story shows, or a drawing when there is no picture of it. */
export function sitePicture({ el }, website, { src = null, alt = "" } = {}) {
  if (website?.opens === "pricing") return el("span", { className: "cr-mk-site cr-mk-nosite" }, el("img", { src: artSrc("coins", "apricot"), alt: "" }));
  const found = src ?? pictureOf(website)?.src ?? null;
  return found ? el("img", { className: "cr-mk-site", src: found, alt, loading: "lazy" }) : el("span", { className: "cr-mk-site cr-mk-nosite" }, el("img", { src: artSrc("store", "mint"), alt: "" }));
}
/** A QR code on white, whatever the colours: a camera needs it so. */
export function codeOf({ el }, link, size) {
  const code = el("span", { className: "cr-mk-code", role: "img", ariaLabel: `The code for ${link}`, style: `--size: ${size}px` });
  code.innerHTML = qrSvg(link); // our own drawing: only squares, never the link's text
  return code;
}

/** "4 new shops in December": the line under every Marketing page's title. */
export function monthLine(joined, now) {
  const at = new Date(now);
  const n = joined.filter((iso) => { const d = new Date(iso); return d.getMonth() === at.getMonth() && d.getFullYear() === at.getFullYear(); }).length;
  const month = at.toLocaleDateString("en", { month: "long" });
  return n ? `${n} new shop${n === 1 ? "" : "s"} in ${month}` : `No new shop in ${month} yet`;
}

/** The lilac tile: what brought shops, said as one sentence, or how to begin. */
function workingTile({ el }, { view, money, onNew }) {
  const best = bestOf(view.campaigns);
  const say = short(money, view.growth.currency);
  const shell = (big, line, buttons, picture) => el("section", { className: "cr-tile cr-mk-best" }, el("div", { className: "cr-mk-best-words" }, el("h2", { textContent: "What’s working" }), el("p", { className: "cr-mk-big", textContent: big }), line ? el("p", { textContent: line }) : null, el("div", { className: "cr-mk-acts" }, ...buttons)), picture);
  if (!view.campaigns.length) {
    return shell("Your first campaign shows you what brings in shops", "It gets its own link, its own code to print and a page for the shops you want.", [press({ el }, "Start a campaign", "ink", onNew)], el("img", { className: "cr-mk-best-art", src: artSrc("people", "lilac"), alt: "" }));
  }
  if (!best) {
    const pressed = view.campaigns.reduce((n, c) => n + c.pressed, 0);
    return shell(pressed ? `${Upper(plural(pressed, "person").replace("persons", "people"))} pressed your links. Nobody has asked to join yet` : "Your links are ready. Nobody has pressed one yet", pressed ? "Try other words on the page, or another place." : "Post one, or put its code on a table.", [el("a", { className: "rp-btn rp-btn-primary", href: "#campaigns", textContent: "See your campaigns" }), el("a", { className: "rp-btn rp-btn-secondary cr-on-tint", href: "#posts", textContent: "Make a post" })], el("img", { className: "cr-mk-best-art", src: artSrc("chat", "lilac"), alt: "" }));
  }
  const others = view.campaigns.filter((c) => c !== best);
  const paper = ["flyer", "market"].includes(best.place);
  return shell(bestWords(best, say), best.shops ? (others.some((c) => c.shops) ? "Nothing else has brought in shops for less." : others.length ? "No other campaign has brought a shop yet." : "") : "No shop from it yet.",
    [el("a", { className: "rp-btn rp-btn-primary", href: `#posts/${best.id}`, textContent: paper ? "Print more" : "Make its pictures" }), el("a", { className: "rp-btn rp-btn-secondary cr-on-tint", href: `#campaigns/${best.id}`, textContent: "See the campaign" })],
    el("div", { className: "cr-mk-flyer", ariaHidden: "true" }, sitePicture({ el }, best), el("div", {}, el("b", { textContent: best.opens === "pricing" ? "Work out your own bill" : best.headline }), codeOf({ el }, best.link, 78))));
}

function costTile({ el }, { view, money, now }) {
  const { growth, spentLately } = view;
  const say = short(money, growth.currency);
  const shops = growth.joined.filter((at) => now - Date.parse(at) < growth.days * DAY).length;
  const kept = keptCents(1, growth.feeCents);
  const cost = costOfShop({ spent: spentLately, shops, keptCents: kept });
  const figure = cost ? say(Math.round(cost.each / 100) * 100 || cost.each) : say(spentLately);
  return el("section", { className: "cr-tile cr-mk-cost" }, el("h2", { textContent: cost || !spentLately ? "One new shop costs you" : "Spent so far" }), el("p", { className: "cr-mk-figure", textContent: figure }),
    el("p", { textContent: spentLately ? `${say(spentLately)} spent in ${growth.days} days, ${shops ? `${shops} new shop${shops === 1 ? "" : "s"}` : "no new shop yet"}` : shops ? `${plural(shops, "new shop")} in ${growth.days} days, and nothing spent` : "Nothing spent yet" }),
    el("p", { className: "cr-mk-pays" }, `A shop leaves you about ${say(kept)} a month`, ...(cost?.months ? [", so each one pays for itself in ", el("b", { textContent: `${cost.months} month${cost.months === 1 ? "" : "s"}` }), "."] : [". That is what an ad has to earn back."])));
}

const KIND = { google: place("search", "sky"), invite: place("shops", "mint"), instagram: place("image", "apricot"), typed: place("globe", "sky"), link: place("link", "lilac"), search: place("search", "sky"), assistant: place("chat", "lilac") };
const TINTS = ["lilac", "mint", "sky", "apricot"];
/** Every campaign by its own name, then the ways people come by themselves. */
export function whereFrom(view, money, now) {
  const say = short(money, view.growth.currency);
  const since = new Date(now - view.growth.days * DAY).toISOString().slice(0, 10);
  const runs = view.campaigns.map((c, i) => ({ name: c.title, mark: placeIcon(c), tint: TINTS[(i * 3) % 4], href: `#campaigns/${c.id}`, visits: Object.entries(c.days ?? {}).reduce((n, [day, count]) => (day >= since ? n + count : n), 0), shops: c.shops, cost: c.spentCents ? `${say(c.spentCents)} spent` : "Free" }));
  const known = view.growth.found.filter((f) => f.id !== "campaign").map((f) => ({ name: f.words, mark: KIND[f.id]?.name ?? "globe", tint: KIND[f.id]?.tint ?? "paper", href: f.id === "invite" ? "#referrals" : null, visits: f.visits, shops: f.shops ?? 0, cost: f.id === "invite" ? "Refer a shop" : "Free" }));
  return [...runs, ...known].filter((row) => row.visits || row.shops || row.href?.startsWith("#campaigns")).sort((a, b) => b.shops - a.shops || b.visits - a.visits);
}
function whereTile({ el }, { view, money, now }) {
  const list = whereFrom(view, money, now);
  const top = Math.max(1, ...list.map((row) => row.visits));
  return board({ el }, { title: "Where shops come from", aside: `The last ${view.growth.days} days` }, list.length ? el("ul", { className: "cr-mk-from" }, ...list.map((row) => el("li", {},
    mark({ el }, row.mark, row.tint), row.href ? el("a", { href: row.href, textContent: row.name }) : el("b", { textContent: row.name }),
    el("span", { className: "cr-mk-bar", dataset: { tint: row.tint }, ariaHidden: "true" }, el("i", { style: `width: ${row.visits ? Math.max(2, (row.visits / top) * 100) : 0}%` })),
    el("span", { className: "cr-mk-visits", textContent: plural(row.visits, "visit") }), el("b", { className: "cr-mk-shops", dataset: row.shops ? {} : { none: "" }, textContent: shopsWords(row.shops) }), el("span", { className: "cr-mk-spent", textContent: row.cost }))))
    : el("p", { className: "cr-steps-note", textContent: "As people visit the website, this shows whether they came from a campaign, Google, a shop’s invite or somewhere else." }));
}

export function renderGrowthPage({ el, view, money, now, onNew }) {
  const { growth } = view;
  return [
    el("div", { className: "cr-mk-pair" }, workingTile({ el }, { view, money, onNew }), costTile({ el }, { view, money, now })),
    whereTile({ el }, { view, money, now }),
    el("div", { className: "cr-grow" }, renderJourney({ el, growth }), renderHouses({ el, growth, now })),
    renderWhatIf({ el, growth, money }),
    growth.unread.length ? el("p", { className: "cr-steps-note", role: "status", textContent: `Not read just now: ${growth.unread.join(", ")}.` }) : null,
  ];
}

/** "Running until January 31", "Stopped". */
export const runWords = (c, now) => (isRunning(c, now) ? (c.until ? `Running until ${longDay(c.until)}` : "Running") : c.state === "stopped" ? "Stopped" : `Ended on ${longDay(c.until)}`);
const spentBar = ({ el }, share) => el("span", { className: "cr-mk-limit", ariaHidden: "true" }, el("i", { style: `width: ${Math.min(100, Math.max(share ? 3 : 0, share * 100))}%`, dataset: share >= 1 ? { over: "" } : {} }));

export function renderCampaigns({ el, view, money, now, onNew }) {
  const say = short(money, view.growth.currency);
  if (!view.campaigns.length) {
    return [el("section", { className: "cr-tile cr-mk-empty" }, el("div", {}, el("p", { className: "cr-mk-big", textContent: "Give every place its own link" }), el("p", { textContent: "A flyer at a market, a post, a mention in a newsletter. Each gets a page made for the shops you want there, and you see how many came." }), press({ el }, "Start a campaign", "ink", onNew)), el("img", { src: artSrc("link", "sky"), alt: "" }))];
  }
  return [el("ul", { className: "cr-mk-cards" }, ...view.campaigns.map((c) => el("li", { className: "cr-tile cr-mk-card", dataset: c.running ? {} : { over: "" } },
    el("div", { className: "cr-mk-shot" }, sitePicture({ el }, c), el("span", { className: "cr-mk-place" }, icon(placeIcon(c), 15), placeWords(c))),
    el("h2", {}, el("a", { href: `#campaigns/${c.id}`, textContent: c.title })), el("p", { className: "cr-mk-quiet", textContent: runWords(c, now) }),
    el("dl", { className: "cr-mk-three" }, ...[[c.pressed, "pressed it"], [c.asked, "asked to join"], [c.shops, c.shops === 1 ? "shop" : "shops"]].map(([n, words]) => el("div", {}, el("dt", { textContent: words }), el("dd", { textContent: n.toLocaleString("en") })))),
    c.spentCents || c.limitCents ? el("div", { className: "cr-mk-card-foot" }, el("span", { textContent: c.limitCents ? `${say(c.spentCents)} of ${say(c.limitCents)}` : `${say(c.spentCents)} spent` }), c.limitCents ? spentBar({ el }, c.spentCents / c.limitCents) : null) : el("div", { className: "cr-mk-card-foot" }, el("span", { textContent: "Nothing spent" })))))];
}

export function renderCampaign({ el, view, campaign: c, money, now, on }) {
  const say = short(money, view.growth.currency);
  const style = view.starters.find((s) => s.id === c.starter);
  const steps = [["sky", c.pressed, "pressed it"], ["lilac", c.asked, "asked to join"], ["apricot", c.shops, c.shops === 1 ? "started a shop" : "started shops"], ["mint", c.opened, "open so far"]];
  const waiting = c.waiting.length;
  const where = placeWords(c);
  const online = ["instagram", "facebook", "tiktok", "youtube", "pinterest", "reddit", "google", "linkedin"].includes(c.place);
  const over = c.limitCents && c.spentCents >= c.limitCents;
  const freeDays = Math.max(c.running ? c.trialDays ?? 0 : 0, view.trialDays ?? 0);
  return [
    el("div", { className: "cr-letter-top" }, el("div", {}, backLine({ el }, "Campaigns", "#campaigns"), el("h1", { className: "cr-letter-title", textContent: c.title }), el("p", { className: "cr-letter-lead", textContent: `${runWords(c, now)}, ${where}${c.trialDays && c.running ? `. Shops it brings get ${c.trialDays} days free` : ""}` })),
      el("div", { className: "cr-letter-acts" }, el("a", { className: "rp-btn rp-btn-secondary cr-outline", href: `#posts/${c.id}`, textContent: "Make its pictures" }), c.running ? press({ el }, "Stop it", "ink", on.stop) : press({ el }, "Start it again", "ink", on.start))),
    el("div", { className: "cr-mk-pair" },
      el("section", { className: "cr-tile" }, el("h2", { textContent: "From seeing it to opening" }), el("div", { className: "cr-mk-steps" }, ...steps.map(([tint, n, words]) => el("div", { dataset: { tint } }, el("b", { textContent: n.toLocaleString("en") }), el("span", { textContent: words })))),
        el("div", { className: "cr-mk-after" }, el("p", { textContent: waiting ? `${Upper(inWords(waiting))} ${waiting === 1 ? "person" : "people"} started and ${waiting === 1 ? "hasn’t" : "haven’t"} opened yet.` : c.shops ? "Everyone who started has opened." : c.pressed ? "A month or so says more than a day." : "The first press shows here the moment it happens." }), waiting ? press({ el }, waiting === 1 ? "Write to them" : `Write to the ${inWords(waiting)}`, "ink", on.write) : null)),
      el("section", { className: "cr-tile cr-mk-money" }, el("h2", { textContent: "Spent" }), el("p", { className: "cr-mk-figure", textContent: say(c.spentCents) }), c.limitCents ? el("p", { textContent: `of the ${say(c.limitCents)} you set` }) : null, c.limitCents ? spentBar({ el }, c.spentCents / c.limitCents) : null,
        el("p", { className: "cr-mk-money-note", textContent: over ? `You’ve reached it.${online ? ` Stop the ad on ${where}, or raise the limit.` : ""}` : c.limitCents ? `You get an email at ${say(c.limitCents)}${online ? `, so you can stop the ad on ${where}` : ""}.` : c.perDayCents ? `${say(c.perDayCents)} a day. Set a limit and you get an email when it’s reached.` : "Add what you pay for it, and you see what each shop cost." }),
        el("div", { className: "cr-mk-acts" }, press({ el }, "Add what you spent", "ink", on.spend), c.spent.length || c.perDayCents ? press({ el }, "Every amount", "paper", on.amounts) : null))),
    el("div", { className: "cr-mk-pair" },
      el("section", { className: "cr-tile cr-mk-pageof" }, el("div", { className: "cr-board-head" }, el("h2", { textContent: "The page it opens" }), el("div", { className: "cr-mk-acts" }, el("a", { className: "cr-link-btn", href: `${c.link}?look=1`, target: "_blank", rel: "noopener", textContent: "Open it" }), press({ el }, "Change it", "outline", on.edit))),
        style || c.opens === "pricing" ? null : el("p", { className: "cr-steps-note", textContent: "The website you chose isn’t offered to shops now, so the page shows another." }),
        el("div", { className: "cr-mk-preview", ariaHidden: "true" }, el("div", {}, el("span", { className: "cr-mk-wm", textContent: "Colophon" }), ...(c.opens === "pricing" ? [el("b", { textContent: "The pricing page" }), el("p", { textContent: "People set how busy their shop is and see their own bill." })] : [el("b", { textContent: withDays(c.headline, freeDays) }), el("p", { textContent: withDays(c.line, freeDays) }), el("i", { textContent: "Start with this website" })])), sitePicture({ el }, c.opens === "pricing" || style || !view.starters.length ? c : { starter: view.starters[0].id, style: view.starters[0].styles[0]?.id }))),
      el("section", { className: "cr-tile cr-mk-link" }, el("h2", { textContent: "Its own link" }), el("div", {}, codeOf({ el }, c.link, 124), el("p", {}, el("b", { textContent: `/go/${c.id}` }), "For a post, a flyer or a table card")), el("div", { className: "cr-mk-acts" }, press({ el }, "Copy link", "ink", on.copy), press({ el }, "Save the code", "outline", on.code)))),
    !c.pressed && !c.spent.length ? el("div", {}, press({ el }, "Throw this campaign away", "outline", on.remove)) : null,
  ];
}

export function renderStories({ el, view, now, on }) {
  const who = (s) => [s.name, s.place].filter(Boolean).join(", ");
  const picture = (s) => sitePicture({ el }, s.website, { src: s.picture, alt: `The website of ${s.name}` });
  const said = view.stories.filter((s) => s.state === "yes");
  const rest = view.stories.filter((s) => s.state !== "yes");
  const big = (s) => el("section", { className: "cr-tile cr-mk-story" }, picture(s), el("div", {}, el("p", { className: "cr-mk-quiet", textContent: who(s) }), el("blockquote", { textContent: `“${s.words}”` }),
    el("p", { className: "cr-mk-quiet", textContent: `${s.person || "They"} said yes on ${longDay(s.answeredAt)}. ${s.onSite ? "It’s on your website and ready to post." : "Ready to post, and to put on your website."}` }),
    el("div", { className: "cr-mk-acts" }, s.onSite ? el("a", { className: "rp-btn rp-btn-primary", href: `#posts/story-${s.shopId}`, textContent: "Make a post" }) : press({ el }, "Put it on the website", "ink", () => on.site(s, true)), s.onSite ? press({ el }, "Take it off the website", "outline", () => on.site(s, false)) : el("a", { className: "rp-btn rp-btn-secondary cr-outline", href: `#posts/story-${s.shopId}`, textContent: "Make a post" }))));
  const card = (s, line, end) => el("li", { className: "cr-tile cr-mk-ask" }, picture(s), el("div", {}, el("div", {}, el("h2", { textContent: s.name }), el("p", { textContent: line })), end));
  const old = (s) => now - Date.parse(s.askedAt) > 30 * DAY;
  const cards = [
    ...view.worthAsking.map((s) => card(s, s.orders === 1 ? "Its first order" : `${plural(s.orders, "order")} so far`, view.canEmail ? press({ el }, `Ask ${s.owner ?? "them"}`, "ink", (e) => on.ask(s, e.currentTarget)) : null)),
    ...rest.map((s) => card(s, `Asked on ${longDay(s.askedAt)}`, s.state === "asked" && old(s) ? press({ el }, "Ask again", "outline", (e) => on.ask(s, e.currentTarget)) : el("span", { className: "cr-mk-quiet", textContent: s.state === "no" ? "Said no" : "Waiting for a yes" }))),
  ];
  return [
    ...said.map(big),
    said.length ? null : el("section", { className: "cr-tile cr-mk-empty", dataset: { tint: "mint" } }, el("div", {}, el("p", { className: "cr-mk-big", textContent: "A real shop says it better than an ad" }), el("p", { textContent: view.worthAsking.length ? "Ask one below. They write a sentence and say yes, and then you can show them on your website and in a post." : "When a shop has its first order, you can ask it here. Nothing is shown without the owner’s yes." })), el("img", { src: artSrc("store", "mint"), alt: "" })),
    cards.length ? el("section", {}, el("h2", { className: "cr-letter-h", textContent: said.length ? "Ask another" : "Worth asking" }), el("ul", { className: "cr-mk-asks" }, ...cards)) : null,
  ];
}

/** "Nudge on December 28", and whether that day has come. */
const nudge = (p, now) => (p.remindOn ? { due: Date.parse(`${p.remindOn}T00:00:00`) <= now, words: Date.parse(`${p.remindOn}T00:00:00`) <= now ? (p.step === "write" ? "Time to write" : "Time to write again") : `Reminder on ${longDay(p.remindOn)}` } : null);
export function renderReach({ el, view, now, onOpen, onAdd }) {
  const runs = new Map(view.campaigns.map((c) => [c.id, c]));
  return [
    view.people.length ? null : el("section", { className: "cr-tile cr-mk-empty", dataset: { tint: "apricot" } }, el("div", {}, el("p", { className: "cr-mk-big", textContent: "Who already talks to the shops you want?" }), el("p", { textContent: "People who run a market, a newsletter, a class. Keep them here, and get reminded to write again." }), press({ el }, "Add someone", "ink", onAdd)), el("img", { src: artSrc("letter", "apricot"), alt: "" })),
    view.people.length ? el("div", { className: "cr-mk-reach" }, ...REACH_STEPS.map((step) => {
      const list = view.people.filter((p) => p.step === step.id);
      return el("section", { dataset: list.length ? {} : { none: "" } }, el("div", { className: "cr-mk-reach-head" }, el("h2", { textContent: step.words }), el("span", { textContent: String(list.length) })), el("ul", {}, ...list.map((p) => {
        const when = nudge(p, now);
        const run = runs.get(p.campaign);
        const open = el("button", { type: "button", className: "cr-mk-person", dataset: step.tint ? { tint: step.tint } : {} }, el("span", { textContent: reachKind(p) }), el("b", { textContent: p.name }), p.note ? el("span", { textContent: p.note }) : null,
          run ? el("em", {}, icon(placeIcon(run), 14), run.shops ? `${plural(run.shops, "shop")} from ${run.title}` : run.title) : null, when ? el("em", { dataset: when.due ? { due: "" } : {} }, icon("bell", 14), when.words) : null);
        open.addEventListener("click", () => onOpen(p));
        return el("li", {}, open);
      })), list.length ? null : el("p", { className: "cr-mk-none", textContent: "Nobody yet" }));
    })) : null,
  ];
}
