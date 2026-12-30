// Google Wallet's API, with no package and no key file (docs read 30 December 2026):
//
//   1. IAM signs as the wallet account (the server's own account may, server/deploy.js): POST …:signJwt { payload }
//   2. For the API: that signed token is swapped for one with the wallet scope. For the "Add" link: the signed token is
//      the link itself, https://pay.google.com/gp/v/save/<token>, naming a card that is already made.
//   3. POST/PATCH https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass (one per shop: its look) and
//      /loyaltyObject (one per customer).
//
// Google can't delete either, so a card someone asked to forget is emptied and marked inactive (index.js "forget").
import { IAM_SIGN_URL, OAUTH_TOKEN_URL, jsonOf } from "../email/gmail.js";

export const WALLET_API = "https://walletobjects.googleapis.com/walletobjects/v1";
export const WALLET_SCOPE = "https://www.googleapis.com/auth/wallet_object.issuer";
export const SAVE_URL = "https://pay.google.com/gp/v/save/";
const EARLY_MS = 60_000, TIMEOUT_MS = 15_000;

export class WalletError extends Error {
  constructor(what, status, answer) {
    super(`Google Wallet refused ${what} (${status}: ${String(answer?.error?.message ?? answer?.error_description ?? "no answer").slice(0, 200)})`);
    this.status = status;
    this.retryable = status === 429 || status >= 500;
    this.fromProvider = "google";
  }
}

export function walletClient({ fetch, token, account, now = () => Date.now() }) {
  let held = null; // { token, until }
  const post = (url, bearer, body, method = "POST") => fetch(url, { method, headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });

  async function sign(claims) {
    const response = await post(IAM_SIGN_URL(account), await token(), { payload: JSON.stringify({ iss: account, iat: Math.floor(now() / 1000), ...claims }) });
    const answer = await jsonOf(response);
    if (!response.ok || !answer.signedJwt) throw new WalletError("to sign", response.status, answer);
    return answer.signedJwt;
  }
  async function apiToken() {
    if (held && now() < held.until) return held.token;
    const assertion = await sign({ scope: WALLET_SCOPE, aud: OAUTH_TOKEN_URL, exp: Math.floor(now() / 1000) + 3600 });
    const response = await fetch(OAUTH_TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }).toString(), signal: AbortSignal.timeout(TIMEOUT_MS) });
    const answer = await jsonOf(response);
    if (!response.ok || !answer.access_token) throw new WalletError("the sign-in", response.status, answer);
    held = { token: answer.access_token, until: now() + (Number(answer.expires_in) || 3600) * 1000 - EARLY_MS };
    return held.token;
  }

  return {
    /** A message on a card, or on every card of a class, that also shows on the phone. False when Google has none by that id.
     *  Google shows at most three a day on one card, and refuses the next (a QuotaExceeded answer). */
    async say(kind, id, message) {
      const add = async () => post(`${WALLET_API}/${kind}/${encodeURIComponent(id)}/addMessage`, await apiToken(), { message: { ...message, messageType: "TEXT_AND_NOTIFY" } });
      let response = await add();
      // A card holds ten messages, and old ones stay until they are taken off: clear them and try once more.
      if (response.status === 400 && await this.change(kind, { id, messages: [], ...(kind === "loyaltyClass" ? { reviewStatus: "UNDER_REVIEW" } : {}) })) response = await add();
      if (response.status === 404) return false;
      if (!response.ok) throw new WalletError(`a message on the ${kind}`, response.status, await jsonOf(response));
      return true;
    },
    /** Change a class or card. False when Google has none by that id. */
    async change(kind, body) {
      const response = await post(`${WALLET_API}/${kind}/${encodeURIComponent(body.id)}`, await apiToken(), body, "PATCH");
      if (response.status === 404) return false;
      if (!response.ok) throw new WalletError(`a change to the ${kind}`, response.status, await jsonOf(response));
      return true;
    },
    /** Make it, or bring it up to date when it is there. Safe to ask twice. */
    async keep(kind, body) {
      const response = await post(`${WALLET_API}/${kind}`, await apiToken(), body);
      if (response.ok) return;
      if (response.status !== 409) throw new WalletError(`a new ${kind}`, response.status, await jsonOf(response));
      if (!(await this.change(kind, body))) throw new WalletError(`the ${kind}`, 404, null);
    },
    /** The address behind Google's own "Add to Google Wallet" button, for a card already made. */
    async saveLink({ id, classId }) {
      return SAVE_URL + await sign({ aud: "google", typ: "savetowallet", origins: [], payload: { loyaltyObjects: [{ id, classId }] } });
    },
  };
}
