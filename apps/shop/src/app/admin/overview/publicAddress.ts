import { shopProfile } from "../../../lib/shopProfile";

/**
 * The shop's public address: the press's own web address once it's connected, else the free one the shop came with.
 * Its own small file so the admin shell (the Shop open menu's Copy shop link) can use it without Home's card styles.
 */
export function publicAddress(settings: any, siteUrl: string = shopProfile.siteUrl): string {
  const custom = String(settings?.domain?.custom || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return custom ? `https://${custom}` : siteUrl;
}
