// Shops › This morning (control-room/morning.js) and Websites › Speed on phones (control-room/phoneSpeed.js): the trouble
// first in big plain words, then every shop on one line. Pure DOM through the `el` the page passes in.
import { blank, board } from "./rows.js";
import { agoWords } from "./shopsUi.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const cap = (words) => `${words[0].toUpperCase()}${words.slice(1)}`;
export const secondsWords = (n) => `${n.toFixed(1)}s`;
const clock = (at) => new Date(at).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }).replace(/\./g, "").toLowerCase();

/** "20 minutes ago", "This morning", "Yesterday", "9 days ago". A bare day (a sale at a fair) never claims an hour. */
export function sinceWords(at, now = new Date()) {
  if (!at) return "";
  const bare = /^\d{4}-\d{2}-\d{2}$/.test(at);
  const when = new Date(bare ? `${at}T12:00:00` : at);
  const past = now.getTime() - when.getTime();
  if (!bare && past < HOUR) return many(Math.max(1, Math.round(past / 60_000)), "minute") + " ago";
  const ago = agoWords(when.toISOString(), now);
  return ago === "today" ? (bare ? "Today" : when.getHours() < 12 ? "This morning" : "Today") : cap(ago);
}
/** "every day or two", "about every 4 days": how often a shop sells. */
export const usualWords = (days) => (days <= 1.3 ? "most days" : days <= 2.4 ? "every day or two" : `about every ${Math.round(days)} days`);
const sinceNight = (at, now) => { const ago = agoWords(at, now); return ago === "today" ? `since ${clock(at)}` : ago === "yesterday" ? "since yesterday" : `for ${ago.replace(" ago", "")}`; };

export function morningLine(view) {
  if (!view.at) return "Every shop, looked over at six each morning";
  const n = new Set(view.troubles.map((t) => t.shopId)).size;
  return `${many(view.shops.length, "shop")}. ${n ? `${COUNT[n] ?? n} ${n === 1 ? "needs" : "need"} a look.` : "All is well."}`;
}

function button({ el }, words, className, run) {
  const b = el("button", { type: "button", className: `rp-btn ${className}`, textContent: words });
  b.addEventListener("click", async () => { b.disabled = true; try { await run(b); } finally { b.disabled = false; } });
  return b;
}
const bigTile = ({ el }, { tone, title, big, words, actions = [] }) => el("section", { className: "cr-tile cr-morning-tile", dataset: { tone } },
  el("h2", { textContent: title }), el("p", { className: "cr-morning-big", textContent: big }), el("p", { className: "cr-morning-why", textContent: words }),
  actions.length ? el("div", { className: "cr-morning-actions" }, ...actions) : null);

/** One trouble in the tile's own voice. */
export function troubleWords(kind, shop, now) {
  if (kind === "emails") {
    const { n, since, gaveUp } = shop.stuck;
    return { tone: "bad", big: `${many(n, "email")} stuck`, words: `${n === 1 ? "It has" : "They have"} been waiting ${since ? sinceNight(since, now) : "a while"}.${gaveUp ? ` The shop has stopped trying ${gaveUp === n ? (n === 1 ? "it" : "them") : `${gaveUp} of them`}.` : " The shop keeps trying."}` };
  }
  if (kind === "backup") return { tone: "bad", big: "No fresh backup", words: shop.backupAt ? `The last good one was ${agoWords(shop.backupAt, now)}. A shop is copied every night.` : "No good copy of this shop has been made yet." };
  if (kind === "quiet") {
    const days = agoWords(shop.lastSale, now).replace(" ago", "");
    return { tone: "warn", big: `No sale for ${days}`, words: `It usually sells ${usualWords(shop.usual)}.${shop.lastEmail ? ` Its last email went out ${agoWords(shop.lastEmail, now)}.` : ""} Try its checkout, in case shoppers aren’t getting through.` };
  }
  return { tone: "warn", big: `Opens in ${secondsWords(shop.speed)}`, words: "Slow on a phone, so some shoppers leave before they see it." };
}

