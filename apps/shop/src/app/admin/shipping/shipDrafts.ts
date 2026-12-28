// Shipping profiles someone hasn't finished: kept on this device until they are saved or thrown away, so leaving the
// page, or closing the browser, never loses the typing. Customers never see one. Prices and place names only.
import { shopProfile } from "../../../lib/shopProfile";
import type { Draft } from "./shipWork";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const KEY = `colophon.admin.shippingDrafts.${shopProfile.shopId || "shop"}`;
const store = (): Store | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };
const isDraft = (d: any): d is Draft => !!d && typeof d === "object" && typeof d.p?.id === "string" && Array.isArray(d.p?.zones) && Array.isArray(d.picks) && typeof d.isNew === "boolean" && typeof d.was === "string" && (d.isNew || d.was !== "");

export function readDrafts(s: Store | null = store()): Record<string, Draft> {
  try {
    const all = JSON.parse(s?.getItem(KEY) || "{}");
    return Object.fromEntries(Object.entries(all || {}).filter(([id, d]) => isDraft(d) && (d as Draft).p.id === id)) as Record<string, Draft>;
  } catch { return {}; }
}
/** Writes what this page changed (`now` against `before`) and leaves the rest, so a second tab's work stays. False when this
 *  browser keeps nothing: then the page asks before it is left. */
export function keepDrafts(now: Record<string, Draft>, before: Record<string, Draft> = {}, s: Store | null = store()): boolean {
  try {
    if (!s) return false;
    const all = readDrafts(s);
    for (const id of new Set([...Object.keys(before), ...Object.keys(now)])) { if (now[id] === before[id]) continue; if (now[id]) all[id] = now[id]; else delete all[id]; }
    if (Object.keys(all).length) s.setItem(KEY, JSON.stringify(all)); else s.removeItem(KEY);
    return true;
  } catch { return false; }
}
