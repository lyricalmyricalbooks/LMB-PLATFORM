// Shops › People (control-room/peopleDesk.js): everybody Colophon knows, one page for each with all that is about them,
// and who can't start a shop. Pure DOM through the `el` the page passes in; nothing is sent or changed until a button
// here says so.
import { blank, board, nothing, pair, picks, rows } from "./rows.js";
import { cardHead, chips, face } from "./tiles.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const lower = (words) => words[0].toLowerCase() + words.slice(1);
const listed = (names) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`);
const ROLES = { owner: "Owner", staff: "Staff", author: "Author", bookkeeper: "Bookkeeper", helper: "Helper" };
const RECOVERY = { waiting: "Waiting for you", approved: "Approved, waiting its three days", moving: "Being moved", applied: "Moved", done: "Moved", denied: "Turned down", cancelled: "Stopped by the owner", withdrawn: "Taken back" };
export const hrefOf = (email) => `#person/${encodeURIComponent(email)}`;

/** What somebody is to Colophon, in a line. */
export function personIs({ is = [], shops = [] }) {
  const own = shops.filter((shop) => shop.role === "owner" && shop.open).map((shop) => shop.name);
  const gone = shops.filter((shop) => shop.role === "owner" && !shop.open).map((shop) => shop.name);
  const help = shops.filter((shop) => shop.role !== "owner" && shop.open).map((shop) => shop.name);
  const parts = [
    own.length ? `owns ${listed(own)}` : null, help.length ? `helps at ${listed(help)}` : null, gone.length ? `had ${listed(gone)}` : null,
    is.includes("joining") ? "signing up" : is.includes("setting-up") ? "setting up a shop" : null, is.includes("waiting") ? "on the waiting list" : null,
  ].filter(Boolean);
  const words = parts.join(", ") || "not part of a shop";
  return words[0].toUpperCase() + words.slice(1);
}

const SHOWS = [["all", "Everyone", () => true], ["owner", "Owners", (p) => p.is.includes("owner")], ["team", "Helpers", (p) => p.is.includes("team")], ["starting", "Starting", (p) => p.is.includes("joining") || p.is.includes("setting-up")], ["waiting", "Waiting list", (p) => p.is.includes("waiting")], ["left", "Left", (p) => p.is.includes("left") && !p.is.includes("owner")]];
/** The people one choice and a few typed letters leave. */
export function peopleRows(people, { typed = "", show = "all" }) {
  const fits = SHOWS.find(([id]) => id === show)?.[2] ?? (() => true);
  const words = typed.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return people.filter((p) => fits(p) && words.every((word) => `${p.email} ${p.name} ${p.shops.map((shop) => shop.name).join(" ")}`.toLowerCase().includes(word)));
}