export function renderMorning({ el, view, now = new Date(), onOpen, onWrite, onSendAgain, onSpeed }) {
  const tools = { el };
  if (!view.shops.length) return blank(tools, { art: "letterbox", tint: "apricot", title: "The first look comes tomorrow at six", words: "Every open shop then shows here on one line." });
  const byId = new Map(view.shops.map((s) => [s.shopId, s]));
  const tiles = view.troubles.slice(0, 2).map(({ kind, shopId }) => {
    const shop = byId.get(shopId);
    const open = button(tools, "Open the shop", kind === "quiet" || kind === "backup" ? "rp-btn-primary" : "cr-morning-second", () => onOpen(shop));
    const actions = kind === "emails" ? [button(tools, shop.stuck.n === 1 ? "Send it again" : "Send them again", "rp-btn-primary", () => onSendAgain(shop)), open]
      : kind === "slow" ? [button(tools, "See what slows it", "rp-btn-primary", onSpeed), open]
        : kind === "quiet" && !shop.testShop ? [open, button(tools, shop.owner ? `Write to ${shop.owner}` : "Write to the owner", "cr-morning-second", () => onWrite(shop))] : [open];
    return bigTile(tools, { title: shop.name, ...troubleWords(kind, shop, now), actions });
  });
  if (!tiles.length) tiles.push(bigTile(tools, { tone: "good", title: "Every shop", big: "A good night", words: "Emails are going out, every shop was copied, and nobody has gone quiet." }));

  // A real table: four facts for every shop, read across or down. On a phone each shop becomes its own block.
  const cell = (name, words, tone) => el("td", { dataset: { name } }, tone ? el("span", { className: "cr-dot", dataset: { tone }, ariaHidden: "true" }) : null, tone ? el("b", { textContent: words }) : words);
  const line = (shop) => {
    const open = el("button", { type: "button", className: "rp-btn rp-btn-secondary rp-btn-sm", textContent: "Open", ariaLabel: `Open ${shop.name}` });
    open.addEventListener("click", () => onOpen(shop));
    const paused = shop.paused ? "Paused" : null;
    const facts = shop.unread ? [el("td", { colSpan: 4, className: "cr-morning-unread", textContent: "This shop couldn’t be read this morning." })] : [
      cell("Last sale", paused ?? (sinceWords(shop.lastSale, now) || "None yet"), shop.quiet ? "warn" : null),
      cell("Last email", shop.stuck ? `${shop.stuck.n} stuck` : paused ?? (sinceWords(shop.lastEmail, now) || "None yet"), shop.stuck ? "bad" : null),
      cell("Last backup", !shop.backupAt ? "None yet" : agoWords(shop.backupAt, now) === "today" ? clock(shop.backupAt) : cap(agoWords(shop.backupAt, now)), shop.backupLate ? "bad" : null),
      cell("On a phone", paused ?? (shop.speed === null ? "Not timed yet" : shop.slow ? `Slow, ${secondsWords(shop.speed)}` : `Opens in ${secondsWords(shop.speed)}`), !paused && shop.slow ? "warn" : null),
    ];
    return el("tr", {}, el("th", { scope: "row" }, shop.name, shop.testShop ? el("small", { textContent: "Test shop" }) : null), ...facts, el("td", { className: "cr-morning-open" }, open));
  };
  return el("div", { className: "cr-boards-stack" },
    el("div", { className: "cr-boards cr-morning-tiles", dataset: { n: String(tiles.length) } }, ...tiles),
    el("section", { className: "cr-tile cr-board-tile" },
      el("table", { className: "cr-morning-table" },
        el("caption", { className: "rp-sr-only", textContent: "Every shop this morning" }),
        el("thead", {}, el("tr", {}, ...["Shop", "Last sale", "Last email", "Last backup", "On a phone"].map((words) => el("th", { scope: "col", textContent: words })), el("td", {}))),
        el("tbody", {}, ...view.shops.map(line))),
      el("p", { className: "cr-morning-read", textContent: `Read ${agoWords(view.at, now)} at ${clock(view.at)}` })));
}

// ── Speed on phones ──
const sizeWords = (bytes) => `${(bytes / 1_000_000).toFixed(1)} MB`;
const longSeconds = (n) => `${n.toFixed(1)} seconds`;

/** The note to a slow shop's owner, naming each photo and what to do. */
export const slowNote = (shop) => (owner, me) => ({
  subject: "Your website could open faster on phones",
  body: `Hi${owner ? ` ${owner}` : ""},\n\nYour home page takes about ${Math.round(shop.seconds)} seconds to open on a phone. Most of that is ${shop.photos.length === 1 ? "one big photo" : "a few big photos"}:\n\n${shop.photos.map((p) => `• ${p.title ?? "A photo on your home page"}, ${sizeWords(p.bytes)}`).join("\n")}\n\nTo fix ${shop.photos.length === 1 ? "it" : "them"}, open ${shop.photos.length === 1 ? "it" : "each one"} in your admin, take the photo off, and add it again. It’s made the right size as it goes in, and it will look just the same.\n\n${me}`,
});

