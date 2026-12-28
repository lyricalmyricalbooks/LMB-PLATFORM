// Receipt finder, the start: which receipts, then three steps in the owner's own email with a picture of what to press.
import { Check, ExternalLink, Search } from "lucide-react";
import { useState } from "react";

import { FilterTabs } from "../riso/board";
import { GhostButton, PrimaryButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import { usePhone } from "../usePhone";
import { gmailLink, gmailSearch } from "./receiptSort";
import type { InboxView } from "./receiptInboxApi";

export type MailKind = "gmail" | "outlook" | "apple" | "other";
export const MAIL_KINDS: Array<{ id: MailKind; label: string }> = [{ id: "gmail", label: "Gmail" }, { id: "outlook", label: "Outlook" }, { id: "apple", label: "Apple Mail" }, { id: "other", label: "Another email" }];
const SAMPLE = [["Northside Clay", "Your receipt, order 4471"], ["Kiln Parts Direct", "Payment confirmation"], ["Paper & Box Co.", "Invoice 20981"], ["Example Post", "Your postage receipt"], ["Harbour Glaze Supply", "Order confirmation"]];
const WORDS = "receipt OR invoice";

export function CopyLine({ text, label }: { text: string; label: string }) {
  const [said, setSaid] = useState("");
  return <span className="rp-rf-copy"><span className="rp-rf-copytext">{text}</span><SecondaryButton size="sm" aria-label={label} onClick={async () => { try { await navigator.clipboard.writeText(text); setSaid("Copied"); } catch { setSaid("Select it to copy"); } setTimeout(() => setSaid(""), 2500); }}>{said || "Copy"}</SecondaryButton></span>;
}

export function MailPick({ mail, onMail }: { mail: MailKind; onMail: (m: MailKind) => void }) {
  return <SelectField label="Your email" value={mail} onChange={(e) => onMail(e.target.value as MailKind)} hideLabel>{MAIL_KINDS.map((k) => <option key={k.id} value={k.id}>{k.id === "other" ? "Another email" : `My email is ${k.label}`}</option>)}</SelectField>;
}

export function ReceiptStart({ view, today, mail, onMail, busy, looking, waited, onStart, onSent, onBack }: {
  view: InboxView; today: string; mail: MailKind; onMail: (m: MailKind) => void; busy: boolean; looking: boolean; /** It looked for a few minutes and nothing came. */ waited: boolean;
  onStart: () => void; onSent: () => void; onBack?: () => void;
}) {
  const phone = usePhone(), year = Number(today.slice(0, 4));
  const [when, setWhen] = useState<string>(String(year)), [from, setFrom] = useState(`${year}-01-01`), [to, setTo] = useState(today);
  const span = when === "other" ? { from, to } : { from: `${when}-01-01`, to: `${when}-12-31` };
  const words = when === "other" ? WORDS : `${WORDS}, ${when}`;
  const gmail = mail === "gmail";
  const press = gmail ? "Tick the box at the top, then ⋮ and Forward as attachment. Gmail picks up to 50 at a time: for more, go to the next page and send again."
    : mail === "outlook" ? "Select up to 50, then choose Forward as attachment from the menu." : mail === "apple" ? "Select up to 50, then choose Message, Forward as Attachment." : "Select them, then look for Forward as attachment in the menu. If it isn’t there, forward them one at a time.";
  return (
    <div className="rp-rf-start">
      <section className="rp-rf-startgrid" aria-label="Send your receipts">
        <div className="rp-btile" data-phone=""><div className="rp-btile-body">
          <div className="rp-btile-top"><h2>Which receipts?</h2></div>
          <div className="rp-rf-picks">
            <FilterTabs<string> label="Which receipts" value={when} onChange={setWhen} tabs={[{ id: String(year), label: String(year) }, { id: String(year - 1), label: String(year - 1) }, { id: "other", label: "Other dates" }]} />
            <MailPick mail={mail} onMail={onMail} />
          </div>
          {when === "other" && <div className="rp-rf-pair"><TextField label="From" type="date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} /><TextField label="To" type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} /></div>}
          <ol className="rp-rf-steps">
            {gmail ? <li><b>Open Gmail with the search done</b><p>It opens in a new tab, showing only emails that look like receipts.</p><a className="rp-btn rp-btn-primary" href={gmailLink(gmailSearch(span.from, span.to))} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden /> Open my receipts in Gmail</a></li>
              : <li><b>Search your email for receipts</b><p>Use these words, then pick the dates you want.</p><CopyLine text={WORDS} label="Copy the search words" /></li>}
            <li><b>Select them all and forward as attachment</b><p>{press}</p></li>
            <li><b>Send them to your receipts address</b>{view.on && view.address ? <><p>One email can hold them all. Each receipt in it is read on its own.</p><CopyLine text={view.address} label="Copy your receipts address" /></>
              : <><p>It’s an address only your shop has.</p><SecondaryButton size="sm" busy={busy} onClick={onStart}>{view.address ? "Turn my address back on" : "Get my receipts address"}</SecondaryButton></>}</li>
          </ol>
          {view.on && <div className="rp-rf-sent" role="status">
            {looking ? <p><span className="rp-btn-spinner" aria-hidden /> Looking for your email. It can take a minute or two.</p>
              : <>{waited && <p>Nothing yet. A big email can take a while, and we keep looking by ourselves, so you can come back later.</p>}<SecondaryButton disabled={busy} onClick={onSent}>{waited ? "Look again" : "I’ve sent them"}</SecondaryButton></>}
            {onBack && <GhostButton onClick={onBack}>Back to what was found</GhostButton>}
          </div>}
        </div></div>
        <div className="rp-btile" data-tone="sky" data-phone=""><div className="rp-btile-body">
          <div className="rp-btile-top"><h2>{gmail ? "What to press in Gmail" : "What to press"}</h2></div>
          <div className="rp-rf-pic" aria-hidden="true">
            <div className="rp-rf-picq"><Search size={15} /><span>{words}</span></div>
            <div className="rp-rf-picbar"><i><Check size={11} strokeWidth={4} /></i><span>All selected</span></div>
            {SAMPLE.map(([who, what]) => <div className="rp-rf-picrow" key={who}><i><Check size={11} strokeWidth={4} /></i><b>{who}</b><span>{what}</span></div>)}
            <div className="rp-rf-picmenu"><span>Mark as read</span><span data-hit="">Forward as attachment</span><span>Mute</span></div>
          </div>
          <p className="rp-rf-priv">Colophon only sees the emails you send. It never gets into your inbox.</p>
        </div></div>
      </section>
      <p className="rp-rf-computer">{phone ? "You need a computer to send many at once. On your phone, forward one receipt at a time to your receipts address." : "On your phone, forward one receipt at a time to your receipts address."}</p>
    </div>
  );
}
