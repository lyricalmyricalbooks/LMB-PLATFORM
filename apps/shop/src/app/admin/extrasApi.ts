// Which extra features this shop uses (shared/extraFeatures.ts), kept up to date so a page joins and leaves the menu
// without a reload.
import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, limit, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { cleanLoyalty } from "../../shared/loyalty";
import { EXTRA_FEATURES, extraChoice, type ExtraId } from "../../shared/extraFeatures";

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample answers. */
export const extrasData = {
  /** Follows settings/website; null when it can't be read. */
  watch(onChange: (settings: any) => void): () => void {
    return onSnapshot(doc(db, "settings", "website"), (snap) => onChange(snap.data() || {}), () => onChange(null));
  },
  /** Whether a switched-off feature still has something the owner must be able to reach. */
  async leftover(id: ExtraId): Promise<boolean> {
    // These do nothing while the switch is off: nothing left to look after.
    if (id === "countries" || id === "languages" || id === "reports") return false;
    if (id === "points") return cleanLoyalty((await getDoc(doc(db, "bookingSettings", "main"))).data()?.loyalty).on;
    const found = id === "repeats"
      ? query(collection(db, "repeats"), where("state", "in", ["active", "paused"]), limit(1))
      : query(collection(db, "stockists"), limit(1));
    return !(await getDocs(found)).empty;
  },
};

/**
 * The extra features whose page is in the menu: the ones switched on, plus one that is off but still at work. Repeats
 * customers already have keep going, so their page stays until the last one ends; trade shops approved before there was a
 * switch keep their page until the owner chooses, and so does a shop whose bookings already earned points.
 */
export function useExtrasShown(enabled = true): ExtraId[] {
  const [settings, setSettings] = useState<any>(null);
  const [left, setLeft] = useState<ExtraId[]>([]);
  useEffect(() => (enabled ? extrasData.watch(setSettings) : undefined), [enabled]);
  const asks = settings === null ? "" : EXTRA_FEATURES.map((f) => f.id)
    // Ads still running are known from the ads themselves (ads/adsOn.ts).
    .filter((id) => id !== "ads").filter((id) => extraChoice(settings, id) === null || (id === "repeats" && extraChoice(settings, id) === false)).join(",");
  useEffect(() => {
    let live = true;
    const ids = asks.split(",").filter(Boolean) as ExtraId[];
    void Promise.all(ids.map((id) => extrasData.leftover(id).then((some) => (some ? id : null), () => null)))
      .then((found) => { if (live) setLeft(found.filter((id): id is ExtraId => !!id)); });
    return () => { live = false; };
  }, [asks]);
  return EXTRA_FEATURES.map((f) => f.id).filter((id) => extraChoice(settings, id) === true || left.includes(id));
}
