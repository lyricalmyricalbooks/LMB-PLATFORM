// A shop's name and the language Colophon writes to it in, put right from its page (30 December 2026;
// docs/decisions/2026-12-30-shop-basics.md). A misspelt name could only be changed in the database, and it is on every
// email the shop's customers get ("From") and on its bill.
//
//   POST /api/control/shop-basics   { shopId, name?, language? } -> { shopId, name, language, changed }
//
// Only Colophon's own copies of the name change: the control room, the sender's name on the shop's emails, and its plan.
// The name on its website is the owner's, in the shop's own settings. Its web address never changes with it. Safe to
// press twice.
//
// Clients passed in: registry, billing { setShopName, setEmailLanguage }, signups (get, set), auditLog (ready, write), activity
import { randomBytes } from "node:crypto";
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";

export const MOST_LETTERS = 80;
export const LANGUAGES = Object.freeze(["en", "fr", "auto"]);
const BEING_MADE = new Set(["queued", "making", "waiting", "needs-help"]);
/** One line, without what an email's "From" can't carry. */
export const cleanShopName = (typed) => (typeof typed === "string" ? typed.replace(/[\u0000-\u001f\u007f\u2028\u2029<>"]+/g, " ").replace(/\s+/g, " ").trim() : "");

export function createShopBasics({ admins, registry, billing, signups = null, auditLog, activity = null, now = () => new Date() }) {
  const at = () => now().toISOString();
  async function log(shopId, type, detail) {
    const entry = { id: `${type}-${at()}-${randomBytes(3).toString("hex")}`, type, at: at(), ...detail };
    if (await auditLog.ready(shopId)) await auditLog.write(shopId, entry.id, entry);
  }
  return {
    async save(claims, { shopId, name, language } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = typeof shopId === "string" ? await registry.getShop(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop with that id.");
      if (["closed", "deleted"].includes(row.status)) throw new ControlError(409, "That shop is closed.");
      const next = name === undefined ? row.pressName : cleanShopName(name);
      if (!next) throw new ControlError(400, "Type the shop's name.");
      if (next.length > MOST_LETTERS) throw new ControlError(400, `Keep the name under ${MOST_LETTERS} letters.`);
      if (language !== undefined && !LANGUAGES.includes(language)) throw new ControlError(400, "Choose English, French, or automatic.");
      const from = row.pressName ?? null;
      if (next !== from || name !== undefined) {
        const asked = await signups?.get?.(shopId);
        // The shop maker is writing this same record, step by step: a name saved between two of its steps could be lost, or undo one.
        if (BEING_MADE.has(asked?.status)) throw new ControlError(409, "That shop is still being made. Change its name once it’s ready.");
        // The plan and the sign-up first: the list everybody reads says the new name only once they do.
        await billing?.setShopName?.({ shopId, name: next });
        if (asked && asked.pressName !== next) await signups.set(shopId, { ...asked, pressName: next });
        if (next !== from) {
          await registry.updateShop(shopId, { pressName: next });
          await log(shopId, "shop-renamed", { by, from, to: next });
          await activity?.record(activityEntry({ at: at(), by, what: "shop-renamed", shopId, detail: { from, to: next } }));
        }
      }
      if (language !== undefined) {
        // With a plan the choice is the account's, and its invoices follow (billing.js); before one it is the shop's row.
        if (row.billing) await billing.setEmailLanguage({ shopId, language });
        else await registry.updateShop(shopId, { language: language === "auto" ? null : language });
        await activity?.record(activityEntry({ at: at(), by, what: "shop-language", shopId, detail: { to: language } }));
      }
      return { shopId, name: next, language: language ?? null, changed: next !== from || language !== undefined };
    },
  };
}

export const shopBasicsRoutes = (basics) => ({ "POST /api/control/shop-basics": (claims, request) => basics.save(claims, request.body && typeof request.body === "object" ? request.body : {}) });
