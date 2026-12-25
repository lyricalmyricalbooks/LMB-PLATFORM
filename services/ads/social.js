// What the drivers behind the social service share: the shop's own connection from Channels, one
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
/** The business account a shop chose in Channels, without our own letters in front ("snap:…"). */
export const businessOf = (conn) => {
  const id = (conn.places ?? []).find((p) => p.kind === "business")?.id ?? "";
  return id.slice(id.indexOf(":") + 1) || null;
};
/**
 * An ad's parts, one at a time: `part(key, find, make)` does nothing when the part was kept, looks for one a lost answer
 * left behind (`find`, an id or nothing; only on a later try), or makes it (`make`, its id), and saves it at once.
 */
export function partsOf(place, { have, keep, again }) {
  const done = { ...have };
  const part = async (key, find, make) => {
    if (done[key]) return done[key];
    const id = (again ? await find() : null) ?? (await make());
    if (!id) throw new AdPlaceError(place, 502, `no id came back for the ${key}`);
    done[key] = String(id);
    await keep({ [key]: done[key] });
    return done[key];
  };
  return { done, part };
}
