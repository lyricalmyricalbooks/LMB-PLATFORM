// The last check before shoppers are let in, wherever the shop is opened from (code plan 17.13). The setup guide and
// the final check already run it; the top bar's shop status menu and Settings › General › Store status open the shop
// through the same switch (Dashboard's toggleUnderConstruction), so it runs there too. Reads only.
import { adminApi } from "./api";
import { getOrdersCached } from "./ordersCache";
import { launchReadiness, type ReadinessItem } from "./launchReadiness";
import { openBlockers } from "./firstWeek";
import { platformCardsProvider } from "../../lib/shopProfile";
import { auth } from "../../lib/firebase";
import { readBookingSetup } from "./bookingsApi";
import { servicesOnly, type BookingsFacts } from "./servicesSetup";
import { appsSetUp, backupApiFor, firebaseTwoStep } from "./adminTwoStep";
import { readPlatformPlanOnce } from "./platformPlanApi";
import { readTermsStanding, TERMS_CHECK, type TermsStanding } from "./termsAgreement";

/**
 * The owner's agreement to Colophon's terms: undefined when the shop isn't on a plan (nothing to agree to here), null
 * when it couldn't be read. Never fails the other checks.
 */
export async function readTerms(): Promise<TermsStanding | null | undefined> {
  try {
    const plan = await readPlatformPlanOnce();
    if (!plan) return undefined;
    return await readTermsStanding(plan);
  } catch { return null; }
}

/**
 * The signed-in person's sign-in for Ready to sell: two-step on, and backup codes left (null when they couldn't be
 * counted). Null when nobody is signed in or it couldn't be read; it never fails the other checks.
 */
export async function readSignIn(user = auth.currentUser): Promise<{ twoStep: boolean; codesLeft: number | null } | null> {
  if (!user) return null;
  try {
    const twoStep = appsSetUp(firebaseTwoStep(auth), user).length > 0;
    const codesLeft = twoStep ? await backupApiFor(user).status().then(s => s.left, () => null) : null;
    return { twoStep, codesLeft };
  } catch { return null; }
}

/**
 * A services shop's services and hours for Ready to sell: undefined for every other shop (and when the shop's kind
 * couldn't be read, so its checks stay as they were), null when Bookings couldn't be read.
 */
export async function readBookingsFacts(api: Pick<typeof adminApi, "getFirstWeek"> = adminApi, setup: () => Promise<BookingsFacts> = readBookingSetup): Promise<BookingsFacts | null | undefined> {
  const doc = await Promise.resolve().then(() => api.getFirstWeek()).catch(() => null);
  if (!servicesOnly(doc)) return undefined;
  return setup().then(({ services, settings }) => ({ services, settings }), () => null);
}

/** Everything Ready to sell reads, read fresh, worked into its checks. Throws when any part can't be read. */
export async function readLaunchReadiness(api: typeof adminApi = adminApi, orders: () => Promise<any[]> = () => getOrdersCached(), signInNow: () => Promise<{ twoStep: boolean; codesLeft: number | null } | null> = readSignIn, termsNow: () => Promise<TermsStanding | null | undefined> = readTerms): Promise<ReadinessItem[]> {
  const [settings, shippingProfiles, emailLog, platformAccount, books, allOrders, signIn, bookings, terms] = await Promise.all([
    api.getSettings(),
    api.getShippingProfiles(),
    api.getRecentEmailLog(5),
    platformCardsProvider() ? api.platformPayments("status").catch(() => null) : Promise.resolve(undefined),
    api.getAllBooks(),
    orders(),
    signInNow(),
    readBookingsFacts(api),
    termsNow(),
  ]);
  return launchReadiness({ settings, shippingProfiles, emailLog, platformAccount, books, orders: allOrders, signIn, bookings, terms });
}

/** What the press reads when something would stop a sale: the first few things, in plain words. */
export function blockedMessage(blockers: ReadinessItem[]): string {
  const shown = blockers.slice(0, 3).map(b => b.label);
  const more = blockers.length > shown.length ? ` and ${blockers.length - shown.length} more` : "";
  return `Shoppers couldn't buy yet. Still to do: ${shown.join("; ")}${more}. Home's Ready to sell list takes you to each one.`;
}

/** What the owner reads when the checks couldn't be read, so the shop stays as it is. */
export const UNCHECKED_MESSAGE = "Your shop couldn't be checked. Look at your connection and try again.";

/**
 * Whether the shop may open now: the blockers when it may not (empty when it may), or null when the checks couldn't be
 * read (offline, say). Nothing opens a shop on null: an agreement to Colophon's terms that can't be seen isn't one, so
 * a terms check that couldn't be read stops the opening too (24 December 2026). A shop already open never closes for it.
 */
export async function blockersBeforeOpening(read: () => Promise<ReadinessItem[]> = readLaunchReadiness): Promise<ReadinessItem[] | null> {
  try {
    const items = await read();
    return openBlockers(items.map(i => (i.id === TERMS_CHECK && i.status === "warn" ? { ...i, status: "block" as const } : i)));
  } catch { return null; }
}

/**
 * The top bar's button while the shop is private (design handoff "Colophon platform"): how many steps are left, if
 * known. `runLeft` is the one list on Home's count (move 4), which reads first so the bar and the list agree.
 */
export function openButtonLabel(stepsLeft: number | null, runLeft: number | null = null): string {
  const n = runLeft ?? stepsLeft;
  if (!n) return "Open to shoppers";
  return runLeft != null ? `Open · ${n} to go` : `Open to shoppers · ${n} ${n === 1 ? "step" : "steps"}`;
}

/** The same button on a phone. Never just "Open": beside "Closed" that read as the shop being both. */
export function openButtonShort(stepsLeft: number | null, runLeft: number | null = null): string {
  const n = runLeft ?? stepsLeft;
  return n ? `${n} to go` : "Open shop";
}
