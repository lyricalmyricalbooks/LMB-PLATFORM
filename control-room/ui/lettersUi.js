// Inbox › Emails and news (control-room/letters.js): the four ways to start, what is going out next, what was sent with
// how many pressed it, who a letter goes to, and how one did. The writer itself is letterWriter.js.
import { artSrc, hasArt } from "../artwork.js";
import { blocksFor, monthName, monthOrders, monthWords, reaches, whoWords } from "../letterWords.js";
import { shopPicture } from "../shopPicture.js";
import { smallMail } from "./letterView.js";
import { board, nothing, rows, stateWords } from "./rows.js";
import { bar } from "./tiles.js";
import { icon } from "./todayUi.js";

export const plural = (n, one) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const countWords = (n) => COUNT[n] ?? n.toLocaleString("en");
const longDay = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortDay = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const clock = (time) => time.replace(/^0/, "");
const button = ({ el }, words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone === "ink" ? "primary" : "secondary"}${tone === "paper" ? " cr-on-tint" : tone === "outline" ? " cr-outline" : ""}`, ...more }, words); if (onPress) b.addEventListener("click", onPress); return b; };
export const nameOfLetter = (letter) => letter.subject || letter.blocks?.find((b) => b.kind === "tile" && b.title)?.title || (letter.start === "month" ? `Your ${monthName(letter.month)}` : "No subject yet");
export const backLine = ({ el }, words, href) => el("a", { className: "cr-back-link cr-letter-back", href }, icon("back", 17), words);

/** Overlapping little websites, up to four. */
export const faces = ({ el }, shops, most = 4) => el("span", { className: "cr-faces", ariaHidden: "true" }, ...shops.slice(0, most).map((shop) => shopPicture({ name: shop.name, website: shop.website })));

/** When it goes, in words. */
export const whenWords = (when) => (when?.day ? `${longDay(when.day)}, ${clock(when.time)}` : "Now");

/** What each start looks like, as a small email. */
function examples(shops) {
  const shop = shops.find((s) => !s.test && s.owner) ?? shops.find((s) => !s.test) ?? { name: "Your shop", owner: "Maya", website: null };
  return { shop, list: [
    { kind: "new", title: "Something new", line: "One feature, with a button to it", blocks: [{ kind: "tile", title: "Send a gift card by email", art: "gift", tint: "sky" }, { kind: "words", text: "Hello {name},\n\nYour customers can now pick the day a gift card arrives." }, { kind: "button", words: "Try it" }] },
    { kind: "month", title: "The month", line: "Fills itself in: what’s new, and each shop’s own numbers", month: { figure: "212", text: `orders at ${shop.name}, your best month yet.` }, blocks: [{ kind: "numbers" }, { kind: "two", items: [{ title: "Gift cards by email", text: "Pick the day", art: "gift", tint: "lilac" }, { title: "Fewer parcels lost", text: "Address checks", art: "parcel", tint: "apricot" }] }] },
    { kind: "tip", title: "A tip for the season", line: "Ideas for a busy week, in your words", blocks: [{ kind: "tile", title: "Ready for a busy week?", art: "calendar", tint: "lilac" }, { kind: "words", text: "Hello {name},\n\nThree small things to do before the rush." }] },
    { kind: "must", title: "A change they must know", line: "Counts the 30 days, and always goes to everyone", blocks: [{ kind: "tile", title: "Our price changes on 1 March", art: "clock", tint: "apricot" }, { kind: "words", text: "Hello {name},\n\nHere is what changes, and when." }] },
  ] };
}

/** The picture beside a sent one: its drawing, or a letter. */
function thumb({ el }, blocks) {
  const block = blocks?.find((b) => b.art) ?? blocks?.find((b) => b.kind === "two")?.items[0] ?? { art: blocks?.some((b) => b.kind === "numbers") ? "coins" : "letter", tint: "mint" };
  const id = hasArt(block.art) ? block.art : "letter";
  return el("span", { className: "cr-letter-thumb", dataset: { tint: block.tint } }, el("img", { src: artSrc(id, block.tint), alt: "" }));
}

/**
 * The page. `view` is /control/letters, `news` what went to Home before letters ({ id, title, picture, tint, day, to,
 * seen, pressed, action }), newest first.
 */
export function renderLetters({ el, view, news = [], notices = null, nameOf, onStart, onHold, onDrop }) {
  const { shop, list } = examples(view.shops);
  const starts = el("section", { ariaLabel: "Start with" }, el("h2", { className: "cr-letter-h", textContent: "Start with" }), el("div", { className: "cr-starts" }, ...list.map((one) => {
    const b = el("button", { type: "button", className: "cr-start" }, el("span", { className: "cr-start-mail" }, smallMail({ el }, one.blocks, shop, one.month)), el("b", { textContent: one.title }), el("span", { className: "cr-start-line", textContent: one.line }));
    b.addEventListener("click", () => onStart(one.kind, b));
    return b;
  })));

  const waiting = view.letters.filter((l) => l.state === "waiting").sort((a, b) => String(a.when.day ?? "").localeCompare(String(b.when.day ?? "")));
  const open = view.letters.filter((l) => ["draft", "held"].includes(l.state));
  const go = (letter) => el("a", { className: "rp-btn rp-btn-primary", href: `#messages/${letter.id}`, textContent: "Open" });
  const [next, ...later] = waiting;
  const line = (letter, sub, action) => el("div", { className: "cr-going-line" }, el("div", {}, el("b", { textContent: nameOfLetter(letter) }), el("p", { textContent: sub })), action);
  const nextTile = el("section", { className: "cr-tile cr-going", dataset: { tint: "lilac" } }, el("h2", { textContent: "Going out next" }),
    next ? el("div", {}, el("p", { className: "cr-going-title", textContent: nameOfLetter(next) }),
      el("p", { textContent: next.got ? `On its way. ${plural(next.got, "shop")} ${next.got === 1 ? "has" : "have"} it, ${next.left} to go.` : `${whenWords(next.when)}${next.when.day ? ", in each shop’s own time" : ""}. ${plural(next.list.length, "shop")}.` }),
      el("div", { className: "cr-going-go" }, go(next), button({ el }, next.got ? "Stop the rest" : "Hold it", "paper", () => onHold(next))))
      : el("p", { className: "cr-going-none", textContent: open.length ? "Nothing is waiting to go." : "Nothing is waiting to go. Pick a way to start above." }),
    ...later.map((l) => line(l, `${whenWords(l.when)}, ${plural(l.list.length, "shop")}`, el("a", { className: "rp-btn rp-btn-secondary cr-on-tint", href: `#messages/${l.id}`, textContent: "Open" }))),
    ...open.slice(0, 4).map((l) => {
      const bin = l.state === "draft" ? el("button", { type: "button", className: "cr-letter-bin", ariaLabel: `Throw away ${nameOfLetter(l)}`, title: "Throw away" }, icon("bin", 18)) : null;
      bin?.addEventListener("click", () => onDrop(l));
      return line(l, l.state === "held" ? `Held after ${plural(l.got, "shop")}` : l.id.startsWith("month-") && l.by === "colophon" ? "Written for you. Look it over, then send it." : `Not finished, saved ${shortDay(l.savedAt)}`, el("span", { className: "cr-going-act" }, bin, el("a", { className: "rp-btn rp-btn-secondary cr-on-tint", href: `#messages/${l.id}`, textContent: "Go on" })));
    }));

  const sent = view.letters.filter((l) => l.state === "sent" || (l.state === "waiting" && l.got) || l.state === "held").map((l) => ({
    at: l.firstAt ?? l.approvedAt, title: nameOfLetter(l), href: `#messages/${l.id}`, blocks: l.blocks, sub: `${shortDay(l.firstAt ?? l.approvedAt)}, to ${plural(l.got || l.list.length, "shop")}`, percent: l.got ? (l.pressedCount / l.got) * 100 : 0,
    words: l.blocks.some((b) => ["button", "website"].includes(b.kind)) ? `${l.pressedCount} pressed it${l.startedCount ? `, ${l.startedCount} started using it` : ""}` : `${plural(l.got, "owner")} got it`,
  }));
  const all = [...sent, ...news].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const items = all.map((one, i) => el("li", { hidden: i >= 6 }, one.picture ? el("span", { className: "cr-letter-thumb", dataset: { tint: one.tint } }, el("img", { src: one.picture, alt: "" })) : thumb({ el }, one.blocks),
    el("div", { className: "cr-letter-words" }, el("h3", {}, one.href ? el("a", { href: one.href, textContent: one.title }) : one.title), el("p", { textContent: one.sub }), one.action ?? null),
    el("div", { className: "cr-letter-did" }, bar({ el }, one.percent), el("p", { textContent: one.words }))));
  const more = items.length > 6 ? el("button", { type: "button", className: "cr-link-btn", textContent: `Show ${items.length - 6} more` }) : null;
  more?.addEventListener("click", () => { for (const item of items) item.hidden = false; more.remove(); });
  const sentTile = el("section", { className: "cr-tile" }, el("h2", { textContent: "Sent" }), items.length ? el("ul", { className: "cr-letter-list" }, ...items) : nothing({ el }, "Nothing sent yet", "What you send shows here, with how many owners pressed it."), more);
  return [starts, el("div", { className: "cr-letter-pair" }, nextTile, sentTile), notices];
}