export function createPeoplePage({ el, api, host, personHost, addButton, day, when, unread, waiting, say, askYes, openDrawer, closeDrawer, openShop, writeTo, openTicket, askedPrivacy = null }) {
  let view = null;
  let show = "all";
  let typed = "";
  let person = null;
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); b.addEventListener("click", () => onPress(b)); return b; };
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const trying = (said, work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(); } catch (failure) { said.textContent = failure.message; } finally { b.disabled = false; } };
  const field = (words, control, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control, hint ? el("span", { className: "rp-hint", textContent: hint }) : null);
  const call = (path, body) => api("POST", `/control/people/${path}`, body);

  // ── Everybody ──
  async function open() {
    if (!view) host.replaceChildren(waiting());
    try { view = await api("GET", "/control/people"); draw(); } catch (failure) { unread(host, "People couldn’t be read", failure, open); }
  }
  const go = (email) => { location.hash = hrefOf(email).slice(1); };

  function draw() {
    if (!view.people.length) return host.replaceChildren(blank({ el }, { art: "leaving", tint: "sky", title: "Nobody yet", words: "Everybody who signs up, helps in a shop or joins the waiting list shows here." }), shut());
    const list = el("div", {});
    const fill = () => {
      const some = peopleRows(view.people, { typed, show });
      const whole = typed.trim().toLowerCase();
      // A whole address nobody here has can still be looked up: Colophon may have written to it.
      const other = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(whole) && !some.some((p) => p.email === whole);
      list.replaceChildren(some.length ? rows({ el }, some.map((p) => ({
        picture: face({ el }, p.name || p.email), title: p.name || p.email, open: () => go(p.email), sub: p.name ? `${p.email}, ${lower(personIs(p))}` : personIs(p),
        ...(p.blocked ? { level: "bad", words: "Can’t start a shop" } : { end: p.lastAt ? `Last change ${day(p.lastAt)}` : null }),
      })), { label: "People", shown: 25 }) : el("p", { className: "cr-board-lead", textContent: typed ? "Nobody by that name or address." : "Nobody here." }),
      other ? el("div", { className: "cr-actions" }, press(`Look up ${whole}`, "secondary", () => go(whole))) : "");
    };
    const box = el("input", { className: "rp-input", type: "search", value: typed, placeholder: "Name, address or shop", ariaLabel: "Find somebody", autocomplete: "off" });
    box.addEventListener("input", () => { typed = box.value; fill(); });
    box.addEventListener("keydown", (event) => { if (event.key === "Enter") { const some = peopleRows(view.people, { typed, show }); if (some.length === 1) go(some[0].email); } });
    fill();
    host.replaceChildren(board({ el }, { title: plural(view.people.length, "person", "people") },
      el("div", { className: "cr-people-find" }, box, picks({ el }, SHOWS.map(([id, words, fits]) => ({ id, words, n: view.people.filter(fits).length })).filter((one) => one.id === "all" || one.n), show, (id) => { show = id; fill(); }, "Who")), list), shut());
  }

  /** Who can't start a shop. */
  function shut() {
    const said = trouble();
    return board({ el }, { title: "Can’t start a shop", lead: "For people who misuse Colophon. A shop they already have keeps running: pause or close it on its own page.", aside: press("Block somebody", "secondary", () => blockForm("")) }, said,
      view.blocked.length ? rows({ el }, view.blocked.map((item) => ({
        mark: item.what === "domain" ? "globe" : "people", tint: "paper", title: item.what === "domain" ? `Everyone at ${item.value}` : item.value, sub: `${item.why}. Since ${day(item.at)}`,
        ...(item.what === "address" ? { open: () => go(item.value) } : {}), end: item.what === "domain" && item.shutsOut ? plural(item.shutsOut, "person", "people") : undefined,
        action: press("Let back in", "ghost", async (b) => { if (await askYes(`Let ${item.what === "domain" ? `everyone at ${item.value}` : item.value} start a shop again?`, { yes: "Let back in" })) await trying(said, async () => { await call("unblock", { id: item.id }); await open(); })(b); }),
      })), { label: "Can’t start a shop", shown: 10 }) : nothing({ el }, "Nobody is blocked"));
  }

  /** `value` is the person whose page is open, or "" from the list: the screen they are looking at is the one read again. */
  function blockForm(value) {
    const said = trouble();
    const who = el("input", { className: "rp-input", value, autocomplete: "off", placeholder: "name@example.com, or example.com" });
    const why = el("input", { className: "rp-input", maxLength: 300, placeholder: "Sold copied books twice" });
    const form = el("form", { className: "cr-write" }, el("p", { className: "cr-write-lead", textContent: "They’re told Colophon can’t open a shop for their address, and how to write to you. They keep any shop they have." }),
      field("Who", who, "A whole domain shuts out everybody with an address there."), field("Why", why, "Only people in the control room see this."), said, el("div", { className: "cr-actions" }, el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Block" })));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const b = form.querySelector("[type=submit]");
      await trying(said, async () => { await call("block", { value: who.value, why: why.value }); closeDrawer(); say(`${who.value.trim()} can’t start a shop.`); await (value ? openPerson(value) : open()); })(b);
    });
    openDrawer("Block somebody", null, [form]);
    (value ? why : who).focus();
  }

  // ── One person ──
  async function openPerson(email) {
    if (person?.email !== email) { person = null; personHost.replaceChildren(waiting()); }
    try { ({ person } = await call("one", { email })); drawPerson(); } catch (failure) { unread(personHost, "This person couldn’t be read", failure, () => openPerson(email)); }
  }

  function drawPerson() {
    const p = person;
    const said = trouble();
    const again = () => openPerson(p.email);
    const mine = p.shops.find((shop) => shop.role === "owner" && shop.open);
    const lost = "Couldn’t be read just now.";
    /** A part of the page: nothing when it's empty, a line when it couldn't be read. */
    const section = (title, list, fill, more = {}) => (list === null ? board({ el }, { title, ...more }, el("p", { className: "cr-board-lead", textContent: lost })) : list.length ? board({ el }, { title, ...more }, ...[fill(list)].flat()) : null);
    const block = p.block;

    const head = board({ el }, {}, cardHead({ el }, { name: p.name || p.email, picture: face({ el }, p.name || p.email), sub: [p.name ? p.email : null, p.joinedAt ? `joined ${day(p.joinedAt)}` : p.since ? `first seen ${day(p.since)}` : null].filter(Boolean).join(", ") }),
      chips({ el }, [personIs(p), p.hasAccount === false ? "No account yet" : null, p.invited ? "Invited" : null, block ? { words: block.what === "domain" ? `Everyone at ${block.value} is blocked` : "Can’t start a shop", tint: "alert" } : null]),
      said,
      el("div", { className: "cr-actions" },
        mine ? press("Write to them", "primary", () => writeTo({ shopId: mine.shopId, name: mine.name })) : null,
        p.hasAccount && p.blockable ? press("Sign them out everywhere", "secondary", async (b) => {
          if (await askYes(`Sign ${p.name || p.email} out of Colophon on every device? Use it when a phone is lost or somebody else got in. They sign in again with their email. A page that’s open now closes within the hour, and their shop’s admin has its own sign-in.`, { yes: "Sign them out" })) await trying(said, async () => { await call("sign-out", { email: p.email }); say("They’re signed out."); })(b);
        }) : null,
        !p.blockable ? null : block ? (block.what === "address" ? press("Let back in", "secondary", async (b) => trying(said, async () => { await call("unblock", { id: block.id }); await again(); })(b)) : null) : press("Block", "ghost", () => blockForm(p.email)),
        p.blockable && askedPrivacy ? press("Add a privacy request", "ghost", () => askedPrivacy({ email: p.email, name: p.name })) : null));

    const notes = el("textarea", { className: "rp-textarea", rows: 2, maxLength: 1000, ariaLabel: "A private note", placeholder: "Met at the fair, wants to call in March" });
    const noteSaid = trouble();
    const noteTile = board({ el }, { title: "Private notes", lead: "Only people in the control room see these." },
      p.notes === null ? el("p", { className: "cr-board-lead", textContent: lost }) : p.notes.length ? rows({ el }, p.notes.map((note) => ({
        mark: "pencil", tint: "lilac", title: note.words, sub: day(note.at),
        action: press("Take off", "ghost", trying(noteSaid, async () => { ({ person } = await call("note", { email: p.email, off: note.id })); drawPerson(); }), { ariaLabel: `Take off the note from ${day(note.at)}` }),
      })), { label: "Private notes", shown: 5 }) : null,
      el("div", { className: "cr-people-note" }, notes), noteSaid, el("div", { className: "cr-actions" }, press("Keep note", "secondary", (b) => trying(noteSaid, async () => { ({ person } = await call("note", { email: p.email, words: notes.value })); drawPerson(); })(b))));

    const shops = section("Their shops", p.shops, (list) => rows({ el }, list.map((shop) => ({
      shop: { name: shop.name, website: shop.website, off: !shop.open }, title: shop.name, open: () => openShop(shop.shopId), sub: `${ROLES[shop.role] ?? shop.role}${shop.test ? ", a test shop" : ""}`, level: shop.open ? "good" : "none", words: shop.open ? "Open" : "Closed",
    })), { label: "Their shops", shown: 8 }));

    const emailSaid = trouble();
    const line = (p.waiting ?? []).map((one) => ({ mark: "mail", tint: "apricot", title: one.subject || one.name, sub: when(one.since), level: "warn", words: one.state === "held" ? "Waits for your yes" : "Hasn’t gone yet", action: el("a", { className: "rp-btn rp-btn-ghost", href: "#email-setup", textContent: "See it" }) }));
    const emails = section("Emails from Colophon", p.emails === null ? null : [...line, ...p.emails.map((one) => ({
      mark: "mail", tint: one.sent ? "sky" : "alert", title: one.subject || one.words, sub: `${one.words}, ${when(one.at)}`, level: one.sent ? "good" : "bad", words: one.sent ? "Sent" : "Didn’t go",
      ...(one.error || one.again ? { more: [one.error ? el("p", { textContent: `Google said: ${one.error}` }) : null, one.again ? el("div", { className: "cr-actions" }, press("Send it again", "secondary", async (b) => {
        if (await askYes(`Send “${one.subject}” to ${p.email} again? It says what it said on ${day(one.at)}.`, { yes: "Send it again" })) await trying(emailSaid, async () => { await call("send-again", { id: one.id }); say(`Sent to ${p.email}.`); await again(); })(b);
      })) : null].filter(Boolean) } : {}),
    }))], (list) => [emailSaid, rows({ el }, list, { label: "Emails from Colophon", shown: 6 }), p.moreEmails ? el("p", { className: "cr-foot-note", textContent: "Older ones are on each shop’s page." }) : ""], { lead: "Not the ones their shop sends." });

    const questions = section("What they asked", p.tickets, (list) => rows({ el }, list.map((t) => ({ mark: "chat", tint: "lilac", title: t.subject || "A question", open: () => openTicket(t.id), sub: day(t.at), level: t.status === "open" ? "warn" : "good", words: t.status === "open" ? "Waits for you" : t.status === "closed" ? "Done" : "Answered" })), { label: "What they asked", shown: 5 }));
    const devices = section("Where they sign in", p.hasAccount === false ? [] : p.devices, (list) => rows({ el }, list.map((d) => ({ mark: "phone", tint: "paper", title: d.browser, sub: `First used ${day(d.firstSeenAt)}`, words: `Last ${day(d.lastSeenAt)}` })), { label: "Where they sign in", shown: 4 }));
    const invites = section("Invited to a team", p.invites, (list) => rows({ el }, list.map((one) => ({ mark: "people", tint: "sky", title: one.name, open: () => openShop(one.shopId), sub: `${ROLES[one.role] ?? one.role}${one.by ? `, asked by ${one.by}` : ""}`, words: `Until ${day(one.until)}` })), { label: "Invited to a team" }));
    const moves = section("Lost access", p.recoveries, (list) => rows({ el }, list.map((r) => ({ mark: "key", tint: "apricot", title: r.to ? `Wants the account of ${r.other} moved here` : `${r.other} wants this account`, open: () => { location.hash = "recovery"; }, sub: day(r.at), level: r.status === "waiting" ? "warn" : "none", words: RECOVERY[r.status] ?? r.status })), { label: "Lost access" }));

    personHost.replaceChildren(head, moves ?? "", shops ? pair({ el }, "even", shops, noteTile) : noteTile, emails ?? "", questions && devices ? pair({ el }, "even", questions, devices) : questions ?? devices ?? "", invites ?? "");
  }

  addButton?.addEventListener("click", () => blockForm(""));
  return { open, openPerson };
}
