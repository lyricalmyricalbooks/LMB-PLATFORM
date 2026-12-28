// Lightweight bridge between the main admin app and the Shop Designer.
// Never imports api.ts so admin pages can depend on it without import cycles.
import { footerLinkGroups } from "../features/site/footerNavigation";
import { studioHash, type StudioLocation } from "../lib/studioLocation";

export type StudioReturn = {
  location: StudioLocation;
  label: string;
};

export type FeatureBridgeId =
  | "bookings"
  | "events"
  | "classes"
  | "giving"
  | "memberships"
  | "rentals"
  | "sets";

export type WebsiteVisibility = {
  featureId: FeatureBridgeId;
  pageLabel: string;
  templateId: string;
  live: boolean;
  inHeader: boolean;
  inFooter: boolean;
  hasDraftChanges: boolean;
  tone: "ok" | "warn" | "info";
  headline: string;
  detail: string;
  actionLabel: string;
  target: StudioLocation;
};

/** Opens the Shop Designer directly at `location` via the admin hash router. */
export function openInDesigner(location: StudioLocation): void {
  window.location.hash = studioHash(location);
}

type FeatureMeta = {
  pageLabel: string;
  templateId: string;
  path: string;
  liveKey: string;
  hideHeaderKey?: string;
  headerPiece?: string;
  noun: string;
};

const FEATURE_META: Record<FeatureBridgeId, FeatureMeta> = {
  bookings: { pageLabel: "Book a time", templateId: "bookingsPage", path: "/book", liveKey: "bookingsLive", hideHeaderKey: "hideHeaderBookings", noun: "service" },
  events: { pageLabel: "Events", templateId: "eventsPage", path: "/events", liveKey: "eventsLive", hideHeaderKey: "hideHeaderEvents", noun: "event" },
  classes: { pageLabel: "Classes", templateId: "classesPage", path: "/classes", liveKey: "classesLive", hideHeaderKey: "hideHeaderClasses", noun: "class" },
  giving: { pageLabel: "Support", templateId: "supportPage", path: "/support", liveKey: "givingLive", hideHeaderKey: "hideHeaderSupport", noun: "giving option" },
  memberships: { pageLabel: "Memberships", templateId: "membershipPage", path: "/membership", liveKey: "membershipsLive", noun: "plan" },
  rentals: { pageLabel: "Rentals", templateId: "rentalsPage", path: "/rentals", liveKey: "rentalsLive", noun: "item" },
  sets: { pageLabel: "Pick a set", templateId: "setsPage", path: "/sets", liveKey: "setsLive", noun: "offer" },
};

function stableJson(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
}

function customHeaderHasPath(design: any, path: string): boolean {
  const nav = design?.menus?.header;
  if (!Array.isArray(nav)) return false;
  const target = path.toLowerCase();
  const has = (items: any[]): boolean => items.some(item => {
    if (!item || item.hidden) return false;
    const val = String(item.value || "").toLowerCase();
    if (val === target || val.startsWith(`${target}?`) || val.startsWith(`${target}#`)) return true;
    return Array.isArray(item.children) && has(item.children);
  });
  return has(nav);
}

function footerHasPath(settings: any, path: string): boolean {
  try {
    const groups = footerLinkGroups(settings, []);
    const target = path.toLowerCase();
    return groups.some(g => g.items.some(item => {
      const val = String(item.value || "").toLowerCase();
      return val === target || val.startsWith(`${target}?`) || val.startsWith(`${target}#`);
    }));
  } catch {
    return false;
  }
}

/** Summarises whether a feature page is live, linked in the header/footer, and whether unpublished designer changes exist. */
export function websiteVisibility(featureId: FeatureBridgeId, settings: any): WebsiteVisibility {
  const meta = FEATURE_META[featureId];
  const design = settings?.design || {};
  const draftDesign = settings?.draftDesign;
  const live = settings?.[meta.liveKey] === true;
  const autoHeader = Boolean(meta.hideHeaderKey && live && design?.[meta.hideHeaderKey] !== true);
  const inHeader = autoHeader || customHeaderHasPath(design, meta.path);
  const inFooter = footerHasPath({ ...settings, design }, meta.path);
  const hasDraftChanges = Boolean(
    draftDesign && stableJson(draftDesign[meta.templateId]) !== stableJson(design[meta.templateId]),
  );

  let tone: WebsiteVisibility["tone"] = "ok";
  let headline = `Live in your website`;
  let detail = `${meta.pageLabel} is linked in your shop and ready for visitors.`;
  let actionLabel = "Design this page";

  if (!live) {
    tone = "info";
    headline = "Hidden from shoppers until ready";
    detail = `You can design the ${meta.pageLabel} page now. It appears to shoppers once you add your first ${meta.noun}.`;
    actionLabel = "Design ahead";
  } else if (!inHeader && !inFooter) {
    tone = "warn";
    headline = "Not linked in your menu or footer";
    detail = `Your ${meta.pageLabel} page is live, but your header and footer hide the link.`;
    actionLabel = "Show it in the designer";
  } else if (hasDraftChanges) {
    tone = "warn";
    headline = "Unpublished changes waiting";
    detail = `Your draft edits to ${meta.pageLabel} are saved in the designer and not live yet.`;
    actionLabel = "Review in designer";
  } else if (inHeader && inFooter) {
    tone = "ok";
    headline = "Live in your header and footer";
    detail = `Shoppers can reach ${meta.pageLabel} from both your menu and footer.`;
  } else if (inHeader) {
    tone = "ok";
    headline = "Live in your header menu";
    detail = `Shoppers can reach ${meta.pageLabel} from your top menu.`;
  } else {
    tone = "ok";
    headline = "Live in your footer";
    detail = `Shoppers can reach ${meta.pageLabel} from the bottom of your site.`;
  }

  return {
    featureId,
    pageLabel: meta.pageLabel,
    templateId: meta.templateId,
    live,
    inHeader,
    inFooter,
    hasDraftChanges,
    tone,
    headline,
    detail,
    actionLabel,
    target: { templateId: meta.templateId, leftTab: "sections" },
  };
}