/** Who gets it: groups to join, the shops that makes, and names to tick. `onUse(who)` takes the choice back. */
export function renderWho({ el, letter, view, users, onUse, onFresh }) {
  const shops = view.shops.filter((s) => s.canEmail || s.home);
  let groups = [...(letter.who.groups ?? [])];
  let ticked = [...(letter.who.shopIds ?? [])];
  let byName = ticked.length > 0;
  let known = users ?? [];
  const canFresh = Boolean(onFresh);
  const nameOf = (id) => shops.find((s) => s.shopId === id)?.name ?? "";
  const who = () => (byName ? { groups: [], shopIds: ticked } : { groups, shopIds: [] });
  const use = button({ el }, "", "ink", () => onUse(who()));
  const head = el("div", { className: "cr-letter-top" }, el("div", {}, backLine({ el }, nameOfLetter(letter), `#messages/${letter.id}`), el("h1", { className: "cr-letter-title", textContent: "Who gets it?" }), el("p", { className: "cr-letter-lead", textContent: "Join two or more to narrow it down." })), el("div", { className: "cr-letter-acts" }, use));
  const cards = el("div", { className: "cr-who-cards", role: "group", ariaLabel: "Groups" });
  const below = el("section", { className: "cr-tile", ariaLive: "polite" });
  const list = view.groups.filter((g) => (g.id !== "fresh" || canFresh) && (reaches({ groups: [g.id] }, shops, known).length || groups.includes(g.id) || g.id === "every"));
  for (const group of list) {
    const b = el("button", { type: "button", className: "cr-who-card" });
    b.addEventListener("click", async () => {
      byName = false;
      const on = groups.includes(group.id);
      // Everyone and the test shops stand alone; the rest join.
      groups = on ? groups.filter((id) => id !== group.id) : ["every", "tests"].includes(group.id) ? [group.id] : [...groups.filter((id) => !["every", "tests"].includes(id)), group.id];
      if (!groups.length) groups = ["every"];
      if (group.id === "fresh" && !on) known = await onFresh();
      paint();
    });
    b.dataset.group = group.id;
    cards.append(b);
  }
  function paint() {
    const chosen = reaches(who(), shops, known);
    for (const b of cards.children) {
      const id = b.dataset.group;
      const on = !byName && groups.includes(id);
      const mine = reaches({ groups: [id] }, shops, known);
      b.setAttribute("aria-pressed", String(on));
      b.replaceChildren(el("span", { className: "cr-who-name" }, el("b", { textContent: view.groups.find((g) => g.id === id).words }), on ? el("span", { className: "cr-who-tick" }, icon("check", 16)) : null), el("span", { className: "cr-who-foot" }, el("span", { className: "cr-who-n", textContent: String(mine.length) }), faces({ el }, mine, 3)));
    }
    use.textContent = chosen.length ? `Use ${chosen.length === 1 ? "this shop" : `these ${chosen.length} shops`}` : "No shop fits";
    use.disabled = !chosen.length;
    const other = el("button", { type: "button", className: "cr-link-btn", textContent: byName ? "Use groups instead" : "Or tick shops by name" });
    other.addEventListener("click", () => { byName = !byName; if (byName && !ticked.length) ticked = chosen.map((s) => s.shopId); if (!byName && !groups.length) groups = ["every"]; paint(); });
    below.replaceChildren(el("div", { className: "cr-board-head" }, el("h2", { textContent: byName ? `${plural(ticked.length, "shop")} ticked` : chosen.length ? whoWords(who(), nameOf) : "No shop is in all of these" }), other),
      byName ? el("div", { className: "cr-who-shops" }, ...shops.map((shop) => {
        const box = el("input", { type: "checkbox", checked: ticked.includes(shop.shopId) });
        box.addEventListener("change", () => { ticked = box.checked ? [...ticked, shop.shopId] : ticked.filter((id) => id !== shop.shopId); paint(); below.querySelector(`[data-shop-id="${shop.shopId}"] input`)?.focus(); });
        return el("label", { className: "cr-who-shop", dataset: { shopId: shop.shopId } }, shopPicture({ name: shop.name, website: shop.website }), el("span", {}, box, shop.name));
      })) : chosen.length ? el("div", { className: "cr-who-shops" }, ...chosen.slice(0, 24).map((shop) => el("div", { className: "cr-who-shop" }, shopPicture({ name: shop.name, website: shop.website }), el("span", { textContent: shop.name }))), chosen.length > 24 ? el("p", { className: "cr-who-more", textContent: `and ${chosen.length - 24} more` }) : null)
        : nothing({ el }, "Take one of the groups off", "A shop has to be in every group you join."));
  }
  paint();
  return [head, cards, below];
}

