// Each service has a page of its own: /book/<slug> (search round 2, 22 December 2026). The server keeps the list in the
// public website settings (`settings/website.servicePages`, functions/bookings.js `tellWebsite`), so the front door, the
// sitemap and the page drawing know which exist, and the booking page works the same addresses out from it.

/** One service's address. `was`: the ones it had before a rename. `off`: switched off, kept so it comes back at the same address. */
export type ServicePage = { id: string; slug: string; was?: string[]; off?: true };

const MAX_SLUG = 60;
const MAX_WAS = 10;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** "Coupe d'été" → "coupe-d-ete". A name with no Latin letters or digits is "service". */
export const serviceSlug = (name: string): string =>
  String(name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").slice(0, MAX_SLUG).replace(/^-+|-+$/g, "") || "service";

/** The saved list, only its well-formed entries. */
export function savedServicePages(raw: unknown): ServicePage[] {
  return (Array.isArray(raw) ? raw : []).flatMap((p: any) => (p && typeof p.id === "string" && p.id && typeof p.slug === "string" && SLUG.test(p.slug)
    ? [{ id: p.id, slug: p.slug, ...(Array.isArray(p.was) && p.was.length ? { was: p.was.filter((w: unknown) => typeof w === "string" && SLUG.test(w)) } : {}), ...(p.off === true ? { off: true as const } : {}) }]
    : []));
}

/**
 * Every service's address, from its name. One keeps the address it has until it is renamed, and then the old one is
 * remembered; two of the same name are told apart by a number. A service switched off is listed only if it had an
 * address before (its name was public then), and one that was deleted drops out.
 */
export function servicePages(services: readonly { id: string; name: string; active?: boolean }[], saved: unknown): ServicePage[] {
  const before = new Map(savedServicePages(saved).map((p) => [p.id, p]));
  const listed = services.filter((s) => s.active !== false || before.has(s.id));
  const keeps = (id: string, base: string) => {
    const had = before.get(id)?.slug;
    return had && (had === base || (had.startsWith(`${base}-`) && /^\d+$/.test(had.slice(base.length + 1)))) ? had : "";
  };
  const bases = listed.map((s) => serviceSlug(s.name));
  const taken = new Set(listed.map((s, i) => keeps(s.id, bases[i])).filter(Boolean));
  const next = listed.map((s, i) => {
    let slug = keeps(s.id, bases[i]);
    for (let n = 1; !slug; n++) {
      const tryOne = n === 1 ? bases[i] : `${bases[i]}-${n}`;
      if (!taken.has(tryOne)) slug = tryOne;
    }
    taken.add(slug);
    return { service: s, slug };
  });
  // An old address leads to one service: an address in use now wins, then the service that had it first in the list.
  const old = new Set<string>();
  return next.map(({ service, slug }) => {
    const had = before.get(service.id);
    const was = [...(had && had.slug !== slug ? [had.slug] : []), ...(had?.was || [])].filter((w) => !taken.has(w) && !old.has(w) && !!old.add(w)).slice(0, MAX_WAS);
    return { id: service.id, slug, ...(was.length ? { was } : {}), ...(service.active === false ? { off: true as const } : {}) };
  });
}

/** The addresses open to anyone right now: none while bookings are off. */
export function liveServicePages(settings: Record<string, unknown> | null | undefined): ServicePage[] {
  return settings?.bookingsLive === true ? savedServicePages(settings.servicePages).filter((p) => !p.off) : [];
}

/** The page an address opens: its service, or the service that used to have it (`moved`: go to its `slug`). */
export function findServicePage(pages: readonly ServicePage[], slug: string): { page: ServicePage; moved: boolean } | null {
  const want = String(slug ?? "").toLowerCase();
  const page = pages.find((p) => !p.off && p.slug === want);
  if (page) return { page, moved: page.slug !== slug };
  const old = pages.find((p) => !p.off && p.was?.includes(want));
  return old ? { page: old, moved: true } : null;
}

export const servicePath = (slug: string): string => `/book/${slug}`;
