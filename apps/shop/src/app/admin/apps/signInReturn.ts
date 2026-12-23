// Back from a company's own sign-in ("Continue with Klaviyo"): the platform adds `appSignIn=<outcome>` and, after a yes, a
// one-use `appTicket` to the shop's own address (LMB-PLATFORM services/connectors/signIn.js).
const TICKET = /^[0-9a-f]{48}$/;

/** Where the company sends the owner back to: this app's page. */
export const returnAddress = (app: string) => `${window.location.origin}${window.location.pathname}#settings/apps/${app}`;

/** What came back, once: both words are taken off the address so a reload or a shared link can't repeat it. */
export function takeSignInReturn(): { ticket?: string; denied?: boolean } | null {
  const params = new URLSearchParams(window.location.search);
  const outcome = params.get("appSignIn");
  if (!outcome) return null;
  const ticket = params.get("appTicket") ?? "";
  params.delete("appSignIn");
  params.delete("appTicket");
  const rest = params.toString();
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  return outcome === "ok" && TICKET.test(ticket) ? { ticket } : { denied: outcome === "denied" };
}
