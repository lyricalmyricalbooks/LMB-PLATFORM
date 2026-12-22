// Where a shop's published files are in the shared bucket. Apart from shopSite.js, which builds them, so the platform's
// server (whose image has no apps/) can look at them too (services/release-runner/drawing.js).

/** The shop's folder of published files in the shared bucket. */
export const siteFolder = (shopId) => `shops/${shopId}/site/`;

/** The catalogue file shoppers' pages read (apps/shop/src/app/features/site/storefrontDataFile.ts). */
export const CATALOGUE_FILE = "storefront-data.json";
