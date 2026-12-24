// Campaign links (Marketing › Campaign links): the front door asks here where `/go/<slug>` leads and has the visit
// counted. The links are the shop's own `campaignLinks/{slug}`, written by the admin; only the counts are written here.
// The rules (what an address is, where it leads) are shared/campaignLinks.js.
//
//   campaignLinks({ db, increment, remove }) -> open({ shop, slug, counts, timeZone }) -> "/path?utm…", never throws
//
// A link that was deleted, or never was, opens the home page: the poster is still on the wall.
"use strict";
const { CAMPAIGN_DAYS_KEPT, CAMPAIGN_SLUG, campaignLink, campaignTarget } = require("./shared/campaignLinks");
const { shopCalendarDay, shopTimeZoneOf } = require("./shared/shopTimeZone");

const HOUR = 3600000;
const TTL_MS = 60 * 1000;
const MAX_KEPT = 5000;
/** The most visits one server counts for a shop in an hour: each is one small write, so a robot can't run up a bill. */
const PER_HOUR = 1000;
const ROBOT = /bot\b|bot\/|crawl|spider|slurp|preview|externalhit|facebookcatalog|whatsapp|embedly|headless|lighthouse|monitor|curl|wget|python|okhttp|axios|node-fetch|go-http/i;

/** A person opening the link: not a robot, a link preview, or a browser fetching ahead. */
function isVisit(req) {
  const head = (name) => String(req.get?.(name) || req.headers?.[name] || "");
  const agent = head("user-agent");
  return req.method === "GET" && !!agent && !ROBOT.test(agent) && !/prefetch|prerender/i.test(`${head("sec-purpose")} ${head("purpose")} ${head("x-moz")}`);
}

function campaignLinks({ db, increment, remove, now = () => Date.now(), log = console }) {
  const kept = new Map();
  const counted = new Map();
  const mayCount = (shop) => {
    const hour = Math.floor(now() / HOUR);
    let mine = counted.get(shop);
    if (!mine || mine.hour !== hour) {
      if (counted.size >= MAX_KEPT) counted.clear();
      mine = { hour, n: 0 }; counted.set(shop, mine);
    }
    mine.n += 1;
    return mine.n <= PER_HOUR;
  };
  return async function open({ shop, slug: asked, counts = false, timeZone }) {
    const slug = String(asked || "").toLowerCase();
    if (!CAMPAIGN_SLUG.test(slug)) return "/";
    const ref = () => db().collection("shops").doc(shop).collection("campaignLinks").doc(slug);
    const key = `${shop}/${slug}`;
    try {
      let hit = kept.get(key);
      if (!hit || now() - hit.at > TTL_MS) {
        const snap = await ref().get();
        if (kept.size >= MAX_KEPT) kept.clear();
        hit = { at: now(), link: snap.exists ? campaignLink(slug, snap.data()) : null };
        kept.set(key, hit);
      }
      if (!hit.link) return "/";
      if (counts && mayCount(shop)) {
        const zone = shopTimeZoneOf(timeZone);
        const oldest = shopCalendarDay(now() - CAMPAIGN_DAYS_KEPT * 24 * HOUR, zone);
        const old = Object.keys(hit.link.days).filter((day) => day < oldest);
        // `update`, not `set`: a link deleted a moment ago must not come back as an empty one.
        await ref().update({
          visits: increment(1), [`days.${shopCalendarDay(now(), zone)}`]: increment(1),
          ...Object.fromEntries(old.map((day) => [`days.${day}`, remove()])),
        }).catch((error) => { log.error?.(`shop ${shop}: a visit to a campaign link wasn't counted: ${error?.message || error}`); });
      }
      return campaignTarget(hit.link);
    } catch (error) {
      log.error?.(`shop ${shop}: a campaign link couldn't be read: ${error?.message || error}`);
      return "/";
    }
  };
}

module.exports = { campaignLinks, isVisit, PER_HOUR };
