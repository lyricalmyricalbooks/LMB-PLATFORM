// What the drivers behind the social service share (meta.js, pinterest.js): the shop's own connection from Channels, one
// call at a time, with a company's refusal turned into the engine's. The tokens stay in services/social.
import { AdPlaceError } from "./ads.js";
import { SocialApiError } from "../social/networks.js";
import { SocialError } from "../social/social.js";

/**
 * `withPlace(row, job)`: runs `job({ call, conn })`, where `call(path, options)` is one request as the shop.
 * `noRights(err)`: the company saying the shop never agreed to ads, against any other refusal.
 */
export const placeCalls = (social, place, { network = place, noRights = () => false } = {}) => async (row, job) => {
  try {
    return await social.withTokens(row, network, (tokens, client, conn) => job({ conn, call: (path, options) => client.api(tokens, path, options) }));
  } catch (err) {
    if (err instanceof SocialApiError) throw new AdPlaceError(place, err.status, err.message, { lost: err.lost, code: !err.lost && noRights(err) ? "connect" : null });
    if (err instanceof SocialError) throw new AdPlaceError(place, err.status, err.message, err.code === "lost" ? { lost: true } : { code: "connect" });
    throw err;
  }
};

/** A driver's `ready`: what the shop still has to do is an answer, not a failure. */
export const answering = (ready) => async (row) => {
  try { return await ready(row); } catch (err) {
    if (err instanceof AdPlaceError && err.code) return { state: err.code };
    throw err;
  }
};
/** Every product line an ad shows, once. */
export const itemIdsOf = (ad) => [...new Set(ad.products.flatMap((p) => p.itemIds))];
