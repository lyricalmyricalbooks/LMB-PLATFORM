// Customers › Points: how a shop's points are going, for the owner and staff. Counts come from count queries and the list
// from the points accounts themselves (bookings.js earnPoints keeps `name` and `buys` on each), so opening the page reads
// at most a few hundred small records. The same rules earn on bookings, so they are kept with the bookings settings
// (bookingSettings/main `loyalty`); this page is the only one that changes them.
"use strict";
const { cleanLoyalty } = require("./shared/loyalty");
const { countsForRules } = require("./shared/ownerRules");
const { refundedOf } = require("./shared/customerGroups");

const LIST = 60;
const MAX_REWARDS = 300;
/** "Nearly at a reward": three quarters of the way. */
const NEAR = 0.75;
const pages = (ids, size = 30) => Array.from({ length: Math.ceil(ids.length / size) }, (_, i) => ids.slice(i * size, (i + 1) * size));

function pointsDesk({ db, requireAdmin, publicErrorMessage, currency = () => "CAD" }) {
  const loyalty = () => db.collection("loyalty");
  const count = async (query) => Number((await query.count().get()).data().count) || 0;
  const settings = async () => { const snap = await db.collection("bookingSettings").doc("main").get(); return cleanLoyalty(snap.exists ? snap.data().loyalty : null); };
  const person = (d) => { const p = d.data(); return { email: String(p.email || ""), name: String(p.name || ""), points: Number(p.points) || 0, buys: Number(p.buys) || 0 }; };

  /** Reward codes (up to MAX_REWARDS of them), how many were used, and what was paid in the sales that used them. */
  async function rewards() {
    const snap = await db.collection("discounts").where("loyaltyReward", "==", true).limit(MAX_REWARDS).get();
    const used = snap.docs.filter((d) => Number(d.data().usageCount) > 0).map((d) => d.id);
    const spent = await Promise.all(pages(used).flatMap((ids) => [
      db.collection("orders").where("appliedDiscount.id", "in", ids).get().then((s) => s.docs.map((d) => d.data()).filter(countsForRules)
        .reduce((sum, o) => sum + Math.max(0, Math.round(((Number(o.total) || 0) - refundedOf(o, currency())) * 100)), 0)),
      db.collection("tillTabs").where("reward", "in", ids).get().then((s) => s.docs.map((d) => d.data()).filter((t) => t.state === "sold").reduce((sum, t) => sum + (Number(t.paidMinor) || 0), 0)),
    ]));
    return { sent: snap.size, used: used.length, spentMinor: spent.reduce((a, b) => a + b, 0) };
  }

  async function look() {
    const s = await settings();
    const [withPoints, near, birthdays, reward, list] = await Promise.all([
      count(loyalty().where("points", ">", 0)), count(loyalty().where("points", ">=", Math.ceil(s.rewardPoints * NEAR))),
      count(db.collection("customerLists").where("birthday", ">", "")), rewards(),
      loyalty().where("points", ">", 0).orderBy("points", "desc").limit(LIST).get(),
    ]);
    return { settings: s, withPoints, near, birthdays, rewards: reward, people: list.docs.map(person).sort((a, b) => b.points - a.points) };
  }

  /** Someone further down the list, by the start of their email. */
  async function find(text) {
    const q = String(text || "").trim().toLowerCase().slice(0, 100);
    if (q.length < 3) return { people: [] };
    const snap = await loyalty().where("email", ">=", q).where("email", "<", `${q}\uf8ff`).limit(20).get();
    return { people: snap.docs.map(person) };
  }

  /** The rules as the owner typed them. Whether points are on is the switch's own business. */
  async function save(input) {
    const ref = db.collection("bookingSettings").doc("main");
    const kept = await settings();
    const next = { ...cleanLoyalty(input), on: kept.on };
    await ref.set({ loyalty: next }, { merge: true });
    return { settings: next };
  }
  /** Settings › Extra features › Points: the menu's switch and the one that earns, together. */
  async function flip(on) {
    const kept = await settings();
    const batch = db.batch();
    batch.set(db.collection("bookingSettings").doc("main"), { loyalty: { ...kept, on } }, { merge: true });
    batch.set(db.collection("settings").doc("website"), { extras: { points: on } }, { merge: true });
    await batch.commit();
    return { settings: { ...kept, on } };
  }

  const OPS = { find: (body) => find(body.text), save: (body) => save(body.loyalty), switch: (body) => flip(body.on === true) };
  // Action "pointsPage" { op: "look" | "find" | "save" | "switch", text?, loyalty?, on? }: owner and staff only.
  async function handlePointsPage(req, res) {
    if (!(await requireAdmin(req, res))) return;
    try {
      const body = req.body || {};
      return res.status(200).json(await (Object.hasOwn(OPS, body.op) ? OPS[body.op](body) : look()));
    } catch (err) {
      console.error("pointsPage:", err);
      return res.status(500).json({ error: publicErrorMessage(err) });
    }
  }
  return { handlePointsPage };
}

module.exports = { pointsDesk };
