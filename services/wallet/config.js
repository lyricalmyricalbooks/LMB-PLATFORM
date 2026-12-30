// Google Wallet's settings (shop card, step 4, 30 December 2026), from the platform's own environment only. There is no
// key: the platform signs as its own wallet account through Google (google.js), the way email does. **Off unless
// GOOGLE_WALLET is "on"** and the issuer number is there; until then no shop shows the Google Wallet button.
//
//   GOOGLE_WALLET           "on" lets customers add their shop card to Google Wallet
//   GOOGLE_WALLET_ISSUER    Colophon's issuer number from the Google Pay & Wallet console (digits)
//   GOOGLE_WALLET_ACCOUNT   the account allowed to make cards (default platform-wallet@<PLATFORM_PROJECT>)
const text = (value) => (typeof value === "string" ? value.trim() : "");

export const WALLET_ACCOUNT_NAME = "platform-wallet";

export function readWalletConfig(env = {}) {
  const issuer = text(env.GOOGLE_WALLET_ISSUER), project = text(env.PLATFORM_PROJECT);
  const account = text(env.GOOGLE_WALLET_ACCOUNT) || (project ? `${WALLET_ACCOUNT_NAME}@${project}.iam.gserviceaccount.com` : "");
  if (issuer && !/^\d{8,24}$/.test(issuer)) throw new Error("GOOGLE_WALLET_ISSUER must be the issuer number, digits only");
  if (account && !/^[^@\s]+@[^@\s]+\.iam\.gserviceaccount\.com$/.test(account)) throw new Error("GOOGLE_WALLET_ACCOUNT must be a Google service account");
  return Object.freeze({ on: text(env.GOOGLE_WALLET).toLowerCase() === "on" && Boolean(issuer && account), issuer, account });
}

/** The Launch page's line (control-room/platformControls.js): a setting, not a secret. */
export const WALLET_SETTING = Object.freeze({ env: "GOOGLE_WALLET", value: "on" });
