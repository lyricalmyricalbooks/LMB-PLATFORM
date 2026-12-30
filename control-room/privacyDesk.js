// Privacy requests (Inbox › Privacy, 30 December 2026; docs/decisions/2026-12-30-privacy-requests.md). The terms promise
// everybody: "You can ask us for a copy of what we hold about you, or ask us to correct it or delete it … we answer within
// 30 days." A request that came by email was kept nowhere, so nothing counted the days.
//
//   GET  /api/control/privacy-requests          { items, waiting }
//   POST /api/control/privacy-requests/save     { id?, email, name?, what, other?, how, askedOn, note?, shopId? }
//   POST /api/control/privacy-requests/copy     { id, french? } -> { name, html }: all that is held about them, as one page to read and send
//   POST /api/control/privacy-requests/plan     { id } -> what deleting would take away, what stays, and what is in the way
//   POST /api/control/privacy-requests/erase    { id, confirmEmail }
//   POST /api/control/privacy-requests/close    { id, words, tell, french?, withCopy? }
//   POST /api/control/privacy-requests/open     { id }
//
// A row (`privacyRequests/<id>`, never readable from a browser): { id, email, name, what, other, how, askedOn, dueOn, note,
//   shopId, state: "open" | "done", copiedAt, erased: { at, by, account, line, setups } | null, answer: { at, by, words, told, copy? } | null, history }
// It is the proof that a request was answered. KEEP_DAYS after that, the name, the address and the words go; what was
// asked and when stays. A person who asked to be deleted is only ever kept here, by their address, until then.
//
// Clients passed in: `everything(email)` (peopleDesk.js), `deletion` { preview, deleteMe } (accounts/deleteAccount.js),
// `accountOf(email)`, `forget(email)` -> { line, setups } (forgetPerson below), `store`, `email`, `registry`, `activity`
import { randomBytes } from "node:crypto";
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";

const DAY = 86_400_000;
/** What the terms promise (terms/terms.js, and privacy law here). */
export const ANSWER_DAYS = 30;
/** Said on Today when this few days are left. */
export const SOON_DAYS = 7;
export const KEEP_DAYS = 730;
export const ASKS = Object.freeze(["copy", "correct", "delete", "stop", "shopper", "other"]);
export const WAYS = Object.freeze(["email", "account", "letter", "phone", "other"]);

