// Ads join the menu once the platform has at least one place that takes them. Asked once while the admin is open, a few
// seconds after it opens so it never slows the first page; Channels and Ads share what they learn with it.
import { useEffect, useState } from "react";
import { adminApi } from "../api";
import type { AdsStatus } from "./adsView";

let known: AdsStatus | null = null;
let asked = false;
const listeners = new Set<(s: AdsStatus) => void>();
export function shareAds(status: AdsStatus): AdsStatus {
  known = status;
  listeners.forEach((tell) => tell(status));
  return status;
}
export const readAds = async (): Promise<AdsStatus> => { asked = true; return shareAds(await adminApi.ads("status")); };
const usable = (s: AdsStatus | null) => !!s && s.enabled && (s.places.length > 0 || s.ads.length > 0);

/** What is known of the shop's ads; null until asked. `soon` asks in a moment if nobody has yet. */
export function useKnownAds(soon = false): AdsStatus | null {
  const [status, setStatus] = useState(known);
  useEffect(() => {
    listeners.add(setStatus);
    setStatus(known);
    const timer = soon && !asked ? window.setTimeout(() => { if (!asked) readAds().catch(() => { /* the menu simply leaves Ads out */ }); }, 4000) : 0;
    return () => { listeners.delete(setStatus); window.clearTimeout(timer); };
  }, [soon]);
  return status;
}
/** Ads not ended yet keep their page in the menu even when the owner switched Ads off: they still cost money. */
export const useAdsRunning = (): boolean => !!useKnownAds()?.ads.some((ad) => ad.status !== "ended" || ad.stillRunning);
export const useAdsOn = (signedIn: boolean): boolean => usable(useKnownAds(signedIn));
