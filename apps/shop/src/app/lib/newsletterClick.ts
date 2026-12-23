import { functionFetch } from "./functionsBase";
import { inEditorPreview } from "./trackingGuard";
import { looksAutomated } from "./ownerDevice";

/**
 * A page opened from a newsletter's link (functions/newsletterResults.js): tells the server once, then takes the code out
 * of the address so a copied or shared link doesn't carry it. Nothing is kept on the device.
 */
export function noteNewsletterClick(location: Pick<Location, "href"> = window.location): boolean {
  const url = new URL(location.href);
  const reader = url.searchParams.get("nl");
  if (!reader) return false;
  const issue = url.searchParams.get("utm_campaign") || "";
  url.searchParams.delete("nl");
  window.history.replaceState(window.history.state, "", url.toString());
  if (!/^[\w-]+\.[a-f0-9]{32}\.\w{1,3}$/.test(reader) || !issue || inEditorPreview() || looksAutomated()) return false;
  void functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "newsletterClick", issue, reader }),
  }).catch(() => { /* the page works the same without it */ });
  return true;
}