const ADDRESS = /^[^\s@<>"',;/]+@[^\s@<>"',;/]+\.[^\s@<>"',;/]+$/;
const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
const text = (value, most) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, most) : "");
const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
export const dueAfter = (askedOn) => new Date(Date.parse(`${askedOn}T12:00:00Z`) + ANSWER_DAYS * DAY).toISOString().slice(0, 10);
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const COPY = Object.freeze({
  en: {
    roles: { owner: "Owner", staff: "Staff", author: "Author", bookkeeper: "Bookkeeper", helper: "Helper" }, lost: "This part couldn’t be read just now. Ask us for it.", closed: " (closed)",
    account: "Your account", since: (d) => `An account, since ${d}`, name: "Your name", email: "Your email address", blocked: (who, d, why) => `We don’t open a shop for ${who}, since ${d}. Why: ${why}`, all: (domain) => `anybody at ${domain}`, you: "this address",
    line: "The waiting list", lineSince: (d) => `On it since ${d}`, shops: "Shops you are part of", none: "None.", told: "What you told us when you signed up", unnamed: "A shop with no name yet",
    terms: "When you agreed to our terms", agreed: (d, v, from) => `${d}, the version of ${v}${from ? `, from the network address ${from}` : ""}`, signed: "Where you signed in", device: (b, f, l) => `${b}, first on ${f}, last on ${l}`,
    asked: "What you asked us, and what we wrote back", us: "we wrote", they: "you wrote", reports: "Shops you told us about", moves: "Accounts asked to be moved", move: (d, a, b) => `${d}: from ${a} to ${b}`,
    mail: "Emails we sent you", failed: " (it couldn’t be delivered)", notes: "Notes we keep about you",
    last: "Your card number is with our payment company. We see only its brand, its last four numbers and when it runs out. Your bills are on your account page. What your shop holds (its products, orders and customers) is yours: download it from your shop’s Settings.",
    title: (platform) => `What ${platform} holds about you`, made: (d) => `Made on ${d}.`,
    questions: {},
  },
  fr: {
    roles: { owner: "Propriétaire", staff: "Équipe", author: "Auteur", bookkeeper: "Comptable", helper: "Aide" }, lost: "Cette partie n’a pas pu être lue. Demandez-la-nous.", closed: " (fermée)",
    account: "Votre compte", since: (d) => `Un compte, depuis le ${d}`, name: "Votre nom", email: "Votre adresse courriel", blocked: (who, d, why) => `Nous n’ouvrons pas de boutique pour ${who}, depuis le ${d}. Pourquoi : ${why}`, all: (domain) => `les adresses de ${domain}`, you: "cette adresse",
    line: "La liste d’attente", lineSince: (d) => `Vous y êtes depuis le ${d}`, shops: "Vos boutiques", none: "Rien.", told: "Ce que vous nous avez dit à l’inscription", unnamed: "Une boutique sans nom",
    terms: "Quand vous avez accepté nos conditions", agreed: (d, v, from) => `${d}, la version du ${v}${from ? `, depuis l’adresse réseau ${from}` : ""}`, signed: "Vos connexions", device: (b, f, l) => `${b}, la première le ${f}, la dernière le ${l}`,
    asked: "Vos questions et nos réponses", us: "nous avons écrit", they: "vous avez écrit", reports: "Les boutiques que vous nous avez signalées", moves: "Les comptes à déplacer", move: (d, a, b) => `${d} : de ${a} à ${b}`,
    mail: "Les courriels que nous vous avons envoyés", failed: " (non livré)", notes: "Nos notes à votre sujet",
    last: "Votre numéro de carte est chez notre société de paiement. Nous ne voyons que sa marque, ses quatre derniers chiffres et sa date d’expiration. Vos factures sont sur la page de votre compte. Ce que contient votre boutique (produits, commandes, clients) vous appartient : téléchargez-le depuis ses réglages.",
    title: (platform) => `Ce que ${platform} conserve à votre sujet`, made: (d) => `Fait le ${d}.`,
    questions: { "Your name": "Votre nom", "Your business": "Votre entreprise", "What you do today": "Ce que vous faites aujourd’hui", Country: "Pays", "What you sell": "Ce que vous vendez", "Where you sold before": "Où vous vendiez avant" },
  },
});

/** Everything held about one person, part by part, in their language. `person` is peopleDesk.everything's answer. */
export function copyParts(person, { french = false } = {}) {
  const w = COPY[french ? "fr" : "en"];
  const day = (iso) => (iso ? String(iso).slice(0, 10) : "?");
  const answers = (said) => said.map(([question, answer]) => `${w.questions[question] ?? question}: ${answer}`);
  const part = (title, items, { always = false } = {}) => (items === null ? { title, items: [w.lost] } : items.length ? { title, items } : always ? { title, items: [w.none] } : null);
  return [
    part(w.account, [person.hasAccount ? w.since(day(person.joinedAt)) : null, person.name ? `${w.name}: ${person.name}` : null, `${w.email}: ${person.email}`,
      person.block ? w.blocked(person.block.what === "domain" ? w.all(person.block.value) : w.you, day(person.block.at), person.block.why) : null].filter(Boolean)),
    part(w.line, person.waitingList === null ? null : person.waitingList ? [w.lineSince(day(person.waitingList.at)), ...answers(person.waitingList.said)] : []),
    part(w.shops, person.shops.map((shop) => `${shop.name}: ${w.roles[shop.role] ?? shop.role}${shop.open ? "" : w.closed}`), { always: true }),
    part(w.told, person.setups?.map((one) => [`${one.name || w.unnamed}, ${day(one.at)}`, ...answers(one.said)].join("\n")) ?? null),
    part(w.terms, person.agreements?.map((a) => w.agreed(day(a.at), a.version, a.from)) ?? null, { always: true }),
    part(w.signed, person.devices?.map((d) => w.device(d.browser, day(d.firstSeenAt), day(d.lastSeenAt))) ?? null, { always: true }),
    part(w.asked, person.talks?.flatMap((talk) => talk.messages.map((m) => `${talk.subject}, ${day(m.at)}, ${m.from === "support" ? w.us : w.they}:\n${m.body}`)) ?? null, { always: true }),
    part(w.reports, person.reports?.map((r) => `${day(r.at)}: ${r.shop}\n${r.words}`) ?? null),
    part(w.moves, person.recoveries?.map((r) => w.move(day(r.at), r.from, r.to)) ?? null),
    part(w.mail, person.mail?.map((m) => `${day(m.at)}: ${m.subject || m.words}${m.sent ? "" : w.failed}`) ?? null, { always: true }),
    part(w.notes, person.notes?.map((note) => `${day(note.at)}: ${note.words}`) ?? null, { always: true }),
  ].filter(Boolean);
}

