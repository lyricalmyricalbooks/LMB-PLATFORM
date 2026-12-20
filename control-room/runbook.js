// The run book's actions (code plan 8.7): what the backup person may do when Julian can't be reached, and what a
// platform admin can do the same way. Three things, nothing else:
//
//   pause releases     no release starts, and a running one stops before its next shop (services/release-runner reads
//                      it through `releasesPaused`); resume undoes it
//   roll back a shop   one shop back to an earlier release (release-runner `rollBackShop`)
//   post a status note a note about a known problem on the public status page (status/publish.js), or none
//
// Clients passed in: state (clients/stores.js firestorePlatformState: get(name), set(name, value)), registry
// (listShops, for the status page), platform (the platform project's Firestore client, where the status page reads),
// rollBack({ shopId, version, by, reason }) (rollBackShop with the release runner's real clients), now.
import { republishStatus } from "../status/publish.js";

export const NOTE_MAX = 500;

/** The release pause ({ by, reason, at }) while releases are paused, else null. */
export async function releasesPaused(state) {
  const pause = await state.get("releasePause");
  return pause?.paused === true ? pause : null;
}

/** Report only the checks behind this pause. No automatic resume. */
export async function pauseReview(pause, state, registry, now = new Date()) {
  if (!pause?.automatic || !pause.version) return null;
  try {
    const guard = await state.get("releaseGuard");
    if (guard?.version !== pause.version || guard.stoppedAt !== pause.at || !guard.failing?.length) return null;
    const shops = await Promise.all(guard.failing.slice(0, 20).map(async ({ shopId, checks }) => {
      const row = await registry.getShop(shopId).catch(() => null);
      const checkedAt = row?.health?.checkedAt || null;
      const stamp = Date.parse(checkedAt);
      const fresh = stamp > Date.parse(pause.at) && stamp <= now.getTime() && now.getTime() - stamp <= 30 * 60_000;
      return { shopId, checkedAt, version: row?.release?.version || null, checks: checks.map(name => {
        const ok = row?.health?.checks?.[name]?.ok;
        return { name, status: !fresh || typeof ok !== "boolean" ? "unknown" : ok ? "passing" : "failing" };
      }) };
    }));
    return { shops, total: guard.failing.length };
  } catch { return null; }
}

export function runBook({ state, registry, platform, rollBack, now = () => new Date() }) {
  const at = () => now().toISOString();
  return {
    rollbackAvailable: typeof rollBack === "function" && rollBack.available !== false,
    async releasesPaused() {
      const pause = await releasesPaused(state);
      const review = await pauseReview(pause, state, registry, now());
      return review ? { ...pause, review } : pause;
    },
    async statusNote() {
      const note = await state.get("statusNote");
      return note?.text ? note : null;
    },
    async pauseReleases({ by, reason }) {
      const pause = { paused: true, by, reason, at: at() };
      await state.set("releasePause", pause);
      return { releasesPaused: pause };
    },
    async resumeReleases({ by, reason }) {
      await state.set("releasePause", { paused: false, by, reason, at: at() });
      return { releasesPaused: null };
    },
    async rollBack({ shopId, version, by, reason }) {
      if (!rollBack) throw new Error("rolling back isn't set up here");
      return rollBack({ shopId, version, by, reason });
    },
    /** Posts the note (empty text takes it down) and puts it on the status page straight away. */
    async postStatusNote({ text, by }) {
      const words = typeof text === "string" ? text.trim().slice(0, NOTE_MAX) : "";
      const note = { text: words, by, at: at() };
      await state.set("statusNote", note);
      await republishStatus({ registry, platform, state, now });
      return { statusNote: words ? note : null };
    },
  };
}
