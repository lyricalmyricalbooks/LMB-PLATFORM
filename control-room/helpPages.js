// Help pages you write yourself (Inbox › Help pages, 28 December 2026). A shop's Help says what its owner looked for and
// didn't find, and which answers they said didn't help. You write the answer once, and it is in every shop's Help.
//
//   GET  /api/control/help-pages          { looks, unhelpful, pages, places, on }
//   POST /api/control/help-pages/save     { id?, about?, looks?, question, answer, questionFr?, answerFr?, place? } -> { id, toTell }
//   POST /api/control/help-pages/state    { id, on }     out of Help and back; nothing is lost
//   POST /api/control/help-pages/skip     { id }         a search that needs no page
//   POST /api/control/help-pages/tell     { id, words, wordsFr? } -> { told, failed }   the shops that looked, each once
//   POST /api/control/help-pages/remove   { id }
//
// Shops reach it through the app store door they already have (services/apps/shopDoor.js), so there is no new address:
//   help.pages {}                -> { on, pages: [{ id, about, question, answer: [], steps?, also, open? }] }
//   help.looked { text }         -> { kept }     what was typed, once nothing was found
//   help.voted { id, helped }    -> { kept }     one vote a shop for each answer
//
// Rows (none is readable from a browser):
//   helpPages/<id>  { id, about, question, answer, questionFr, answerFr, place, also: [], asked: [{ shopId, at, toldAt }], on, at, by, changedAt }
//   helpLooks/<id>  { id, words, shops: { [shopId]: at }, lastAt, doneAt, pageId }     gone 90 days after the last look
//   helpVotes/<id>  { id, shops: { [shopId]: { helped, at } } }
//
// `about` is one of our own answers (help/articles.js): what you write is added under it, and the answer itself stays.
// Nothing that looks like a person (an email, a phone or order number) is ever kept from a search.
import { createHash, randomBytes } from "node:crypto";
import { ARTICLES } from "../help/articles.js";
import { activityEntry } from "./activity.js";
import { ControlError, adminOf } from "./controlRoom.js";
import { partsOf } from "./helpText.js";
import { SHOP_PLACES } from "./newsArt.js";

const DAY = 86_400_000;
const MONTH = 30 * DAY;
const KEEP = 90 * DAY;
const MOST_PAGES = 200;
const MOST_SHOPS = 500;
const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
const text = (value, most) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, most) : "");
const ID = /^[a-z0-9-]{2,64}$/;

/** Where a page can take its reader: the pages emails open, and the settings owners ask about most. */
export const HELP_PLACES = Object.freeze([...SHOP_PLACES.filter((p) => p.id !== "help"),
  ...[["settings/general", "Settings, Your shop"], ["settings/shipping", "Settings, Shipping"], ["settings/payments", "Settings, Payments"], ["settings/taxes", "Settings, Sales tax"], ["settings/notifications", "Settings, Emails"], ["settings/team", "Settings, Team"]]
    .map(([id, words]) => Object.freeze({ id, words }))]);

const SMALL = new Set("a an the i me my mine we our you your it its is are was be been am do does did can could should would will shall may might must how what when where which who why of in on at by for from with to into and or but if so not no yes there here this that these those get got have has had want need make let please help some any all just".split(" "));
const stem = (word) => {
  let w = word;
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  if (w.length > 3 && /([^l])\1$/.test(w)) return w.slice(0, -1);
  return w.length > 4 && w.endsWith("e") ? w.slice(0, -1) : w;
};
/** What a search is about, whatever order or ending its words have: "How do I gift wrap?" and "gift wrapping" are one. */
export function lookKey(value) {
  const words = String(value ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "").split(/[^a-z0-9]+/).filter(Boolean);
  const kept = words.filter((w) => w.length > 1 && !SMALL.has(w));
  return [...new Set(kept.map(stem))].sort().join(" ").slice(0, 120);
}
const aPerson = (value) => /@|\d[\d\s().-]{4,}\d/.test(value);
const lookId = (key) => createHash("sha256").update(key).digest("hex").slice(0, 24);

