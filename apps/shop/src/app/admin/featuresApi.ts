// Which features the platform's control room has off for this shop (shared/featureSwitches.ts), kept up to date so a page
// leaves and joins the menu without a reload. `platform/features` is written only by the control room.
import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { adminFeatures, newFeatures, pagesOff, type FeatureId, type NewFeatureId } from "../../shared/featureSwitches";

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample answers. */
export const featuresData = {
  /** Follows platform/features. When it can't be read, nothing is taken away. */
  watch(onChange: (features: any) => void): () => void {
    return onSnapshot(doc(db, "platform", "features"), (snap) => onChange(snap.data() || {}), () => onChange({}));
  },
};

/** The pages that stay for what was already sold, while nobody new can start. */
const KEPT_PAGES: Partial<Record<string, string[]>> = { giftcards: ["giftCards"], repeats: ["repeats"], bookings: ["bookings"], classes: ["classes"], events: ["events"], giving: ["giving"], memberships: ["memberships"], rentals: ["rentals"], ads: ["ads"] };

export type AdminFeatures = { off: FeatureId[]; closed: string[]; hidden: ReadonlySet<string>; paused: ReadonlySet<string> };

/** What the admin itself can see is still running, for `running` below (an ad: its records are the platform's, not the shop's). */
export const RUNNING_ADS: readonly FeatureId[] = ["ads"];
export const NONE_RUNNING: readonly FeatureId[] = [];

/** From platform/features: the ids that are off, the pages that go, and the ones kept with a "nobody new" line. */
export function readAdminFeatures(platform: any, running: readonly FeatureId[] = NONE_RUNNING): AdminFeatures {
  const { off, closed, ...was } = adminFeatures(platform);
  const kept = [...was.kept, ...running.filter((id) => off.includes(id) && !was.kept.includes(id))];
  return { off, closed, hidden: new Set(pagesOff({ off, kept })), paused: new Set([...kept, ...closed].flatMap((id) => KEPT_PAGES[id] || [])) };
}

/** Whether the owner can write to people from an event, a class, a booking day, a rental or a membership. */
export const useWriteOn = (): boolean => !useAdminFeatures().off.includes("writeall");

export function useAdminFeatures(enabled = true, running: readonly FeatureId[] = NONE_RUNNING): AdminFeatures {
  const [platform, setPlatform] = useState<any>(null);
  useEffect(() => (enabled ? featuresData.watch(setPlatform) : undefined), [enabled]);
  return useMemo(() => readAdminFeatures(platform, running), [platform, running]);
}

/**
 * The new way to start a shop and its parts (`NEW_FEATURES`), as this shop has them: null until the first answer, then the
 * ids. A read that fails, or takes too long, counts as "not here": the shop keeps today's setup rather than waiting.
 */
export function useNewFeatures(waitMs = 4000): NewFeatureId[] | null {
  const [on, setOn] = useState<NewFeatureId[] | null>(null);
  useEffect(() => {
    const late = window.setTimeout(() => setOn((was) => was ?? []), waitMs);
    const stop = featuresData.watch((platform) => { window.clearTimeout(late); setOn((was) => { const next = newFeatures(platform); return was && was.join() === next.join() ? was : next; }); });
    return () => { window.clearTimeout(late); stop(); };
  }, [waitMs]);
  return on;
}
