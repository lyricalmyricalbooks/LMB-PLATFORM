// Asks the server something about the signed-in customer's own account. Null when nobody is signed in or it failed: every
// caller carries on without it, so an account never gets in the way of shopping or paying.
import { restoredUser } from "../../lib/authSession";
import { functionFetch } from "./functionsBase";

export async function customerAsk(body: { action: string; [key: string]: unknown }): Promise<any> {
  try {
    const token = await (await restoredUser().catch(() => null))?.getIdToken();
    if (!token) return null;
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
    });
    return response.ok ? await response.json() : null;
  } catch { return null; }
}