const days = (letter, pressed) => {
  const start = Date.parse(String(letter.firstAt ?? letter.approvedAt).slice(0, 10));
  const counts = Array(7).fill(0);
  for (const at of pressed) { const n = Math.floor((Date.parse(at.slice(0, 10)) - start) / 86_400_000); if (n >= 0) counts[Math.min(6, n)] += 1; }
  return { counts, first: new Date(start), last: new Date(start + 6 * 86_400_000) };
};
const weekday = (date) => date.toLocaleDateString("en", { weekday: "long", timeZone: "UTC" });

/** How one did. `onHome` is whether its tile is still on shops' Home. */
export function renderResult({ el, letter, result, shops, placeWords, onAgain, onLike, onHold, onResume, onTakeDown }) {
  const shopOf = new Map(shops.map((s) => [s.shopId, s]));
  const got = result.rows.filter((r) => r.got).length;
  const pressed = result.rows.filter((r) => r.pressed);
  const uses = result.rows.filter((r) => r.uses).length;
  const skipped = result.rows.filter((r) => r.skipped).length;
  const lost = result.rows.filter((r) => r.failed).length;
  const fast = pressed.filter((r) => r.got && Date.parse(r.pressed) - Date.parse(r.got) < 3_600_000).length;
  const going = letter.state === "waiting";
  const held = letter.state === "held";
  const sentLine = !got && !skipped ? (going ? `Goes ${whenWords(letter.when)}${letter.when.day ? ", in each shop’s own time" : ""}, to ${plural(letter.list.length, "shop")}` : "") : `Sent ${new Date(letter.firstAt ?? letter.approvedAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${letter.when.day ? ", in each shop’s own time" : ""}`;
  const figure = (n, title, words, tint = null) => el("section", { className: "cr-tile cr-result-n", dataset: tint ? { tint } : {} }, el("span", { textContent: n.toLocaleString("en") }), el("b", { textContent: title }), el("p", { textContent: words }));
  const head = el("div", { className: "cr-letter-top" }, el("div", {}, backLine({ el }, "Emails and news", "#messages"), el("h1", { className: "cr-letter-title", textContent: nameOfLetter(letter) }), el("p", { className: "cr-letter-lead", textContent: `${sentLine}${held ? ". The rest is held." : ""}` })),
    el("div", { className: "cr-letter-acts" }, going ? button({ el }, got ? "Stop the rest" : "Hold it", "outline", onHold) : held ? button({ el }, `Send the other ${letter.left}`, "ink", onResume) : null, onTakeDown ? button({ el }, "Take it off their Home", "outline", onTakeDown) : null, button({ el }, "Write another like it", "outline", onLike)));
  const about = placeWords ?? null;
  const how = (row) => (row.failed ? ["bad", "The email didn’t arrive"] : row.skipped ? ["none", letter.byEmail ? "Has stopped news" : "On their Home"] : !row.got ? ["none", held ? "Held" : "Not sent yet"] : row.uses ? ["good", "Uses it now"] : row.before ? ["good", "Already used it"] : row.pressed ? ["warn", about ? "Pressed it, not using it yet" : "Pressed it"] : ["none", result.hasLinks ? "Hasn’t pressed it" : "Got it"]);
  const order = ["Uses it now", "Pressed it", "Pressed it, not using it yet", "Already used it", "Hasn’t pressed it"];
  const list = [...result.rows].map((row) => ({ row, how: how(row) })).sort((a, b) => (order.indexOf(a.how[1]) + 9) % 9 - (order.indexOf(b.how[1]) + 9) % 9);
  const chart = days(letter, pressed.map((r) => r.pressed));
  const top = Math.max(1, ...chart.counts);
  const again = result.again.find((a) => a.state !== "draft");
  // Nothing has gone yet: three noughts say nothing, so this shows the email itself and who is waiting for it.
  if (!got && !skipped && !lost && letter.list.length) {
    const first = letter.list.map((id) => shopOf.get(id)).find((s) => s?.picture) ?? shopOf.get(letter.list[0]);
    return [head, el("div", { className: "cr-result-pair" },
      el("div", { className: "cr-letter-canvas cr-letter-ready" }, smallMail({ el }, letter.blocks, first, blocksFor({ ...letter, blocks: letter.blocks.filter((b) => b.kind === "numbers") }, { ...first, picture: true })[0] ?? null)),
      board({ el }, { title: `${plural(letter.list.length, "shop")} will get it` }, rows({ el }, result.rows.map((row) => ({ shop: { name: row.name, website: shopOf.get(row.shopId)?.website ?? null }, title: row.name })), { label: "Shops that will get it", shown: 8 })))];
  }
  return [head,
    el("div", { className: "cr-result-three" },
      letter.byEmail ? figure(got, got === 1 ? "owner got it" : "owners got it", lost ? `${plural(lost, "email")} didn’t arrive` : skipped ? `${plural(skipped, "owner")} had stopped news` : going || held ? `${letter.left} to go` : "Every one of them arrived") : figure(letter.list.length, "shops have it on their Home", "Not sent by email"),
      result.hasLinks && letter.byEmail ? figure(pressed.length, "pressed the button", pressed.length ? (fast * 2 >= pressed.length ? "Most within an hour" : "From the email") : "Nobody yet", "sky") : null,
      about ? figure(uses, uses === 1 ? "uses it now" : "use it now", uses ? "None did before" : `Nobody new in ${about} yet`, "mint") : null),
    el("div", { className: "cr-result-pair" },
      board({ el }, { title: "Shop by shop" }, rows({ el }, list.map(({ row, how: [level, words] }) => { const shop = shopOf.get(row.shopId); return { shop: { name: row.name, website: shop?.website ?? null }, title: row.name, level, words }; }), { label: "Shop by shop", shown: 10 })),
      el("div", { className: "cr-result-side" },
        result.hasLinks && result.quiet.length && !going && !held ? el("section", { className: "cr-tile cr-again", dataset: { tint: "apricot" } }, el("h2", { textContent: `${countWords(result.quiet.length)} ${result.quiet.length === 1 ? "hasn’t" : "haven’t"} pressed it yet` }), el("p", { textContent: again ? "You sent it to them once more already." : `Send it once more, with a new subject, only to ${result.quiet.length === 1 ? "that one" : "them"}.` }), again ? el("a", { className: "rp-btn rp-btn-secondary cr-on-tint", href: `#messages/${again.id}`, textContent: "See how that did" }) : button({ el }, `Send again to ${result.quiet.length}`, "ink", onAgain)) : null,
        result.hasLinks && letter.byEmail ? el("section", { className: "cr-tile" }, el("h2", { textContent: "Pressed, day by day" }), el("div", { className: "cr-result-bars", role: "img", ariaLabel: chart.counts.map((n, i) => `day ${i + 1}: ${n}`).join(", ") }, ...chart.counts.map((n) => el("i", { style: `height:${Math.max(3, (n / top) * 100)}%`, dataset: n ? {} : { none: "" } }))), el("div", { className: "cr-result-ends" }, el("span", { textContent: weekday(chart.first) }), el("span", { textContent: weekday(chart.last) }))) : null)),
  ];
}

export { monthOrders, monthWords, stateWords, button as letterButton };