export function renderPhoneSpeed({ el, view, onWrite, onCheck }) {
  const tools = { el };
  const timed = view.shops.filter((s) => typeof s.seconds === "number");
  if (!timed.length) return blank(tools, { art: "phone", tint: "lilac", title: "No website has been timed yet", words: "A few are timed each night, and every one within a week." });
  const worst = timed[0].seconds > view.slow ? timed[0] : null;
  const count = timed.filter((s) => s.seconds > view.slow).length;
  const tiles = [];
  if (worst) {
    const photos = worst.photos ?? [];
    const times = worst.seconds / view.fast;
    const much = times >= 2 ? `more than ${times >= 3 ? "three times" : "twice"} as long as it should be` : "longer than it should be";
    const said = el("p", { className: "cr-morning-said", role: "status" });
    tiles.push(el("section", { className: "cr-tile cr-morning-tile", dataset: { tone: "warn" } },
      el("h2", { textContent: `${worst.name} is slow` }), el("p", { className: "cr-morning-big cr-speed-big", textContent: longSeconds(worst.seconds) }),
      el("p", { className: "cr-morning-why", textContent: `That is ${much}. ${photos.length ? `${photos.length === 1 ? "One big photo is" : `${COUNT[photos.length]} big photos are`} most of it.` : "Its photos are a good size, so something else on the page is holding it up."}` }),
      el("div", { className: "cr-morning-actions" },
        photos.length && !worst.testShop ? button(tools, worst.owner ? `Tell ${worst.owner} how to fix it` : "Tell the owner how to fix it", "rp-btn-primary", () => onWrite(worst)) : null,
        button(tools, "Time it again", photos.length && !worst.testShop ? "cr-morning-second" : "rp-btn-primary", async () => {
          said.textContent = "Timing it. This takes about half a minute.";
          try { await onCheck(worst); } catch (failure) { said.textContent = failure.message; }
        })), said));
    tiles.push(el("section", { className: "cr-tile cr-morning-tile", dataset: { tone: "warn" } }, el("h2", { textContent: "What slows it down" }),
      photos.length
        ? el("ul", { className: "cr-speed-photos" }, ...photos.map((p) => el("li", {}, el("img", { src: p.url, alt: "", loading: "lazy", width: 44, height: 62 }), el("span", { textContent: p.title ? `${p.title}, on the home page` : "A photo on the home page" }), el("b", { textContent: sizeWords(p.bytes) }))))
        : el("div", {}, el("p", { className: "cr-morning-why", textContent: `Everything on the page together is ${sizeWords(worst.weight ?? 0)}. Google’s own report names each part.` }),
          el("a", { className: "rp-btn cr-morning-second", target: "_blank", rel: "noopener", href: `https://pagespeed.web.dev/analysis?${new URLSearchParams({ url: worst.site ?? "", form_factor: "mobile" })}`, textContent: "Open Google’s report" }))));
  } else {
    tiles.push(bigTile(tools, { tone: "good", title: "Every website", big: timed[0].seconds <= view.fast ? "All fast" : "None is slow", words: `The slowest is ${timed[0].name}, in ${longSeconds(timed[0].seconds)}.` }));
  }
  // Every bar shares one scale, with room past the slowest.
  const top = Math.max(view.slow * 1.5, timed[0].seconds * 1.03);
  const share = (n) => `${Math.min(100, (n / top) * 100).toFixed(1)}%`;
  const bars = view.shops.map((s) => {
    const known = typeof s.seconds === "number";
    const track = el("span", { className: "cr-speed-track", ariaHidden: "true" }, known ? el("span", { className: "cr-speed-bar", dataset: { tone: s.seconds > view.slow ? "warn" : s.seconds > view.fast ? "fair" : "good" } }) : null, el("i", {}));
    if (known) track.firstChild.style.width = share(s.seconds);
    track.lastChild.style.left = share(view.fast);
    return el("li", {}, el("span", { className: "cr-speed-name" }, s.name, s.testShop ? el("small", { textContent: "Test shop" }) : null), track, el(known && s.seconds > view.slow ? "b" : "span", { className: "cr-speed-end", textContent: known ? longSeconds(s.seconds) : "Not timed yet" }));
  });
  return el("div", { className: "cr-boards-stack" },
    el("div", { className: "cr-boards cr-morning-tiles", dataset: { n: String(tiles.length) } }, ...tiles),
    board(tools, { title: count > 1 ? `Every website, ${count} slow` : "Every website", aside: `The line marks ${view.fast} seconds, where Google calls a page fast` },
      el("ul", { className: "cr-speed-list" }, ...bars),
      view.paused.length ? el("p", { className: "cr-morning-read", textContent: view.paused.length === 1 ? `${view.paused[0]} is paused.` : `${view.paused.slice(0, -1).join(", ")} and ${view.paused.at(-1)} are paused.` }) : null));
}
