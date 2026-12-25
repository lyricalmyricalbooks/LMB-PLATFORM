import { PAGES_BASE } from "./languageAddress";
import { shopOrigin } from "../../lib/canonicalUrl";
import type { ShopSeo } from "../../lib/sectionSeo";
import { getCopy } from "./storeCopy";

/** Who the shop is, for what its Book a time and Events pages tell search engines. */
export function shopSeo(settings: any): ShopSeo {
  return {
    name: settings?.info?.name || getCopy(settings?.design, "siteName"),
    siteBase: new URL(PAGES_BASE, shopOrigin()).href,
    sells: settings?.sells,
    home: getCopy(settings?.design, "breadcrumbHome"),
  };
}
