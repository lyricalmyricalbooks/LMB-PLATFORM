// Addresses inside the shop for ordinary links: a product card, a button typed in Studio. Used by the sections and the wall.
import { ROUTER_BASENAME } from "./languageAddress";
import { slugify } from "./storeMenu";
import { productHref } from "../../lib/productHref";

/**
 * Links typed in Studio ("/page/news", "/?catalog=true") are paths within the shop,
 * which lives under a sub-path on GitHub Pages; a raw href would leave the site.
 */
export function siteHref(url: string | undefined | null): string | undefined {
  // No link set: no href at all, so the button/card renders the same but isn't a dead "#" jump to the top.
  if (!url || !String(url).trim()) return undefined;
  if (!url.startsWith("/") || url.startsWith("//")) return url;
  const base = ROUTER_BASENAME;
  return keepPreviewParam(base + url);
}

/** A product card's real address, so shoppers can open it in a new tab and search engines can follow it from the page. */
export function productCardHref(book: any): string | undefined {
  return book?.wrapped === true ? undefined : siteHref(productHref(book?.slug || slugify(book?.title || "")));
}

/**
 * A plain click on a product link stays in the shop's own navigation (`go`); a click with Ctrl, Cmd, Shift or the middle
 * button is left to the browser, which opens the product's address in a new tab or window.
 */
export function followInPage(e: { defaultPrevented: boolean; button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; preventDefault: () => void }, go: () => void) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go();
}

/** Site-relative links keep ?preview=true so a Studio preview never reloads into the live design. */
export function keepPreviewParam(href: string) {
  if (typeof window === "undefined" || new URLSearchParams(window.location.search).get("preview") !== "true") return href;
  try {
    const next = new URL(href, window.location.href);
    if (next.origin !== window.location.origin) return href;
    next.searchParams.set("preview", "true");
    return next.pathname + next.search + next.hash;
  } catch { return href; }
}
