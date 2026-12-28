// Who a message from the control room can reach (letters.js): every shop with what the groups and the words need, and the
// people on the waiting list. Never a shop's own customers: they belong to the shop, and only the shop writes to them.
//
// State kept in the platform project (platformState/<name>):
//   letterStops  { people: { [personId]: at } }   someone on the waiting list who pressed Stop; joining the list again undoes it
//   shopsOpened  { at, shops: { [shopId]: at | null } }   the day each shop was first seen open; null for one open before
import { EASTERN_TIME, realTimeZone } from "./controlRoom.js";
import { shopEnded } from "./closure.js";
import { reachable } from "./messages.js";
import { START_DOC, shopTypeOf } from "./shopTypes.js";
import { funnelStage } from "./signupFunnel.js";
import { shopMailLanguage } from "../services/email/templatesFr.js";
import { newsChoice } from "../accounts/news.js";
import { inviteId } from "../waitlist/invites.js";
import { PLANS } from "../setup/steps.js";
import { monthBefore, monthOrders } from "./letterWords.js";
import { lastOrderOf } from "./sales.js";

const DAY = 86_400_000;
const UNREAD = Symbol("not read");
const NEW_DAYS = 30;
const QUIET_DAYS = 30;
const HTTPS = /^https:\/\/[^\s<>"']+$/;
export const STOPS_RECORD = "letterStops";
export const OPENED_RECORD = "shopsOpened";
export const isPerson = (id) => /^w-[0-9a-f]{32}$/.test(String(id ?? ""));

/**
 * When a shop first sold: the time its own server wrote down, or noon on the day it was first counted. The count leaves
 * out a shop older than the count itself, and the earlier of two different days is the first.
 */
const firstOrderAt = (day, told) => {
  const time = typeof told === "string" && Number.isFinite(Date.parse(told)) ? told : null;
  return time && (!day || time.slice(0, 10) <= day) ? time : day ? `${day}T12:00:00Z` : null;
};

export function createLetterPeople({ registry, shopData, state, signups = null, waitlist = null, invites = null, now = () => new Date() }) {
  const quietly = (read, otherwise = null) => Promise.resolve().then(read).catch(() => otherwise);
  const nowMs = () => now().getTime();
  const at = () => now().toISOString();

  /** Every shop a letter can reach, with what the groups and the words need. */
  async function shopsNow() {
    const rows = (await registry.listShops()).filter((row) => reachable(row) && (row.ownerEmail || PLANS[row.plan]?.shop));
    const asked = signups?.list ? await quietly(() => signups.list(), []) : [];
    const owners = new Map(asked.filter((s) => s.shopId && s.ownerName).map((s) => [s.shopId, String(s.ownerName).trim().split(/\s+/)[0]]));
    return Promise.all(rows.map((row) => shopOf(row, owners.get(row.shopId) ?? null)));
  }
  /** One shop, with what the groups, the moments and the words need, read now. */
  async function shopOf(row, owner) {
    const thisMonth = at().slice(0, 7);
    const ago = (days) => new Date(nowMs() - days * DAY).toISOString();
    const [begun, site, profile] = await Promise.all([quietly(() => shopData.get(row.shopId, START_DOC), UNREAD), quietly(() => shopData.get(row.shopId, "settings/website"), UNREAD), quietly(() => registry.getProfile(row.shopId))]);
    // Not read is not "not open": such a shop is in neither group, and nothing is sent because of it.
    const unread = begun === UNREAD || site === UNREAD;
    const start = begun === UNREAD ? null : begun;
    const website = site === UNREAD ? null : site;
    const sells = shopTypeOf(start, row);
    const open = website?.design?.showUnderConstruction === false || funnelStage(start, website) === "open" ? true : unread ? null : false;
    const sold = row.sales?.firstOrderOn || start?.done?.firstSale ? true : begun === UNREAD ? null : false;
    const language = shopMailLanguage(row);
    const test = row.testShop === true;
    const news = newsChoice(row);
    const last = lastOrderOf(row.sales);
    const groups = test ? ["tests"] : ["every", sells !== "services" && "products", sells !== "products" && "bookings", row.billing?.status === "trialing" && "trial", row.billing?.status === "active" && "paying",
      open && sold === false && "nosale", open === false && sold === false && "closed", row.createdAt > ago(NEW_DAYS) && "newcomer", sold && last && last < ago(QUIET_DAYS).slice(0, 10) && "gonequiet",
      (row.country ?? "CA") === "CA" && "canada", row.country === "US" && "us", news === "yes" && "asked", language !== "en" && "french"].filter(Boolean);
    const url = String(profile?.siteUrl ?? "").replace(/\/+$/, "");
    return {
      shopId: row.shopId, name: row.pressName ?? row.shopId, email: row.ownerEmail ?? null, owner, test, ended: shopEnded(row), groups, unread, language, home: PLANS[row.plan]?.shop === true,
      zone: realTimeZone(row.timeZone) ?? EASTERN_TIME, stopped: row.newsStoppedAt ?? null, asked: test || news === "yes", askedAt: news === "yes" ? row.newsAskedAt : null,
      picture: row.sitePictures?.id ?? null, site: HTTPS.test(url) ? url : null, website: row.website ?? null,
      joinedAt: row.createdAt ?? null, open, sold, firstOrderAt: firstOrderAt(row.sales?.firstOrderOn, start?.done?.firstSale), lastOrderOn: last,
      months: Object.fromEntries([thisMonth, monthBefore(thisMonth), monthBefore(thisMonth, 2)].map((key) => [key, monthOrders(row.sales, key)])),
    };
  }

  /** Every owner's address, read again when it is older than `age`. */
  let owned = null;
  async function ownersNow(age) {
    if (!owned || nowMs() - owned.at > age || age === 0) owned = { at: nowMs(), emails: new Set((await registry.listShops()).map((row) => String(row.ownerEmail ?? "").toLowerCase()).filter(Boolean)) };
    return owned.emails;
  }
  /**
   * A list of stops that can't be read is an error, never "nobody stopped": the run leaves them for its next turn.
   * People still waiting: on the list, not invited yet, and with no shop. Shaped like a shop, so one letter reads for both.
   */
  async function waitingNow() {
    if (!waitlist?.list) return [];
    const [rows, stops, owners] = await Promise.all([waitlist.list(), state.get(STOPS_RECORD), ownersNow(0)]);
    const waiting = rows.filter((row) => row?.email && !owners.has(String(row.email).toLowerCase()));
    const invited = await Promise.all(waiting.map((row) => (invites?.get ? invites.get(inviteId(row.email)) : null)));
    return waiting.filter((_, i) => !invited[i]).map((row) => {
      const shopId = `w-${inviteId(row.email)}`;
      const stoppedAt = stops?.people?.[shopId] ?? null;
      return {
        shopId, person: true, name: row.press || row.name || row.email, email: row.email, owner: String(row.name ?? "").trim().split(/\s+/)[0] || null, test: false, groups: ["waiting"], language: "en", home: false,
        zone: EASTERN_TIME, stopped: stoppedAt && !(row.lastSignedUpAt > stoppedAt) ? stoppedAt : null, asked: true, askedAt: row.lastSignedUpAt ?? row.firstSignedUpAt ?? null, picture: null, site: null, website: null,
        joinedAt: row.firstSignedUpAt ?? null, open: false, sold: false, firstOrderAt: null, lastOrderOn: null, months: {},
      };
    });
  }

  return {
    shopsNow, waitingNow,
    /** One of `shopsNow`, read again; null when it has gone. */
    async shopAgain(shop) { const row = await registry.getShop(shop.shopId); return row && reachable(row) ? shopOf(row, shop.owner) : null; },

    /** One of `waitingNow`, just before their email goes: whether they stopped it, and whether their place has come up. */
    async personAgain(person) {
      const [stops, invite, owners] = await Promise.all([state.get(STOPS_RECORD), invites?.get ? invites.get(person.shopId.slice(2)) : null, ownersNow(60_000)]);
      const stoppedAt = stops?.people?.[person.shopId] ?? null;
      return { ...person, stopped: stoppedAt && !(person.askedAt > stoppedAt) ? stoppedAt : null, placed: Boolean(invite) || owners.has(String(person.email).toLowerCase()) };
    },

    /**
     * Notes the day each shop was first seen open. The first look only marks who was open already, and any that couldn't be
     * read then counts as one of those, so it is never taken for a shop that opened later.
     */
    async noteOpened(shops) {
      const before = await state.get(OPENED_RECORD);
      const fresh = shops.filter((shop) => (shop.open || (!before && shop.open === null)) && !Object.hasOwn(before?.shops ?? {}, shop.shopId));
      if (before && !fresh.length) return before;
      const next = { at: before?.at ?? at(), shops: { ...before?.shops, ...Object.fromEntries(fresh.map((shop) => [shop.shopId, before ? at() : null])) } };
      await state.set(OPENED_RECORD, next);
      return next;
    },

    /** Someone on the waiting list stops the emails, or asks for them back. */
    async personStops(id, stopped) {
      await state.change(STOPS_RECORD, (row) => {
        const people = { ...row?.people };
        if (stopped) people[id] = at(); else delete people[id];
        return { people };
      });
    },
    /** Whether they are stopped now: joining the list again after a stop undoes it. */
    async personStopped(id) {
      const stoppedAt = (await state.get(STOPS_RECORD))?.people?.[id];
      if (!stoppedAt) return false;
      const row = (waitlist?.list ? await waitlist.list() : []).find((one) => one?.email && `w-${inviteId(one.email)}` === id);
      return !(row?.lastSignedUpAt > stoppedAt);
    },
  };
}
