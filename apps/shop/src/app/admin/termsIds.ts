// Names for agreeing to Colophon's terms (termsAgreement.ts), in a file of their own so the pure setup guide
// (firstWeek.ts) can use them without the sign-in and billing code.

/** Ready to sell's check, and the page id that opens the agreement (Dashboard turns it into the dialog). */
export const TERMS_CHECK = "colophon-terms";
export const AGREE_TERMS_TAB = "agree-terms";

/** Said on the window once the owner agrees, so every Ready to sell list on screen reads its checks again. */
export const TERMS_AGREED_EVENT = "colophon:terms-agreed";
