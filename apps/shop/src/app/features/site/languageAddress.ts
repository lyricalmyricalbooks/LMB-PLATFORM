// The language part of the address (/es/products/…), read once as the page opens. Kept apart from siteLanguage.ts, which
// carries the shop's words, so small helpers that only need the address stay small.
import { isShopLanguage, type ShopLanguage } from "../../../shared/shopLanguages";

/** The build's own folder ("" at the root of a site, "/shop" under one). */
export const BASE = (import.meta.env?.BASE_URL || "/").replace(/\/$/, "");

/** An address taken apart: its language, and the page without it. The admin has no other languages. */
export function splitLanguage(pathname: string, base = BASE): { lang: ShopLanguage | null; rest: string } {
  const page = base && pathname.startsWith(base) ? pathname.slice(base.length) || "/" : pathname || "/";
  const m = /^\/([a-z]{2})(\/.*)?$/.exec(page);
  if (!m || !isShopLanguage(m[1]) || /^\/admin(\/|$)/.test(m[2] || "")) return { lang: null, rest: page };
  return { lang: m[1], rest: m[2] || "/" };
}

export const ADDRESS_LANGUAGE: ShopLanguage | null = typeof window === "undefined" || !window.location ? null : splitLanguage(window.location.pathname).lang;
/** What the router treats as the top of the site, without a last slash. */
export const ROUTER_BASENAME = `${BASE}${ADDRESS_LANGUAGE ? `/${ADDRESS_LANGUAGE}` : ""}`;
/** The same with its slash, for writing a page's full address. Files (icons, the feed) stay under import.meta.env.BASE_URL. */
export const PAGES_BASE = `${ROUTER_BASENAME}/`;

/** A drawn link's address as the router wants it, without the part it adds itself (such as /fr). Empty for a link that leaves these pages. */
export function routerPath(href: string, base: string = ROUTER_BASENAME): string {
  const path = !base ? href : href === base ? "/" : href.startsWith(`${base}/`) ? href.slice(base.length) : "";
  return /^\/(?!\/)/.test(path) ? path : "";
}
