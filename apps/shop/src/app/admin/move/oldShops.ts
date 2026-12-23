// The bring-over page's exact clicks for getting files out of an old shop (Julian, 23 December 2026: this page alone
// may name them, in words only, so an owner gets the steps for the screen in front of them). Checked against each one's
// own help pages in December 2026. Everywhere else the rule stands: shop-facing words never name another shop system.

export type OldShopId = "shopify" | "squarespace" | "etsy" | "wix" | "other";
export interface OldShopSteps { id: OldShopId; name: string; steps: { part: string; clicks: string }[] }

export const OLD_SHOPS: readonly OldShopSteps[] = [
  { id: "shopify", name: "Shopify", steps: [
    { part: "Products", clicks: "Products, then Export, All products" },
    { part: "Customers", clicks: "Customers, then Export, All customers" },
    { part: "Past orders", clicks: "Orders, then Export. More than 50 come by email" },
  ] },
  { id: "squarespace", name: "Squarespace", steps: [
    { part: "Products", clicks: "Products & Services, Products, then Export all" },
    { part: "Customers", clicks: "Contacts, then Export all contacts" },
    { part: "Past orders", clicks: "Orders, then Download CSV" },
  ] },
  { id: "etsy", name: "Etsy", steps: [
    { part: "Products", clicks: "Shop Manager, Settings, Options, Download Data, then Download CSV" },
    { part: "Past orders", clicks: "The same page, under Orders. Buyers come with them" },
  ] },
  { id: "wix", name: "Wix", steps: [
    { part: "Products", clicks: "Products, tick them all, More Actions, then Export" },
    { part: "Customers", clicks: "Contacts, Import / Export, then Export" },
    { part: "Past orders", clicks: "Orders, tick them all, then Export" },
  ] },
  { id: "other", name: "Something else", steps: [
    { part: "Products", clicks: "Your product page, then look for Export or Download" },
    { part: "Customers", clicks: "The same on your customer or contact page" },
    { part: "Past orders", clicks: "The same on your orders page" },
  ] },
];

export const oldShop = (id: string | undefined): OldShopSteps => OLD_SHOPS.find((s) => s.id === id) ?? OLD_SHOPS[0];

/** Which one an address belongs to when the address itself says so, "" when it doesn't. */
export function oldShopOf(address: string): OldShopId | "" {
  const host = address.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "");
  if (/(^|\.)etsy\.com$/.test(host)) return "etsy";
  if (/\.myshopify\.com$/.test(host)) return "shopify";
  if (/\.squarespace\.com$/.test(host)) return "squarespace";
  if (/\.wixsite\.com$/.test(host)) return "wix";
  return "";
}
