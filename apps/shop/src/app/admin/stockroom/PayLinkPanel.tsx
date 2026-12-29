// The card pay link at the top of an open, unpaid invoice: its scan code, copying it, turning it off, or making one.
import { useEffect, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { useInvoiceLinks } from "../featuresApi";
import { PrimaryButton, SecondaryButton, useConfirm } from "../riso/components";
import { cardLinkOf, cardUrlOf } from "./cardLinkQueue";
import { cardLinkRefusal, cardPaidChange, invoiceCardPayApi, turnOffCardLinkChange } from "./invoiceCardPay";
import type { InvoiceRow } from "./invoiceMake";
import { saveBook, saveStep, type BookSaved, type InvoiceNotice } from "./invoiceParts";
import { addCardLink } from "./invoiceSend";
import { qrPicture } from "./qrCodesStore";
import "./invoiceEditor.css";

export function PayLinkPanel({ row, busy, setBusy, onNote, onSaved, code }: {
  row: InvoiceRow; busy: boolean; setBusy: (busy: boolean) => void; onNote: (notice: InvoiceNotice | null) => void; onSaved: BookSaved;
  /** The scan code, once drawn, for the paper below. */ code: (picture: string) => void;
}) {
  const url = cardUrlOf(row.inv), token = cardLinkOf(row.inv)?.token;
  const linksOn = useInvoiceLinks();
  const [connected, setConnected] = useState<boolean | null>(null);
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const [ask, confirmNode] = useConfirm();
  const wants = !url && linksOn && !cardLinkRefusal(row.inv);
  useEffect(() => {
    if (!wants) return;
    let live = true;
    invoiceCardPayApi.ready().then((r) => { if (live) setConnected(r.ready); }, () => undefined);
    return () => { live = false; };
  }, [wants]);
  useEffect(() => {
    if (!url) return;
    let live = true;
    qrPicture(url).then((p) => { if (live) { setQr(p); code(p); } }, () => undefined);
    return () => { live = false; };
  }, [url]);

  const copy = () => navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => onNote({ tone: "ok", lines: [url] }));
  const make = async () => {
    if (busy) return;
    setBusy(true); onNote(null);
    const made = await addCardLink(row.ownerBookId, row.inv, saveStep);
    setBusy(false);
    if (made.status === "made") onSaved(row.ownerBookId, made.state, { tone: "ok", lines: [row.status === "sent" ? "The card pay link is ready. Email the invoice again so they get it." : "The card pay link is ready."] }, row.id);
    else onNote({ tone: "error", lines: [made.status === "failed" ? `The card pay link couldn't be made. ${made.message}` : made.status === "unconnected" ? "Connect Stripe under Settings › Payments first." : "This invoice can't take a card pay link."] });
  };
  const turnOff = async () => {
    if (busy || !token || !(await ask({ title: "Turn off the card pay link?", message: "Anyone who already has it can't pay with it any more.", confirmLabel: "Turn off" }))) return;
    setBusy(true); onNote(null);
    let paidAt: string | null | undefined;
    try { const r = await invoiceCardPayApi.close(token); if (r.paid) paidAt = r.paidAt; }
    catch { setBusy(false); onNote({ tone: "error", lines: ["The link couldn't be turned off. Try again in a minute."] }); return; }
    const paid = paidAt !== undefined;
    const r = await saveBook(row.ownerBookId, paid ? cardPaidChange(row.id, Date.parse(String(paidAt)) || Date.now()) : turnOffCardLinkChange(row.id, Date.now()),
      paid ? `${row.num || "This invoice"} was just paid by card, so it is marked paid.` : "The card pay link is off.");
    setBusy(false);
    if (!r.ok) { onNote(r.notice); return; }
    onSaved(row.ownerBookId, r.state, r.notice, row.id);
  };

  if (url) return (
    <section className="rp-iv-link" aria-label="Card pay link">
      {qr && <img src={qr} alt="Scan code for the card pay link" />}
      <div>
        <strong>Card pay link is ready</strong>
        {/* A link the older stockroom made lives at Stripe alone: this page can't close it or see it paid, so it doesn't say so. */}
        <p>{token ? `Takes exactly ${fmt(row.total, row.code)}. When it’s paid, this invoice marks itself paid.` : "Made before the move to this stockroom. Mark the invoice paid yourself, and turn the link off in Stripe."}</p>
        <div className="rp-iv-link-acts">
          <PrimaryButton size="sm" onClick={copy}>{copied ? "Copied" : "Copy link"}</PrimaryButton>
          {token && <SecondaryButton size="sm" onClick={turnOff} disabled={busy}>Turn off</SecondaryButton>}
        </div>
      </div>
      {confirmNode}
    </section>
  );
  if (!wants || (connected === false && !row.inv.cardPay)) return null;
  return (
    <section className="rp-iv-link" data-quiet="" aria-label="Card pay link">
      <div><p>{connected === false ? <>Connect Stripe to add a card pay link. <a href="#settings/payments">Open Payments</a></>
        : row.inv.cardPay && row.status === "draft" ? "Its card pay link is made when you send it." : "They can’t pay this one by card yet."}</p></div>
      {connected !== false && <SecondaryButton size="sm" onClick={make} busy={busy}>{row.inv.cardPay && row.status === "draft" ? "Make it now" : "Add a card pay link"}</SecondaryButton>}
    </section>
  );
}
