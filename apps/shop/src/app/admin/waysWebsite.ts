// Ways to sell (beta): the website's links (Events, Classes, Support, Membership, Rentals in the header and footer)
// follow whether each way is on. Each way's server keeps its `settings/website.<way>Live` flag in step when asked
// (admin op `hint`). The admin asks whenever a way's switch changed since it last asked, wherever the change came from:
// the owner's Settings › Ways to sell, or the platform's control room, which now switches a way on in the shop too
// (control-room/waysBeta.js, 8 December 2026). What was last told is remembered in this browser, so opening the admin
// asks nothing when nothing changed.
import { useEffect, useState } from "react";
import { SHOP_FOLDER } from "../../lib/shopFolder";
import { WAY_IDS, type WayId } from "../../shared/waysToSell";
import { waysData } from "./waysApi";
import { eventsAdmin } from "./eventsApi";
import { givingAdmin } from "./givingApi";
import { rentalsAdmin } from "./rentalsApi";
import { membersAdmin } from "./membersApi";
import { bookingsData } from "./bookingsApi";

/** The ways whose website links have a server to ask (Digital goods has no page of its own). */
const TOLD: Partial<Record<WayId, () => Promise<unknown>>> = {
  events: () => eventsAdmin("hint"),
  // Classes run on the booking engine (functions/bookings.js).
  classes: () => bookingsData.admin("hint", {}),
  giving: () => givingAdmin("hint"),
  memberships: () => membersAdmin("hint"),
  rentals: () => rentalsAdmin("hint"),
};

/** The ways whose on-or-off differs from what was last told (all of them the first time), in the ways' own order. */
export function waysToTell(lastTold: readonly string[] | null, on: readonly string[]): WayId[] {
  return WAY_IDS.filter((id) => id in TOLD && (lastTold === null || lastTold.includes(id) !== on.includes(id)));
}

const KEY = `lm-ways-told:${SHOP_FOLDER}`;
function readTold(): string[] | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : null;
  } catch { return null; }
}
function saveTold(on: readonly string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* private mode: asks again next time, no harm */ }
}

/** Keeps the website's links in step with the ways that are on. Waits until both switches have been read. */
export function useWebsiteLinksFollowWays(enabled: boolean) {
  const [allowed, setAllowed] = useState<WayId[] | null>(null);
  const [chosen, setChosen] = useState<WayId[] | null>(null);
  useEffect(() => (enabled ? waysData.watchAllowed(setAllowed) : undefined), [enabled]);
  useEffect(() => (enabled ? waysData.watchChosen(setChosen) : undefined), [enabled]);
  const on = allowed && chosen ? allowed.filter((id) => chosen.includes(id)) : null;
  const key = on ? on.join(",") : null;
  useEffect(() => {
    if (!on) return;
    const tell = waysToTell(readTold(), on);
    if (!tell.length) return;
    // Remember only once every server answered, so a failed ask is tried again the next time.
    void Promise.all(tell.map((id) => TOLD[id]!())).then(() => saveTold(on), () => {});
  }, [key]);
}