/** The same, as one plain page anybody can open. */
export function copyPage({ person, name, madeOn, platform, french = false }) {
  const w = COPY[french ? "fr" : "en"];
  return `<!doctype html><html lang="${french ? "fr" : "en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(w.title(platform))}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem}h2{margin-top:2rem}li{margin:.4rem 0;overflow-wrap:anywhere;white-space:pre-wrap}</style>
<h1>${escape(w.title(platform))}</h1><p>${escape(name || person.name || person.email)}, ${escape(person.email)}. ${escape(w.made(madeOn))}</p>
${copyParts(person, { french }).map((part) => `<h2>${escape(part.title)}</h2><ul>${part.items.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>`).join("\n")}
<p>${escape(w.last)}</p></html>`;
}

/** The same, as lines at the end of the email that answers them. */
export const copyLines = (person, { platform, french = false }) => {
  const w = COPY[french ? "fr" : "en"];
  return [`${w.title(platform)}:`, ...copyParts(person, { french }).flatMap((part) => [part.title, ...part.items.map((item) => `• ${item}`)]), w.last];
};

/** What an account's own delete leaves: the waiting list, a shop half made at sign-up, and the notes about them. Safe to run twice. */
export function forgetPerson({ waitlist, presses, stagedFiles = null, notes }) {
  return async (address) => {
    const line = (await waitlist.removeByEmail(address)) > 0;
    let setups = 0;
    for (const press of await presses.list()) {
      if (String(press.ownerEmail ?? "").toLowerCase() !== address) continue;
      if (["setup", "expired"].includes(press.status)) {
        for (const path of [press.stagedImportPath, press.pendingImportPath].filter(Boolean)) await stagedFiles?.remove(path);
        await presses.remove(press.pressId);
        setups += 1;
      } else if (press.status === "open") await presses.update(press.pressId, (now) => (now ? { row: { ...now, ownerEmail: "" }, result: true } : {}));
    }
    await notes(address);
    return { line, setups };
  };
}

export function createPrivacyDesk({ admins, registry, store, everything, deletion, accountOf, forget: forgetRest = null, email, activity = null, platform = "Colophon", now = () => new Date(), newId = () => randomBytes(9).toString("hex") }) {
  const at = () => now().toISOString();
  const today = () => at().slice(0, 10);
  const mine = (claims) => adminOf(claims, admins, now().getTime());
  const need = async (id) => (typeof id === "string" && id ? await store.get(id) : null) ?? (() => { throw new ControlError(404, "That request isn't there any more."); })();
  const step = (row, by, what) => [...(row.history ?? []), { at: at(), by, what }].slice(-40);
  const record = (by, what, row) => activity?.record(activityEntry({ at: at(), by, what, ...(row.shopId ? { shopId: row.shopId } : {}), detail: { id: row.id, about: row.what } }));
  const daysLeft = (row) => Math.round((Date.parse(`${row.dueOn}T12:00:00Z`) - Date.parse(`${today()}T12:00:00Z`)) / DAY);
  const stillOpen = (row) => { if (row.state === "done") throw new ControlError(409, "That request is answered. Open it again first."); return row; };
  const asThem = (account, address) => ({ uid: account.accountId, email: address, email_verified: true });

  async function plan(row) {
    const account = await accountOf(row.email);
    const found = account ? await deletion.preview(asThem(account, row.email)) : null;
    const person = await everything(row.email);
    // The shops' own list counts too: it can name an owner whose account doesn't have the shop (moved in by hand).
    const owned = person.shops.filter((shop) => shop.role === "owner" && shop.open);
    const blockers = [...(found?.blockers ?? []), ...owned.filter((shop) => ![...(found?.blockers ?? []), ...(found?.leaving ?? [])].some((b) => b.shopId === shop.shopId)).map((shop) => ({ shopId: shop.shopId, pressName: shop.name }))];
    return { account, hasAccount: Boolean(account), onList: Boolean(person.waitingList), setups: person.setups?.filter((one) => one.half).length ?? 0, notes: person.notes?.length ?? 0, leaving: found?.leaving ?? [], blockers };
  }

  return {
    async read(claims) {
      mine(claims);
      const names = new Map((await registry.listShops()).map((row) => [row.shopId, row.pressName ?? row.shopId]));
      const items = (await store.list()).map((row) => ({ ...row, shopName: row.shopId ? names.get(row.shopId) ?? row.shopId : null, left: row.state === "open" ? daysLeft(row) : null }))
        .sort((a, b) => (a.state === b.state ? (a.state === "open" ? a.dueOn.localeCompare(b.dueOn) : String(b.answer?.at ?? "").localeCompare(String(a.answer?.at ?? ""))) : a.state === "open" ? -1 : 1));
      return { items, shops: [...names].map(([shopId, name]) => ({ shopId, name })).sort((a, b) => a.name.localeCompare(b.name)), today: today(), waiting: items.filter((row) => row.state === "open").length };
    },

    async save(claims, input = {}) {
      const by = mine(claims);
      const address = line(input.email, 200).toLowerCase();
      if (!ADDRESS.test(address)) throw new ControlError(400, "Type the email address they asked from.");
      if (!ASKS.includes(input.what)) throw new ControlError(400, "Pick what they ask for.");
      const other = input.what === "other" ? line(input.other, 160) : "";
      if (input.what === "other" && !other) throw new ControlError(400, "Say in a few words what they ask for.");
      if (!WAYS.includes(input.how)) throw new ControlError(400, "Pick how they asked.");
      if (!isDay(input.askedOn) || input.askedOn > today()) throw new ControlError(400, "Pick the day they asked. The 30 days count from it.");
      const shopId = input.what === "shopper" && input.shopId ? (await registry.getShop(String(input.shopId)))?.shopId ?? null : null;
      if (input.what === "shopper" && !shopId) throw new ControlError(400, "Pick the shop they bought from. It answers for its own customers.");
      const fields = { email: address, name: line(input.name, 100), what: input.what, other, how: input.how, askedOn: input.askedOn, dueOn: dueAfter(input.askedOn), note: text(input.note, 2000), shopId };
      if (input.id) {
        stillOpen(await need(input.id));
        await store.update(input.id, (was) => (was ? { ...was, ...fields, history: step(was, by, "changed") } : null));
        return { id: input.id };
      }
      const same = (await store.list()).find((row) => row.state === "open" && row.email === address && row.what === input.what && row.askedOn === input.askedOn);
      if (same) return { id: same.id };
      const id = newId();
      const row = { id, ...fields, state: "open", copiedAt: null, erased: null, answer: null, savedAt: at(), history: [{ at: at(), by, what: "came" }] };
      await store.create(id, row);
      await record(by, "privacy-asked", row);
      return { id };
    },

    async copy(claims, { id, french = false } = {}) {
      const by = mine(claims);
      const row = stillOpen(await need(id));
      const html = copyPage({ person: await everything(row.email), name: row.name, madeOn: today(), platform, french: french === true });
      await store.update(id, (was) => (was ? { ...was, copiedAt: at(), history: step(was, by, "copied") } : null));
      await record(by, "privacy-copied", row);
      return { name: `what-we-hold-${today()}.html`, html };
    },

    async plan(claims, { id } = {}) {
      mine(claims);
      const { account: _account, ...rest } = await plan(stillOpen(await need(id)));
      return rest;
    },

    /** Their account, their place in the line and the notes about them. Everything the law has us keep stays (accounts/deleteAccount.js). */
    async erase(claims, { id, confirmEmail } = {}) {
      const by = mine(claims);
      const row = stillOpen(await need(id));
      if (row.what !== "delete") throw new ControlError(409, "They didn't ask to be deleted.");
      if (line(confirmEmail, 200).toLowerCase() !== row.email) throw new ControlError(400, "Type their email address exactly, to confirm.");
      if (admins.includes?.(row.email) || row.email === by) throw new ControlError(409, "That address runs the control room.");
      const found = await plan(row);
      if (found.blockers.length) throw new ControlError(409, `They're the only owner of ${found.blockers.map((b) => b.pressName).join(", ")}. They make someone else an owner, or the shop closes, first.`);
      if (found.account) {
        try { await deletion.deleteMe(asThem(found.account, row.email), { confirmEmail: row.email }); } catch (failure) { throw new ControlError(failure.status ?? 502, `Their account wasn't deleted: ${failure.message}`); }
      }
      const rest = (await forgetRest?.(row.email)) ?? {};
      // Pressed again after it stopped halfway: what the first press did is still said.
      await store.update(id, (was) => (was ? { ...was, erased: { at: at(), by, account: Boolean(found.account) || Boolean(was.erased?.account), line: Boolean(rest.line) || Boolean(was.erased?.line), setups: (rest.setups ?? 0) + (was.erased?.setups ?? 0) }, history: step(was, by, "erased") } : null));
      await record(by, "privacy-erased", row);
      return { id, account: Boolean(found.account), line: Boolean(rest.line), setups: rest.setups ?? 0 };
    },

    /** `withCopy` puts everything held about them at the end of the email, read again as it goes. */
    async close(claims, { id, words = "", tell = true, french = false, withCopy = false } = {}) {
      const by = mine(claims);
      const row = await need(id);
      if (row.state === "done") return { id, state: "done", told: Boolean(row.answer?.told) };
      if (row.what === "delete" && !row.erased) {
        const found = await plan(row);
        if (!text(words, 5000) && (found.hasAccount || found.onList || found.setups)) throw new ControlError(409, "Delete them first, or say why you can't.");
      }
      const said = text(words, 5000);
      if (tell && said.length < 20) throw new ControlError(400, "Write them an answer.");
      // The answer first: a request isn't answered until its email is on its way.
      if (tell) {
        const copy = withCopy === true ? copyLines(await everything(row.email), { platform, french: french === true }) : [];
        try { await email.sendPlatform({ kind: "privacy-answer", to: row.email, language: french ? "fr" : "en", data: { words: said, copy }, idempotencyKey: `privacy-answer-${id}-${(row.history ?? []).filter((h) => h.what === "opened").length}` }); } catch (failure) { throw new ControlError(502, `The answer didn't go, so the request stays open: ${failure.message}`); }
      }
      await store.update(id, (was) => (was ? { ...was, state: "done", answer: { at: at(), by, words: said, told: Boolean(tell), ...(tell && withCopy === true ? { copy: true } : {}) }, history: step(was, by, "answered") } : null));
      await record(by, "privacy-answered", row);
      return { id, state: "done", told: Boolean(tell) };
    },

    async open(claims, { id } = {}) {
      const by = mine(claims);
      const row = await need(id);
      if (!row.email) throw new ControlError(409, "Who asked was forgotten, two years after it was answered.");
      if (row.state === "done") { await store.update(id, (was) => ({ ...was, state: "open", answer: null, history: step(was, by, "opened") })); await record(by, "privacy-opened", row); }
      return { id, state: "open" };
    },

    /** For Coming up: every open one, on its last day. */
    async due() { return (await store.list()).filter((row) => row.state === "open").map((row) => ({ id: row.id, on: row.dueOn, what: row.what })); },
    /** For Today: the ones with a week left or less. */
    async waiting() { return (await store.list()).filter((row) => row.state === "open" && daysLeft(row) <= SOON_DAYS).map((row) => ({ id: row.id, what: row.what, on: row.dueOn, left: daysLeft(row) })); },
    /** The daily look: who asked is forgotten KEEP_DAYS after the answer. */
    async forget() {
      const before = new Date(now().getTime() - KEEP_DAYS * DAY).toISOString();
      for (const row of await store.list()) if (row.state === "done" && row.email && row.answer?.at < before) await store.update(row.id, (was) => ({ ...was, email: "", name: "", note: "", other: "", answer: { ...was.answer, words: "" } }));
    },
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const privacyRoutes = (desk) => ({
  "GET /api/control/privacy-requests": (claims) => desk.read(claims),
  ...Object.fromEntries(["save", "copy", "plan", "erase", "close", "open"].map((name) => [`POST /api/control/privacy-requests/${name}`, (claims, request) => desk[name](claims, body(request))])),
});
