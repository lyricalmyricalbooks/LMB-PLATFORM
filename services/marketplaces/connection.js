// The shop's own connection, borrowed from the social service one call at a time (Channels connects and disconnects it,
// and its tokens never leave services/social), with a company's refusal turned into the engine's.
import { SocialApiError } from "../social/networks.js";
import { SocialError } from "../social/social.js";
import { MarketError } from "./errors.js";

export const placeCalls = (social, network) => async (row, job) => {
  try {
    return await social.withTokens(row, network, async (tokens, client, conn) => {
      const call = async (path, options) => {
        try { return await client.api(tokens, path, options); } catch (err) {
          // A lost connection goes up as it is, so the social service can write it down.
          if (err instanceof SocialApiError && !err.lost) throw new MarketError(err.status, null, err.message);
          throw err;
        }
      };
      return job({ call, conn });
    });
  } catch (err) {
    if (err instanceof SocialApiError) throw new MarketError(err.status, err.lost ? "lost" : null, err.message, { lost: err.lost });
    if (err instanceof SocialError) throw new MarketError(err.status, err.code === "lost" ? "lost" : "connect", "", { lost: err.code === "lost" });
    throw err;
  }
};
