import { cleanReferralCode } from "../../shared/referrals";

// A friend's share link (?ref=REF-XXXXXX) keeps its code on this device for 30 days, so the saving is still there when
// the shopper comes back to buy. The server decides whether it counts (functions/tellFriend.js).
const KEY = "friend_link";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/** Keeps the code in a page's address. Answers true when there was one. */
export function rememberFriendLink(search: string, now = Date.now()): boolean {
  const code = cleanReferralCode(new URLSearchParams(search).get("ref"));
  if (!code) return false;
  try { window.localStorage.setItem(KEY, JSON.stringify({ code, at: now })); } catch { /* private window: the saving is lost, the shop still works */ }
  return true;
}

/** The kept code, or "" when there is none or it is older than 30 days. */
export function friendCode(now = Date.now()): string {
  try {
    // Read here too: a part of the page can ask before the app has looked at the address.
    rememberFriendLink(window.location.search, now);
    const kept = JSON.parse(window.localStorage.getItem(KEY) || "null");
    return kept && now - Number(kept.at) < KEEP_MS ? cleanReferralCode(kept.code) : "";
  } catch {
    return "";
  }
}
