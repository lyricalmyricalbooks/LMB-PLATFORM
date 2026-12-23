// Opening the admin again carries a stopped move on (runMove.ts). Tiny on purpose: the admin loads this on every visit,
// and the move itself only when one was under way in this browser.
import { shopProfile } from "../../../lib/shopProfile";

/** Set while a move is running or being taken back, so the admin knows without opening the move's own database. */
export const RUNNING_FLAG = `lm:move-running:${shopProfile.shopId}`;

export function moveUnderWay(): boolean {
  try { return localStorage.getItem(RUNNING_FLAG) === "1"; } catch { return false; }
}

export function resumeMoveIfAny(): void {
  if (moveUnderWay()) void import("./runMove").then((m) => m.resumeMove()).catch(() => {});
}
