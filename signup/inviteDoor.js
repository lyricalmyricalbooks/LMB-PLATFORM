// A shop's invite link, /from/<shopId> (Refer a shop, 24 December 2026): short enough to say out loud or put on a card.
// It only sends the visitor on to sign-up (/join/?from=<shopId>), which asks who that is; a link that can't be a shop's
// goes to sign-up without it, never to an error.
import { SHOP_ID } from "../services/billing/referralOffer.js";

export function inviteDoor({ method = "GET", path = "" } = {}) {
  if (method !== "GET" && method !== "HEAD") return { status: 405, body: { ok: false, message: "Open the link in a browser." } };
  const shopId = path.replace(/^\/from\/?/, "").replace(/\/$/, "").toLowerCase();
  return { status: 302, headers: { Location: SHOP_ID.test(shopId) ? `/join/?from=${shopId}` : "/join/", "Cache-Control": "no-store" }, body: "" };
}
