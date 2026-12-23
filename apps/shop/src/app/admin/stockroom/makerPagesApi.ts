// The owner's side of makers' private pages (functions/makerPages.js). Owner only: the server refuses staff. The admin
// fixture swaps these calls.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type MakerPageLink = { key: string; url: string; payday: string };

async function post(body: Record<string, unknown>): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop's owner.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "makerPages", ...body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || "That didn't save. Please try again."), { code: data.code });
  return data;
}

export const makerPagesApi = {
  list: async (): Promise<MakerPageLink[]> => (await post({ op: "list" })).pages || [],
  /** Opens the page, or gives an open one a new link (the old one stops working). */
  open: async (name: string): Promise<MakerPageLink> => (await post({ op: "open", name })).page,
  payday: async (name: string, payday: string): Promise<void> => { await post({ op: "payday", name, payday }); },
  close: async (name: string): Promise<void> => { await post({ op: "close", name }); },
};
