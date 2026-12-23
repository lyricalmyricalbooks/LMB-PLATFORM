// Opening the admin again carries a stopped move on (runMove.ts). Tiny on purpose: the admin loads this on every visit,
// and the move itself only when one was under way in this browser.
import { shopProfile } from "../../../lib/shopProfile";

export function resumeMoveIfAny(): void {
  let on = false;
  try { on = localStorage.getItem(`lm:move-running:${shopProfile.shopId}`) === "1"; } catch { /* no storage */ }
  if (on) void import("./runMove").then((m) => m.resumeMove()).catch(() => {});
}
