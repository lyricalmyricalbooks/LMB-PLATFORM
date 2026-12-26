// What the booking parts show while a website is being designed (24 December 2026): the shop's own services, people, hours and
// reviews once it takes bookings, and until then samples from its own trade (a salon sees cuts and colour, not a studio visit).
// It rides along in the preview's settings as `previewBookings`, which only bookTimePreview.ts reads: nothing is saved, and
// shoppers always get the real list from the bookings server.
import { useEffect, useMemo, useState } from "react";
import type { BookingInfo } from "../../features/site/bookTimeRules";
import type { PreviewBookings } from "../../features/site/bookTimePreview";
import { libraryLook } from "../lookGallery";
import { starterBookingSamples } from "./starterPages";

/** The website whose sample services and team suit what the shop does. */
const TRADE: Record<string, string> = { hair: "starter-salon", studio: "starter-workshop" };

/** The website's own services and team while it has some (a salon starter shows haircuts whatever the shop answered), else the trade's. */
export function tradeSamples(sells?: string | null, starter?: string | null): PreviewBookings | undefined {
  for (const id of [starter, sells && TRADE[sells]]) {
    const look = id ? libraryLook(id) : undefined;
    if (!look) continue;
    const { starterServices: services, starterTeam: staff } = starterBookingSamples(look);
    if (services.length) return { services, staff };
  }
  return undefined;
}

/** The parts of the server's answer worth showing: an empty list keeps the samples, so a part never vanishes while designed. */
export function ownBookings(info: BookingInfo | null | undefined, samples?: PreviewBookings): PreviewBookings | undefined {
  if (!info?.on || !info.services?.length) return samples;
  return {
    services: info.services,
    ...(info.staff?.length ? { staff: info.staff } : samples?.staff ? { staff: samples.staff } : {}),
    ...(info.hours?.some(day => day.length) ? { hours: info.hours } : {}),
    ...(info.reviews?.length ? { reviews: info.reviews } : {}),
    ...(info.cancelHours !== undefined ? { cancelHours: info.cancelHours } : {}),
  };
}

export function useDesignerBookings(sells: string | null | undefined, live: boolean, starter?: string | null): PreviewBookings | undefined {
  const [info, setInfo] = useState<BookingInfo | null>(null);
  useEffect(() => {
    if (!live) { setInfo(null); return; }
    let gone = false;
    // Not reachable (offline, or a shop still being set up): the samples stay.
    void import("../../features/site/bookTimeAsk").then(m => m.askBooking("bookingInfo")).then(answer => { if (!gone) setInfo(answer as BookingInfo); }).catch(() => {});
    return () => { gone = true; };
  }, [live]);
  return useMemo(() => ownBookings(info, tradeSamples(sells, starter)), [info, sells, starter]);
}
