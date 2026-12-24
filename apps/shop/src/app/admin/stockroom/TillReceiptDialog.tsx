// Fair till › Email a receipt: the buyer types (or says) their address, and the shop sends what the till just sold.
import { useState } from "react";
import toast from "react-hot-toast";
import { restoredUser } from "../../../lib/authSession";
import { functionFetch } from "../../lib/functionsBase";
import { plainError } from "../plainError";
import { Dialog, PrimaryButton, SecondaryButton, TextField } from "../riso/components";

export type TillReceiptSale = { currency: string; total: number; tip: number; method: string; lines: { title: string; qty: number; amount: number }[]; /** The customer on the sale: fills the address in. */ email?: string };

export async function sendTillReceipt(email: string, sale: TillReceiptSale): Promise<void> {
  const token = await (await restoredUser())?.getIdToken();
  if (!token) throw new Error("Sign in again to send receipts.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: "tillReceipt", ...sale, email }),
  });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "The receipt didn't send.");
}

export function TillReceiptDialog({ sale, onClose }: { sale: TillReceiptSale; onClose: () => void }) {
  const [email, setEmail] = useState(sale.email || "");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await sendTillReceipt(email.trim(), sale);
      toast.success(`Receipt sent to ${email.trim()}`);
      onClose();
    } catch (err) {
      toast.error(plainError(err, "The receipt didn't send"));
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title="Email a receipt" description="It lists what you just sold. The address isn't added to any mailing list.">
      <form onSubmit={(e) => { e.preventDefault(); if (email.trim()) void send(); }} style={{ display: "grid", gap: 16 }}>
        <TextField label="Buyer's email" type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <SecondaryButton type="button" onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={busy || !email.trim()}>{busy ? "Sending…" : "Send receipt"}</PrimaryButton>
        </div>
      </form>
    </Dialog>
  );
}