/** A place in the admin, a web address, or nowhere. */
function placeOf(value) {
  const to = line(value, 300);
  if (!to) return "";
  if (HELP_PLACES.some((p) => p.id === to)) return to;
  try { if (new URL(to).protocol === "https:") return new URL(to).href; } catch { /* said below */ }
  throw new ControlError(400, "Pick a page of their admin, or a web address that starts with https://.");
}
/** A page as a shop's Help reads it. */
function forShop(page, french) {
  const fr = french && page.answerFr;
  const place = HELP_PLACES.find((p) => p.id === page.place);
  return {
    id: `page-${page.id}`, about: page.about ?? null, question: (fr && page.questionFr) || page.question, ...partsOf(fr ? page.answerFr : page.answer), also: (page.also ?? []).join(" "),
    ...(place ? { open: { page: place.id, words: place.words.replace(/^Settings, /, "") } } : page.place ? { open: { url: page.place, words: "" } } : {}),
  };
}
const isFrench = (row) => (row?.mailLanguage ?? row?.language) === "fr";

export function createHelpPages({ admins, registry, pages, looks, votes, tickets = null, inbox, on = async () => true, activity = null, now = () => new Date(), newId = () => randomBytes(9).toString("hex") }) {
  const at = () => now().toISOString();
  const mine = (claims) => adminOf(claims, admins, now().getTime());
  const need = async (id) => (typeof id === "string" && ID.test(id) ? await pages.get(id) : null) ?? (() => { throw new ControlError(404, "That page isn't there any more."); })();
  const record = (by, what, detail) => activity?.record(activityEntry({ at: at(), by, what, detail }));

  // Every shop that opens Help asks for the pages, so they are read once a minute, not once a visit.
  let kept = null;
  const live = async () => {
    if (!kept || now().getTime() - kept.at > 60_000) kept = { at: now().getTime(), pages: (await pages.list()).filter((p) => p.on) };
    return kept.pages;
  };
  const forget = () => { kept = null; };
  /** Changes a row, or makes it the first time. Two shops at the same moment: the second one adds to the first's. */
  async function put(store, id, first, change) {
    if (await store.get(id)) return store.update(id, change);
    let made = false;
    try { made = await store.create(id, change(first)); } catch (failure) { if (!(await store.get(id))) throw failure; }
    return made === false ? store.update(id, change) : null;
  }
  const room = (shops, shopId) => shopId in shops || Object.keys(shops).length < MOST_SHOPS;

  const shopSide = {
    async "help.pages"(shopId, _args, row) {
      if (!(await on())) return { on: false, pages: [] };
      return { on: true, pages: (await live()).map((page) => forShop(page, isFrench(row))) };
    },
    async "help.looked"(shopId, args) {
      const words = line(args.text, 80);
      const key = lookKey(words);
      if (key.length < 3 || aPerson(words) || !(await on())) return { kept: false };
      const id = lookId(key);
      await put(looks, id, { id, words, shops: {}, lastAt: at(), doneAt: null, pageId: null }, (was) => (room(was.shops, shopId) ? { ...was, shops: { ...was.shops, [shopId]: at() }, lastAt: at() } : was));
      return { kept: true };
    },
    async "help.voted"(shopId, args) {
      const id = String(args.id ?? "");
      const known = ARTICLES.some((a) => a.id === id) || (await live()).some((p) => `page-${p.id}` === id);
      if (!known || typeof args.helped !== "boolean" || !(await on())) return { kept: false };
      await put(votes, id, { id, shops: {} }, (was) => (room(was.shops, shopId) ? { ...was, shops: { ...was.shops, [shopId]: { helped: args.helped, at: at() } } } : was));
      return { kept: true };
    },
  };

  return {
    shopSide,
    /** Your pages in the shape of our own answers, for what else reads Help (control-room/draftAnswers.js). */
    async articles(french = false) {
      return (await on()) ? (await live()).map((page) => ({ topic: "", ...forShop(page, french) })) : [];
    },

    async read(claims) {
      mine(claims);
      const since = now().getTime();
      const [all, looked, voted, shops, open, answered, running] = await Promise.all([pages.list(), looks.list(), votes.list(), registry.listShops(),
        tickets ? tickets.list({ status: "open" }) : [], tickets ? tickets.list({ status: "answered" }) : [], on()]);
      const names = new Map(shops.map((row) => [row.shopId, row.pressName ?? row.shopId]));
      const byId = new Map(shops.map((row) => [row.shopId, row]));
      const old = looked.filter((l) => since - Date.parse(l.lastAt) > KEEP);
      await Promise.all(old.map((l) => looks.remove(l.id).catch(() => {})));
      const wrote = new Map();
      for (const ticket of [...open, ...answered]) {
        if (since - Date.parse(ticket.openedAt) > MONTH) continue;
        const key = lookKey(ticket.subject);
        wrote.set(key, new Set([...(wrote.get(key) ?? []), ticket.shopId ?? ticket.id]));
      }
      const reachable = (shopId) => byId.has(shopId) && byId.get(shopId).status !== "deleted" && byId.get(shopId).testShop !== true;
      const waiting = looked.map((l) => {
        // A page answered it: only the shops that looked again since then still count.
        const from = Math.max(since - MONTH, Date.parse(l.doneAt ?? "") || 0);
        const who = Object.entries(l.shops).filter(([, when]) => Date.parse(when) > from).map(([shopId]) => shopId);
        return { id: l.id, words: l.words, shops: who.length, reach: who.filter(reachable).length, names: who.map((id) => names.get(id) ?? "A shop that has left"), wrote: wrote.get(lookKey(l.words))?.size ?? 0, lastAt: l.lastAt };
      }).filter((l) => l.shops).sort((a, b) => b.shops + b.wrote - (a.shops + a.wrote) || b.lastAt.localeCompare(a.lastAt));
      const titled = new Map([...ARTICLES.map((a) => [a.id, a.question]), ...all.map((p) => [`page-${p.id}`, p.question])]);
      const added = new Map(all.filter((p) => p.about && p.on).map((p) => [p.about, p]));
      const tally = voted.map((v) => {
        const mineNow = added.get(v.id) ?? all.find((p) => `page-${p.id}` === v.id);
        const from = Math.max(since - KEEP, Date.parse(mineNow?.changedAt ?? "") || 0);
        const list = Object.values(v.shops).filter((one) => Date.parse(one.at) > from);
        return { id: v.id, title: titled.get(v.id) ?? null, no: list.filter((one) => !one.helped).length, of: list.length, pageId: mineNow?.id ?? null };
      });
      const reach = (page) => (page.asked ?? []).filter((a) => !a.toldAt && reachable(a.shopId));
      return {
        on: running, places: HELP_PLACES,
        looks: waiting.slice(0, 100),
        unhelpful: tally.filter((v) => v.title && v.no && v.no / v.of >= 0.25).sort((a, b) => b.no - a.no || b.no / b.of - a.no / a.of),
        pages: all.map((page) => {
          const votesNow = tally.find((v) => v.id === (page.about ?? `page-${page.id}`));
          return { ...page, aboutTitle: page.about ? titled.get(page.about) ?? null : null, asked: undefined, ...partsOf(page.answer), text: page.answer, helped: votesNow ? votesNow.of - votesNow.no : 0, votes: votesNow?.of ?? 0,
            toTell: reach(page).map((a) => ({ name: names.get(a.shopId), french: isFrench(byId.get(a.shopId)) })) };
        }).sort((a, b) => b.changedAt.localeCompare(a.changedAt)),
      };
    },

    async save(claims, { id = null, about = null, looks: answers = [], question, answer, questionFr = "", answerFr = "", place = "" } = {}) {
      const by = mine(claims);
      const ours = about ? ARTICLES.find((a) => a.id === about) : null;
      if (about && !ours) throw new ControlError(404, "That answer isn't in Help any more.");
      const title = ours ? ours.question : line(question, 140);
      if (title.length < 5) throw new ControlError(400, "Write what owners look for, as they would ask it.");
      const words = text(answer, 6000);
      if (words.length < 10) throw new ControlError(400, "Write the answer.");
      const french = text(answerFr, 6000);
      const row = { about: ours?.id ?? null, question: title, answer: words, questionFr: french ? line(questionFr, 140) : "", answerFr: french, place: placeOf(place) };
      const was = id ? await need(id) : null;
      const all = await pages.list();
      // The same question again is the same page, so a double press never makes two.
      const same = was ?? all.find((p) => (row.about ? p.about === row.about : !p.about && p.question.toLowerCase() === title.toLowerCase())) ?? null;
      if (!same && all.length >= MOST_PAGES) throw new ControlError(409, `${MOST_PAGES} pages is the most. Take out some you no longer need.`);
      const found = (await Promise.all((Array.isArray(answers) ? answers : []).filter((one) => typeof one === "string" && ID.test(one)).slice(0, 20).map((one) => looks.get(one)))).filter(Boolean);
      const more = (page) => {
        const asked = [...(page.asked ?? [])];
        for (const l of found) for (const [shopId, when] of Object.entries(l.shops)) if (!asked.some((a) => a.shopId === shopId)) asked.push({ shopId, at: when, toldAt: null });
        return { also: [...new Set([...(page.also ?? []), ...found.map((l) => l.words)])].slice(0, 30), asked: asked.slice(0, MOST_SHOPS) };
      };
      const made = same?.id ?? newId();
      if (same) await pages.update(made, (page) => ({ ...page, ...row, ...more(page), on: true, changedAt: at() }));
      else await pages.create(made, { id: made, ...row, ...more({}), on: true, at: at(), by, changedAt: at() });
      await Promise.all(found.map((l) => looks.update(l.id, (one) => ({ ...one, doneAt: at(), pageId: made }))));
      forget();
      await record(by, same ? "help-page-changed" : "help-page-written", { title });
      return { id: made };
    },

    async state(claims, { id, on: shown } = {}) {
      const by = mine(claims);
      const page = await need(id);
      if (typeof shown !== "boolean") throw new ControlError(400, "Say whether it's in Help.");
      if (page.on !== shown) {
        await pages.update(id, (was) => ({ ...was, on: shown }));
        forget();
        await record(by, shown ? "help-page-back" : "help-page-out", { title: page.question });
      }
      return { id, on: shown };
    },

    /** Not one for Help. It comes back only if a shop looks for it again. */
    async skip(claims, { id } = {}) {
      mine(claims);
      if (typeof id !== "string" || !ID.test(id) || !(await looks.get(id))) throw new ControlError(404, "That search isn't there any more.");
      await looks.update(id, (was) => ({ ...was, doneAt: at() }));
      return { id };
    },

    /** Writes to each shop that looked and hasn't heard. Each is marked as it goes, so sending again reaches only the rest. */
    async tell(claims, { id, words, wordsFr = "" } = {}) {
      const by = mine(claims);
      const page = await need(id);
      const [english, french] = [text(words, 3000), text(wordsFr, 3000)];
      if (english.length < 10) throw new ControlError(400, "Write a line for the shops that looked.");
      if (!page.on) throw new ControlError(409, "Put the page back in Help first.");
      let told = 0;
      const failed = [];
      for (const one of page.asked ?? []) {
        if (one.toldAt) continue;
        const shop = await registry.getShop(one.shopId);
        if (!shop || shop.status === "deleted" || shop.testShop === true) continue;
        const fr = Boolean(french) && isFrench(shop);
        try {
          await inbox.write(claims, { shopId: one.shopId, subject: fr ? `C’est dans l’aide : ${page.questionFr || page.question}` : `It’s in Help now: ${page.question}`, body: fr ? french : english,
            requestId: `help-${createHash("sha256").update(`${id} ${one.shopId}`).digest("hex").slice(0, 24)}` });
          await pages.update(id, (was) => ({ ...was, asked: was.asked.map((a) => (a.shopId === one.shopId ? { ...a, toldAt: at() } : a)) }));
          told += 1;
        } catch (failure) { failed.push({ name: shop.pressName ?? one.shopId, error: failure?.message ?? "It wasn’t sent." }); }
      }
      if (told) await record(by, "help-page-told", { title: page.question, shops: told });
      return { told, failed };
    },

    async remove(claims, { id } = {}) {
      const by = mine(claims);
      const page = await need(id);
      await pages.remove(id);
      forget();
      await record(by, "help-page-removed", { title: page.question });
      return { id };
    },
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const helpPageRoutes = (desk) => ({
  "GET /api/control/help-pages": (claims) => desk.read(claims),
  ...Object.fromEntries(["save", "state", "skip", "tell", "remove"].map((name) => [`POST /api/control/help-pages/${name}`, (claims, request) => desk[name](claims, body(request))])),
});
