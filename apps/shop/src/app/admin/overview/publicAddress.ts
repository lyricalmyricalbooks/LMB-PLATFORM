import { shopProfile } from "../../../lib/shopProfile";

/** The made-up address a new shop's settings start with. Never the shop's own. */
const MADE_UP = "yourpress.example";

/** The shop's own web address (`press.com`), or "" while it has none. */
export function ownDomain(settings: any): string {
  const host = String(settings?.domain?.custom || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return host === MADE_UP ? "" : host;
}

/**
 * The shop's public address: the press's own web address once it's connected, else the free one the shop came with.
 * Its own small file so the admin shell (the Shop open menu's Copy shop link) can use it without Home's card styles.
 */
export function publicAddress(settings: any, siteUrl: string = shopProfile.siteUrl): string {
  const custom = ownDomain(settings);
  return custom ? `https://${custom}` : siteUrl;
}
