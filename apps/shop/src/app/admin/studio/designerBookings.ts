// What the booking parts show while a website is being designed (24 December 2026): the shop's own services, people, hours and
// reviews once it takes bookings, and until then samples from its own trade (a salon sees cuts and colour, not a studio visit).
// It rides along in the preview's settings as `previewBookings`, which only bookTimePreview.ts reads: nothing is saved, and
// shoppers always get the real list from the bookings server.
// While the shop has fewer than four services of its own the samples fill the rest, marked Sample, in the designer only
// (28 December 2026, the services side of standInProducts.ts): "See it as a shopper" and Publish get the shop's own.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BookingService, BookingSettings } from "../../../shared/bookingTimes";
import type { BookingInfo, BookingServiceView } from "../../features/site/bookTimeRules";
import { SAMPLE_SERVICES, SAMPLE_STAFF, type PreviewBookings } from "../../features/site/bookTimePreview";
import { readBookingSetup } from "../bookingsApi";
import { libraryLook } from "../lookGallery";
import { ENOUGH_OF_THEIR_OWN } from "./standInProducts";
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

export type SampleService = Pick<BookingServiceView, "id" | "name" | "group" | "minutes" | "places" | "photo">;
export type DesignerBookings = {
  /** What the page being designed shows, and what shoppers get. */ stage?: PreviewBookings; shopper?: PreviewBookings;
  /** The samples standing in on the page now, and how many there would be if they weren't hidden. */
  services: SampleService[]; people: string[]; waiting: number; waitingPeople: number;
  /** How many services the shop has. */ own: number;
};
type Setup = { services: BookingService[]; settings: BookingSettings };

/** `setup` is null until the shop's own services are read: nothing is called a sample before that. Pure. */
export function standInBookings({ setup, info, live, trade, hidden, opened }: {
  setup: Setup | null; info: BookingInfo | null; /** Shoppers can book. */ live: boolean; trade?: PreviewBookings; /** The owner hid the samples. */ hidden: boolean;
  /** Shoppers could book at some time. */ opened?: boolean;
}): DesignerBookings {
  if (!setup) { const shown = ownBookings(info, trade); return { stage: shown, shopper: shown, services: [], people: [], waiting: 0, waitingPeople: 0, own: 0 }; }
  // The website's own answer when it has one (with tax and people's prices), else what the admin keeps.
  const own = (live && info?.on && info.services?.length ? info.services : setup.services.filter(s => s.active !== false)) as BookingServiceView[];
  const left = own.length >= ENOUGH_OF_THEIR_OWN ? [] : [...(trade?.services ?? SAMPLE_SERVICES)];
  // Each of the shop's own takes the place of one sample, from its own group first.
  if (left.length) for (const service of own) {
    const same = left.findIndex(s => (s.group || "").toLowerCase() === (service.group || "").toLowerCase());
    left.splice(same < 0 ? 0 : same, 1);
  }
  const team = info?.on && info.staff?.length ? info.staff : null, people = team ? [] : trade?.staff ?? SAMPLE_STAFF;
  const real: PreviewBookings = {
    exact: true, services: own, staff: team ?? [],
    ...(info?.hours?.some(day => day.length) ? { hours: info.hours } : {}),
    ...(info?.cancelHours !== undefined ? { cancelHours: info.cancelHours } : {}),
  };
  const services = hidden ? [] : left, shownPeople = hidden ? [] : people;
  return {
    stage: { ...real, services: [...own, ...services], staff: team ?? shownPeople, ...(info?.reviews?.length ? { reviews: info.reviews } : {}) },
    shopper: { ...real, reviews: info?.reviews ?? [], ...(live && own.length ? {} : { off: true, ...(opened && own.length ? {} : { unopened: true }) }) },
    services, people: shownPeople.map(p => p.id), waiting: left.length, waitingPeople: people.length, own: own.length,
  };
}

/** `standIn` is the control room's switch; off, the samples show as they always did, unmarked and in the shopper's view too. */
export function useDesignerBookings({ sells, live, starter, standIn, hidden, opened }: {
  sells: string | null | undefined; live: boolean; starter?: string | null; standIn: boolean; hidden: boolean; opened?: boolean;
}): DesignerBookings & { settings: BookingSettings | null; reload: () => Promise<void> } {
  const [info, setInfo] = useState<BookingInfo | null>(null), [setup, setSetup] = useState<Setup | null>(null);
  const readInfo = useCallback(async () => {
    const answer = await import("../../features/site/bookTimeAsk").then(m => m.askBooking("bookingInfo"));
    return answer as BookingInfo;
  }, []);
  useEffect(() => {
    if (!live) { setInfo(null); return; }
    let gone = false;
    // Not reachable (offline, or a shop still being set up): the samples stay.
    void readInfo().then(answer => { if (!gone) setInfo(answer); }).catch(() => {});
    return () => { gone = true; };
  }, [live, readInfo]);
  useEffect(() => {
    if (!standIn) { setSetup(null); return; }
    let gone = false;
    void readBookingSetup().then(answer => { if (!gone) setSetup(answer); }).catch(() => {});
    return () => { gone = true; };
  }, [standIn]);
  /** After a service was added or taken out again. */
  const reload = useCallback(async () => {
    const [next, answer] = await Promise.all([readBookingSetup().catch(() => null), live ? readInfo().catch(() => null) : null]);
    if (next) setSetup(next);
    setInfo(answer);
  }, [live, readInfo]);
  const shown = useMemo(() => standInBookings({ setup, info, live, trade: tradeSamples(sells, starter), hidden, opened }), [setup, info, live, sells, starter, hidden, opened]);
  return useMemo(() => ({ ...shown, settings: setup?.settings ?? null, reload }), [shown, setup, reload]);
}

/** The website has a part with services or the team in it. */
export const showsBookings = (design: any): boolean => /"type":"(ServiceMenu|BookTime|BookingTeam)Section"/.test(JSON.stringify(design ?? {}));

/**
 * What Publish says about a price list and a team: which samples shoppers won't see, and that the shop's own services stay
 * hidden while online booking is off (also once it has enough of its own for no sample to be left). Null: nothing to say.
 */
export function publishServices(b: Pick<DesignerBookings, "services" | "people" | "waiting" | "waitingPeople" | "own">, design: any, live: boolean) {
  if (!showsBookings(design)) return null;
  const team = /"type":"BookingTeamSection"/.test(JSON.stringify(design));
  const people = team && b.people.length > 0, closed = !live;
  if (!b.waiting && !(team && b.waitingPeople) && !(closed && b.own)) return null;
  return { samples: (b.services.length ? "services" : people ? "people" : null) as "services" | "people" | null, own: b.own, closed };
}
