// Reports about a shop (control room, 26 December 2026). The terms promise that anyone can report a shop, that every report
// is looked at, that the shop hears about it and that both sides are told what was decided (terms/terms.js "reports").
// The public form is /report/ (site/pages/report.js); the desk is Inbox › Reports (ui/reportsPage.js).
//
//   POST /api/report                 anyone: { kind, other?, shop, words, page?, name?, email, lang, website (a trap) } -> { sent: true }
//   GET  /api/control/reports        { items: [...], waiting }
//   POST /api/control/reports/note   { id, asked: true }      the owner was written to; the report waits for them
//   POST /api/control/reports/shop   { id, shopId }           which shop it is, when the address they typed didn't say
//   POST /api/control/reports/close  { id, decision, other?, words, tell }   `words` go to the one who reported, if `tell`
//   POST /api/control/reports/open   { id }                   opens a closed one again
//
// A row (`shopReports/<id>`, never readable from a browser):
//   { id, kind, other, shop (as typed), shopId | null, words, page, name, email, lang, at, state: "new"|"asked"|"closed",
//     decision, decided: { at, by, words, told }, history: [{ at, by, what }] }
// The name and address of whoever reported are taken off KEEP_DAYS after it is closed (the daily look, driftWatch.js).
//
// `store`: get, list, create, update (clients/platformStores.js firestoreShopReports, lettersFakes.js)
import { randomBytes } from "node:crypto";
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { OTHER, REPORT_KINDS } from "../waitlist/reportKinds.js";
import { mainAddress } from "../services/domains/names.js";

const DAY = 86_400_000;
export const KEEP_DAYS = 365;
/** One address can send this many in a day, and gets this many emails back. */
const MOST_A_DAY = 5;
export const DECISIONS = Object.freeze({ fixed: "The shop fixed it", nothing: "Nothing was wrong", removed: "The product was taken down", closed: "The shop was closed", other: "Other" });

