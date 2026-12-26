// The activity log in plain words: which part of the shop a line is about, what it says, and its day. Lines are written by
// auditLog.record, the server and Colophon's own tools, some of them years old, so an unknown kind still reads well. Pure.

import { addDays } from "../lib/shopDay";
import { shopCalendarDay, shopTimeZone } from "../../shared/shopTimeZone";

export type ActivityPart = "products" | "orders" | "customers" | "discounts" | "shipping" | "stock" | "settings" | "safety" | "other";
export const PART_NAMES: Record<ActivityPart, string> = {
  products: "Products", orders: "Orders", customers: "Customers", discounts: "Discounts", shipping: "Shipping", stock: "Stock", settings: "Settings", safety: "Safety", other: "Other",
};
const PARTS: Record<string, ActivityPart> = {
  catalog: "products", table_edit: "products", quick_edit: "products", photos: "products", orders: "orders", customers: "customers", giftCards: "customers", newsletter: "customers",
  campaigns: "discounts", shipping: "shipping", inventory: "stock", settings: "settings", payments: "settings", notifications: "settings", security: "safety", privacy: "safety", export: "safety", restore: "safety", support: "safety",
};
/** The page a part's lines are about; none where no single page fits. */
export const PART_PAGE: Partial<Record<ActivityPart, string>> = {
  products: "catalog", orders: "orders", customers: "customers", discounts: "discounts", shipping: "settings/shipping", stock: "inventory", settings: "settings/general",
};

const SETTING_WORDS: Record<string, string> = {
  info: "shop name and contact", location: "address", taxes: "sales tax", payments: "payments", design: "website design", policies: "policies", maintenance: "shop status", social: "social accounts",
  localization: "currency and time zone", domain: "web address", stockHolds: "stock holds", digitalDownloads: "downloads", checkoutQuestions: "checkout questions", customerAccounts: "customer accounts", seo: "search listing", countryPrices: "prices by country",
};
const settingWords = (key: string) => SETTING_WORDS[key] || key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

export function activityWords(log: any): string {
  const said = String(log?.message || "").trim();
  if (!said) return log?.type === "restore" ? `Brought back a backup${log.day ? ` from ${log.day}` : ""}` : "A change was made";
  const settings = /^Updated settings: (.+)$/.exec(said);
  if (settings) return `Changed settings: ${settings[1].split(",").map((k) => settingWords(k.trim())).join(", ")}`;
  if (/^Assigned \d+ books to shipping profile: /.test(said)) return said.replace(/ books to shipping profile: .*$/, " books to a shipping profile");
  return said.replace(/^(Created|Updated|Deleted) campaign: /, "$1 discount: ");
}

export const activityPart = (log: any): ActivityPart => PARTS[String(log?.type || "")] || "other";

export function activityDay(at: Date | null, now = new Date()): string {
  if (!at) return "Earlier";
  // Days turn over at the shop's midnight, not this computer's.
  const zone = shopTimeZone(), day = shopCalendarDay(at, zone), today = shopCalendarDay(now, zone);
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  return at.toLocaleDateString("en-CA", { timeZone: zone, weekday: "long", month: "long", day: "numeric", ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) });
}

export type ActivityLine = { id: string; part: ActivityPart; words: string; at: Date | null; by: string };
/** The lines under their day, newest first as they came. */
export function activityDays(logs: any[], now = new Date()): { day: string; lines: ActivityLine[] }[] {
  const out: { day: string; lines: ActivityLine[] }[] = [];
  logs.forEach((log, i) => {
    const d = new Date(log?.createdAt);
    const at = Number.isNaN(d.getTime()) ? null : d;
    const day = activityDay(at, now);
    if (out[out.length - 1]?.day !== day) out.push({ day, lines: [] });
    out[out.length - 1].lines.push({ id: String(log?.id || i), part: activityPart(log), words: activityWords(log), at, by: String(log?.actor || log?.by || "") });
  });
  return out;
}
