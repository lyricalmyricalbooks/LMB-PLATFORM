// A note to the phones that hold the shop's card (Customers › Shop card, "Say something"; 30 December 2026): one a week,
// so people stay happy to carry it. It goes through the platform to Google Wallet (walletCards.js `say`).
//
//   shopCardNotes/last   { id, at, text, to, sent, state: "sending" | "sent" }   the newest note only; server only
//
// "Everyone" is one call that reaches every card. The two smaller groups are worked out here from what the shop already
// knows: points close to a reward, or no scan at the counter lately.
"use strict";
const crypto = require("crypto");
const { NOTE_AWAY_DAYS, NOTE_EVERY_DAYS, NOTE_MAX, NOTE_TO, nearlyThere } = require("./shared/shopCard");
const { cleanLoyalty } = require("./shared/loyalty");
const { pressName } = require("./shared/shopIdentity");
const { featureOn } = require("./shared/featureSwitches");
const { websiteOf } = require("./featureGate");
const { CARDS, liveCard } = require("./customerCards");

const DAY = 86_400_000, AT_A_TIME = 100;
/** A send that never came back (the server stopped half way) holds the week for this long, not for good. */
const STUCK_MS = 10 * 60_000;

class NoteProblem extends Error { constructor(code, message) { super(message); this.code = code; } }

function createCardNotes({ db, wallet, setupName, now = () => Date.now() }) {
  const last = () => db.collection("shopCardNotes").doc("last");
  const counts = (note) => note && (note.state === "sent" || now() - Date.parse(note.at) < STUCK_MS);
  /** When the next note may go, or "" for now. */
  const nextAt = (note) => { const at = counts(note) ? Date.parse(note.at) + NOTE_EVERY_DAYS * DAY : 0; return at > now() ? new Date(at).toISOString() : ""; };

  /** Whose phones hold a card, in each group: { all, nearly, away } of card keys. `nearly` is null in a shop without points. */
  async function groups() {
    const [cards, website] = await Promise.all([db.collection(CARDS).where("google.at", ">", "").get(), websiteOf(db)]);
    const settings = featureOn(website, "points") ? cleanLoyalty(((await db.collection("settings").doc("bookings").get()).data() || {}).loyalty) : null;
    const since = new Date(now() - NOTE_AWAY_DAYS * DAY).toISOString(), all = cards.docs.map((d) => d.id);
    const close = settings?.on ? (await db.collection("loyalty").where("points", ">=", settings.rewardPoints * 0.75).get()).docs.filter((d) => nearlyThere(Number(d.data().points) || 0, settings.rewardPoints)).map((d) => d.id) : null;
    const held = new Set(all);
    return { all, nearly: close && close.filter((key) => held.has(key)), away: cards.docs.filter((d) => (d.data().lastScanAt || d.data().at || "") < since).map((d) => d.id) };
  }

  return {
    /** For the page: null while cards can't go to a phone's wallet. */
    async look() {
      if (!(await wallet.open())) return null;
      const [who, snap] = await Promise.all([groups(), last().get()]), note = snap.data();
      const cameIn = note?.state === "sent" ? Number((await db.collection(CARDS).where("lastScanAt", ">", note.at).count().get()).data().count) || 0 : 0;
      return { all: who.all.length, nearly: who.nearly && who.nearly.length, away: who.away.length, note: counts(note) ? { text: note.text, at: note.at, cameIn } : null, nextAt: nextAt(note) };
    },
    /** Send one. Two presses, or two people, never send two: the week is taken before anything goes. */
    async send({ text: raw, to }) {
      const text = String(raw ?? "").replace(/\s+/g, " ").trim();
      if (!text) throw new NoteProblem(400, "Write your note first.");
      if (text.length > NOTE_MAX) throw new NoteProblem(400, `Keep it to ${NOTE_MAX} letters.`);
      if (!NOTE_TO.includes(to)) throw new NoteProblem(400, "Choose who gets it.");
      if (!(await liveCard(db))) throw new NoteProblem(409, "Your card is off. Switch it on, then send your note.");
      if (!(await wallet.open())) throw new NoteProblem(409, "Notes can't be sent right now. Try again in a little while.");
      const keys = (await groups())[to];
      if (!keys?.length) throw new NoteProblem(409, "Nobody is in that group right now.");
      const at = new Date(now()).toISOString(), ref = last();
      // The same words sent again the same day carry the same number, so a try that seemed to fail is not a second note.
      const id = `note-${at.slice(0, 10)}-${crypto.createHash("sha256").update(text).digest("hex").slice(0, 16)}`;
      const before = await db.runTransaction(async (tx) => {
        const was = (await tx.get(ref)).data();
        if (nextAt(was)) throw new NoteProblem(409, "This week's note has already gone out.");
        tx.set(ref, { id, at, text, to, sent: 0, state: "sending" });
        return was || null;
      });
      const note = { id, title: pressName(await websiteOf(db), setupName()), text };
      let sent = 0;
      if (to === "all") {
        const answer = await wallet.say(note);
        if (answer.ok && answer.reached !== 0) sent = keys.length;
      } else {
        for (let i = 0; i < keys.length; i += AT_A_TIME) sent += Number((await wallet.say(note, keys.slice(i, i + AT_A_TIME))).reached) || 0;
      }
      if (!sent) {
        await (before ? ref.set(before) : ref.delete());
        throw new NoteProblem(502, "Your note didn't go out. Try again in a little while.");
      }
      await ref.set({ id, at, text, to, sent, state: "sent" });
      return { ok: true, sent };
    },
  };
}

/** Action "shopCardNote" { text, to }: owner and staff only. */
function shopCardNote({ notes, requireAdmin, publicErrorMessage }) {
  return async function handleShopCardNote(req, res) {
    if (!(await requireAdmin(req, res))) return;
    try {
      return res.status(200).json(await notes.send(req.body || {}));
    } catch (err) {
      if (err instanceof NoteProblem) return res.status(err.code).json({ error: err.message });
      console.error("shopCardNote:", err);
      return res.status(500).json({ error: publicErrorMessage(err) });
    }
  };
}

module.exports = { createCardNotes, shopCardNote };
