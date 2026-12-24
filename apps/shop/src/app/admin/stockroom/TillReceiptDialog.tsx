// Fair till › Email a receipt: the buyer types (or says) their address, and the shop sends what the till just sold.
import { Initials } from "../riso/board";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { restoredUser } from "../../../lib/authSession";
import { functionFetch } from "../../lib/functionsBase";
import { plainError } from "../plainError";
import { looksLikeEmail } from "../PersonFinder";
import { findPeople, loadPeople, type Person } from "../peopleStore";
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
  // Someone who bought before: their address fills in from part of their name. With no signal, or for a fair helper, it is typed.
  const [people, setPeople] = useState<Person[]>([]);
  useEffect(() => { let live = true; loadPeople().then((p) => { if (live) setPeople(p); }, () => {}); return () => { live = false; }; }, []);
  const known = email.trim().length > 1 ? findPeople(people, email.trim()).filter((p) => p.email && p.email !== email.trim()).slice(0, 4) : [];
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
      <form onSubmit={(e) => { e.preventDefault(); if (looksLikeEmail(email)) void send(); }} style={{ display: "grid", gap: 16 }}>
        <TextField label="Buyer's email" inputMode="email" autoComplete="off" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} hint={people.length ? "Or part of their name, if they've bought before." : undefined} />
        {known.length > 0 && <div className="rp-pop-results" aria-label="Customers">{known.map((p) => <button key={p.key} type="button" className="rp-pop-result" onClick={() => setEmail(p.email)}><Initials name={p.name} size={36} /><span><strong>{p.name}</strong><small>{p.email}</small></span></button>)}</div>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <SecondaryButton type="button" onClick={onClose}>Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={busy || !looksLikeEmail(email)}>{busy ? "Sending…" : "Send receipt"}</PrimaryButton>
        </div>
      </form>
    </Dialog>
  );
}
