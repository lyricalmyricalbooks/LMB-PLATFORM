// A signed-in customer's saved products, the same on every device (functions/customerAccount.js `accountSaved`). The hearts
// themselves stay in this browser (wishlist.ts) and work without an account; this only agrees them with the account's list.
// Only this device's own changes are sent, so two devices never undo each other. Loaded on demand; never in a preview.
import { restoredUser } from "../../lib/authSession";
import { applySaved, savedChanges } from "../../shared/customerLists";
import { customerAsk } from "./customerAsk";
import { inEditorPreview } from "./trackingGuard";
import { SAVED_SYNC_KEY, readWishlist, writeWishlist } from "./wishlist";

type Agreed = { uid: string; ids: string[]; at: number };
/** With nothing new here, the account is asked again at most this often. */
const FRESH_MS = 10 * 60 * 1000;

const agreed = (): Agreed | null => {
  try {
    const value = JSON.parse(localStorage.getItem(SAVED_SYNC_KEY) || "null");
    return value && typeof value.uid === "string" && Array.isArray(value.ids) ? value : null;
  } catch { return null; }
};
let running: Promise<void> | null = null;

async function sync(): Promise<void> {
  if (inEditorPreview()) return;
  const user = await restoredUser().catch(() => null);
  if (!user?.uid || !user.emailVerified) return;
  const before = agreed();
  const here = readWishlist();
  const change = savedChanges(here, before?.ids || []);
  // The list last agreed belonged to someone else on this device: only what was added since is this customer's.
  if (before && before.uid !== user.uid) change.remove = [];
  const mine = before?.uid === user.uid;
  if (mine && !change.add.length && !change.remove.length && Date.now() - before.at < FRESH_MS) return;
  const answer = await customerAsk({ action: "accountSaved", ...change });
  if (!Array.isArray(answer?.saved)) return;
  try { localStorage.setItem(SAVED_SYNC_KEY, JSON.stringify({ uid: user.uid, ids: answer.saved, at: Date.now() })); } catch { return; }
  // A heart pressed while the answer was on its way is kept, and sent by the next change.
  const next = applySaved(answer.saved, savedChanges(readWishlist(), here));
  if (JSON.stringify(next) !== JSON.stringify(readWishlist())) writeWishlist(next);
}

/** Agrees this browser's saved list with the account's. Never throws; one at a time. */
export function syncSaved(): Promise<void> {
  running ??= sync().catch(() => {}).finally(() => { running = null; });
  return running;
}

/** Signing out on purpose takes the customer's saved list off this device; it waits in their account. */
export function forgetSaved(): void {
  if (!agreed()) return;
  try { localStorage.removeItem(SAVED_SYNC_KEY); } catch { return; }
  writeWishlist([]);
}