const line = (value, most) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "");
const text = (value, most) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, most) : "");
const EMAIL = /^[^\s@<>",;]{1,64}@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;

/** "https://www.Kestrel.example/books/1" -> "kestrel.example", or "" when it isn't an address. */
export function hostOf(typed) {
  const cleaned = line(typed, 300).replace(/^https?:\/\//i, "").split(/[/?#\s]/)[0].toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(cleaned) ? cleaned : "";
}

/** The shop somebody means: by any of its addresses, or by its name when only one shop has it. */
export function shopMeant(typed, rows) {
  const host = hostOf(typed);
  const open = rows.filter((row) => row.status !== "deleted");
  if (host) return open.find((row) => [row.website, row.freeAddress, mainAddress(row), ...(row.domains ?? []).map((d) => d?.name)].some((address) => typeof address === "string" && address && hostOf(address) === host))?.shopId ?? null;
  const name = line(typed, 120).toLowerCase();
  const same = name ? open.filter((row) => String(row.pressName ?? "").toLowerCase() === name) : [];
  return same.length === 1 ? same[0].shopId : null;
}

export function createReports({ admins, registry, store, email, activity = null, log = console.error, now = () => new Date(), newId = () => randomBytes(9).toString("hex") }) {
  const at = () => now().toISOString();
  const need = async (id) => (typeof id === "string" && id ? await store.get(id) : null) ?? (() => { throw new ControlError(404, "That report isn't there any more."); })();
  const record = (by, what, row, detail = {}) => activity?.record(activityEntry({ at: at(), by, what, shopId: row.shopId, detail }));
  const step = (row, by, what) => [...(row.history ?? []), { at: at(), by, what }].slice(-40);

  return {
    /** Anyone's report. Machines fill in the hidden box: they are thanked and nothing is kept. */
    async send(body = {}) {
      if (line(body.website, 10)) return { sent: true };
      const row = {
        kind: REPORT_KINDS.some((k) => k.id === body.kind) ? body.kind : "", other: body.kind === OTHER ? line(body.other, 120) : "",
        shop: line(body.shop, 300), page: line(body.page, 500), words: text(body.words, 4000), name: line(body.name, 100), email: line(body.email, 200).toLowerCase(), lang: body.lang === "fr" ? "fr" : "en",
      };
      const problems = Object.fromEntries([
        [!row.kind, "kind", "Pick what it’s about."], [!row.shop, "shop", "Which shop is it? Its web address is best."],
        [row.words.length < 10, "words", "Tell us a little more, so we can look."], [!EMAIL.test(row.email), "email", "We need an email address to tell you what we decide."],
      ].filter(([wrong]) => wrong).map(([, field, said]) => [field, said]));
      if (Object.keys(problems).length) throw Object.assign(new ControlError(400, "Something is missing."), { problems });
      const all = await store.list();
      const today = new Date(now().getTime() - DAY).toISOString();
      const theirs = all.filter((r) => r.email === row.email && r.at > today);
      // The same report sent twice (a double press, a page sent again) is one report.
      if (theirs.some((r) => r.shop === row.shop && r.words === row.words)) return { sent: true };
      if (theirs.length >= MOST_A_DAY) throw new ControlError(429, "That's a lot of reports for one day. We have them, and we'll look at each one.");
      const id = newId();
      await store.create(id, { id, ...row, shopId: shopMeant(row.shop, await registry.listShops()), at: at(), state: "new", decision: "", decided: null, history: [] });
      // The report is kept either way: a thank-you that can't go out must not make somebody send it twice.
      try { await email.sendPlatform({ kind: "report-received", to: row.email, language: row.lang, data: {}, idempotencyKey: `report-received-${id}` }); } catch (failure) { log(`the thank-you for report ${id} wasn't sent: ${failure?.message ?? failure}`); }
      return { sent: true };
    },

    async read(claims) {
      adminOf(claims, admins, now().getTime());
      const [all, shops] = await Promise.all([store.list(), registry.listShops()]);
      const byId = new Map(shops.map((row) => [row.shopId, row]));
      const yearAgo = new Date(now().getTime() - 365 * DAY).toISOString();
      const order = { new: 0, asked: 1, closed: 2 };
      const items = all.map((row) => {
        const shop = byId.get(row.shopId);
        // A business reported again and again may have its shop closed (the terms), so how often is said each time.
        const before = row.shopId ? all.filter((r) => r.shopId === row.shopId && r.id !== row.id && r.at > yearAgo && r.at < row.at && r.decision !== "nothing").length : 0;
        return { ...row, shopName: shop?.pressName ?? null, website: shop?.website ?? null, shopClosed: Boolean(shop?.closure), before };
      }).sort((a, b) => order[a.state] - order[b.state] || (a.state === "new" ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at)));
      // For the ones that name no shop: every shop there is to pick from.
      const pick = items.some((row) => !row.shopId && row.state !== "closed") ? shops.filter((row) => row.status !== "deleted").map((row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId })).sort((a, b) => a.name.localeCompare(b.name)) : [];
      return { items, shops: pick, waiting: items.filter((row) => row.state === "new").length };
    },

    async asked(claims, { id } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await need(id);
      if (row.state === "closed") throw new ControlError(409, "That report is closed. Open it again first.");
      await store.update(id, (was) => ({ ...was, state: "asked", history: step(was, by, "asked") }));
      await record(by, "report-asked", row);
      return { id, state: "asked" };
    },

    /** Which shop it is about, when what they typed didn't say (a slip in the address, a shop's old name). */
    async setShop(claims, { id, shopId } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      await need(id);
      const shop = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!shop) throw new ControlError(404, "Pick one of your shops.");
      await store.update(id, (was) => ({ ...was, shopId, history: step(was, by, "shop") }));
      return { id, shopId };
    },

    async close(claims, { id, decision, other = "", words = "", tell = true } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await need(id);
      if (row.state === "closed") return { id, state: "closed", told: Boolean(row.decided?.told) };
      if (!Object.hasOwn(DECISIONS, decision ?? "")) throw new ControlError(400, "Pick what you decided.");
      if (decision === "other" && !line(other, 120)) throw new ControlError(400, "Say in a few words what you decided.");
      const said = text(words, 3000);
      if (tell && row.email && said.length < 10) throw new ControlError(400, "Write a line for the person who told you.");
      const told = Boolean(tell && row.email);
      // The email first: a decision they were promised to hear about isn't closed until it is on its way.
      if (told) await email.sendPlatform({ kind: "report-decided", to: row.email, language: row.lang, data: { words: said }, idempotencyKey: `report-decided-${id}-${(row.history ?? []).length}` });
      await store.update(id, (was) => ({ ...was, state: "closed", decision, decidedOther: decision === "other" ? line(other, 120) : "", decided: { at: at(), by, words: said, told }, history: step(was, by, "closed") }));
      await record(by, "report-closed", row, { decision });
      return { id, state: "closed", told };
    },

    async open(claims, { id } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = await need(id);
      if (row.state === "closed") {
        await store.update(id, (was) => ({ ...was, state: "new", decision: "", decidedOther: "", decided: null, history: step(was, by, "opened") }));
        await record(by, "report-opened", row);
      }
      return { id, state: "new" };
    },

    /** For Today's list: the ones nobody has looked at. */
    async waiting() {
      const rows = (await store.list()).filter((row) => row.state === "new");
      return Promise.all(rows.map(async (row) => ({ id: row.id, at: row.at, kind: row.kind, name: (row.shopId && (await registry.getShop(row.shopId))?.pressName) || row.shop })));
    },

    /** The daily look: who reported is forgotten a year after it was closed. What was decided stays. */
    async forget() {
      const before = new Date(now().getTime() - KEEP_DAYS * DAY).toISOString();
      for (const row of await store.list()) if (row.state === "closed" && row.email && row.decided?.at < before) await store.update(row.id, (was) => ({ ...was, name: "", email: "" }));
    },
  };
}

const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
export const reportRoutes = (desk) => ({
  "GET /api/control/reports": (claims) => desk.read(claims),
  "POST /api/control/reports/note": (claims, request) => desk.asked(claims, body(request)),
  "POST /api/control/reports/shop": (claims, request) => desk.setShop(claims, body(request)),
  "POST /api/control/reports/close": (claims, request) => desk.close(claims, body(request)),
  "POST /api/control/reports/open": (claims, request) => desk.open(claims, body(request)),
});
export const reportPublicRoutes = (desk) => ({ "POST /api/report": (request) => desk.send(body(request)) });
