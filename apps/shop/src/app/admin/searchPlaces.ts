// The rest of what Google can list, for Marketing › Search and the Helper: collections, services and events. Each comes
// from the page that owns it, and only while shoppers can open it. A part that can't be read is left out: the check of
// everything else still stands.
import type { OtherPlaces } from "../../shared/searchCheck";
import { liveSectionPages } from "../../shared/sectionPages";
import { shopCollections } from "../features/site/categoryMembership.mjs";
import { readBookingSetup } from "./bookingsApi";
import { eventsAdmin, type AdminEvent } from "./eventsApi";

export async function readSearchPlaces(settings: any): Promise<OtherPlaces> {
  const live = liveSectionPages(settings, Date.now());
  const [services, events] = await Promise.all([
    live.includes("book") ? readBookingSetup().then((r) => r.services, () => []) : [],
    live.includes("events") ? eventsAdmin<{ events?: AdminEvent[] }>("list").then((r) => r.events || [], () => []) : [],
  ]);
  return { collections: settings?.shopKind === "services" ? [] : shopCollections(settings?.collections), services, events };
}
