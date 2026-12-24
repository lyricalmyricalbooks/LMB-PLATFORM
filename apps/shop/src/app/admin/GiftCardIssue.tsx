// Issue a gift card, or give store credit (Orders › an order opens it filled in for that customer). How much, who it is
// for, and when it goes out, with the card itself drawn beside it as it is filled in. 24 December 2026.
import { useEffect, useState } from "react";
import { Copy, Gift, Printer } from "lucide-react";
import toast from "react-hot-toast";

import { shopNameFromSettings } from "../../shared/shopIdentity";
import { shopDate } from "../features/site/preorder";
import { adminApi } from "./api";
import { copyText } from "./clipboard";
import { shopDayLabel } from "./discountDescribe";
import { dollarsToMinor, formatMinor, issuePayload, MAYBE_DONE, outcomeUnknown } from "./giftCardsAdmin";
import { printGiftCard } from "./giftCardPaper";
import { MONEY_SIGN } from "./moneySign";
import { firstName, NOBODY_YET, PersonFinder, type Who } from "./PersonFinder";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton, TextArea, TextField } from "./riso/components";
import { Chips, FootSum, NextSteps, Pan, TwoCols } from "./riso/popup";
import "./marketing.css";

const EMPTY = { amount: "25", recipientEmail: "", recipientName: "", message: "", expiresOn: "", note: "", sendEmail: true };
export type IssueStart = Partial<typeof EMPTY>;
const AMOUNTS = ["25", "50", "100"];
type Goes = "now" | "day" | "self";
const dayAfter = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** The card as the person gets it, filling in as the window does. */
export function GiftCardFace({ amountMinor, to, message, from, code, expiresOn }: { amountMinor: number; to: string; message: string; from: string; code?: string; expiresOn?: string }) {
  return (
    <div className="gc-face" aria-label="The card" role="group">
      <div className="gc-face-top"><span>{from || "Your shop"}</span><Gift size={22} aria-hidden /></div>
      <strong>{formatMinor(amountMinor)}</strong>
      {message.trim() && <p>{message.trim()}</p>}
      <div className="gc-face-foot"><span>{to ? `For ${to}` : "Gift card"}</span><span>{code || (expiresOn ? `Until ${shopDayLabel(expiresOn)}` : "Never expires")}</span></div>
    </div>
  );
}

export function IssueDialog({ onClose, onIssued, initial, credit = false }: { onClose: () => void; onIssued: () => void; initial?: IssueStart; credit?: boolean }) {
  const start = { ...EMPTY, ...initial };
  const today = shopDate();
  const [amount, setAmount] = useState(start.amount);
  const presets = credit && start.amount && !AMOUNTS.includes(start.amount) ? [start.amount, ...AMOUNTS] : AMOUNTS;
  const [other, setOther] = useState(!presets.includes(start.amount));
  const [who, setWho] = useState<Who>({ ...NOBODY_YET, name: start.recipientName, email: start.recipientEmail });
  const [message, setMessage] = useState(start.message);
  const [goes, setGoes] = useState<Goes>(start.sendEmail ? "now" : "self");
  const [sendOn, setSendOn] = useState(dayAfter(today));
  const [expiresOn, setExpiresOn] = useState(start.expiresOn);
  const [note, setNote] = useState(start.note);
  const [more, setMore] = useState(!!(start.note || start.expiresOn));
  const [from, setFrom] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // After a failure with an unknown outcome, Create stays off so a second click can't issue a second card.
  const [locked, setLocked] = useState(false);
  const [issued, setIssued] = useState<null | { code: string; emailError?: string }>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve(adminApi.getPublicSettings?.()).then((s) => { if (live) setFrom(shopNameFromSettings(s)); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const minor = dollarsToMinor(amount);
  const shown = Number.isFinite(minor) && minor > 0 ? minor : 0;
  const first = firstName(who.name);
  const them = first || who.email.trim();
  const card = { amountMinor: shown, to: who.name.trim() || who.email.trim(), message, from, expiresOn };

  const issue = async () => {
    const built = issuePayload({ amount, recipientEmail: who.email, recipientName: who.name, message, expiresOn, note, sendEmail: goes !== "self", sendOn: goes === "day" ? sendOn : "" });
    if (built.ok === false) { setProblems(built.problems); return; }
    setProblems([]); setSaving(true);
    try {
      const result = await adminApi.giftCardAdmin("issue", built.payload);
      setIssued({ code: result.code || "", emailError: result.emailError });
      onIssued();
    } catch (err: any) {
      const unknown = outcomeUnknown(err);
      if (unknown) { setLocked(true); onIssued(); }
      setProblems([`${err?.message || "The gift card couldn't be created."}${unknown ? ` ${MAYBE_DONE}` : ""}`]);
    } finally { setSaving(false); }
  };

  if (issued) {
    const went = goes === "now" ? `Emailed to ${who.email.trim()}.` : goes === "day" ? `It goes to ${who.email.trim()} on ${shopDayLabel(sendOn)}, at about 8 in the morning.` : "Pass the code on however you like.";
    return (
      <Dialog open onClose={onClose} title={credit ? "Store credit created" : "Gift card created"} description={issued.emailError ? undefined : went}
        footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
        <div className="rp-pop">
          {issued.emailError && <p className="rp-error-text" role="alert" style={{ margin: 0 }}>The card was created, but the email couldn't be sent: {issued.emailError} Use “Resend email” on the card once the problem is fixed.</p>}
          <GiftCardFace {...card} code={issued.code} />
          <NextSteps steps={[
            { key: "copy", icon: <Copy size={20} aria-hidden />, title: "Copy the code", note: "To text it or write it down", onClick: () => copyText(issued.code, "Code") },
            { key: "print", icon: <Printer size={20} aria-hidden />, title: "Print the card", note: "One page, to hand over", onClick: () => { try { printGiftCard({ ...card, code: issued.code }); } catch { toast.error("The card couldn't be printed here."); } } },
          ]} />
          <p className="rp-hint" style={{ margin: 0 }}>You can see the code again any time in Gift cards.</p>
        </div>
      </Dialog>
    );
  }

  const when = goes === "now" ? "Emailed now." : goes === "day" ? `Emailed on ${shopDayLabel(sendOn)}.` : "You pass the code on.";
  return (
    <Dialog open onClose={saving ? () => {} : onClose} size="wide" title={credit ? "Give store credit" : "Issue a gift card"} unsaved={!initial && (!!who.name.trim() || !!who.email.trim())}
      description={credit ? "The customer gets a code worth this amount to spend at checkout. It doesn't refund their card." : "For a prize, a thank you or to put something right. It works at checkout like a bought one."}
      footerStart={<FootSum title={`${formatMinor(shown)}${card.to ? ` to ${card.to}` : ""}`}>{when} {expiresOn ? `Works until ${shopDayLabel(expiresOn)}.` : "Never expires."}</FootSum>}
      footer={<>
        <SecondaryButton onClick={onClose} disabled={saving}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => void issue()} disabled={saving || locked}>{saving ? "Creating…" : credit ? "Give store credit" : "Create gift card"}</PrimaryButton>
      </>}>
      {problems.length > 0 && (
        <div role="alert" className="rp-error-text">
          <strong>{locked ? "Something went wrong:" : `Fix ${problems.length === 1 ? "this" : "these"} first:`}</strong>
          <ul style={{ margin: "4px 0 12px", paddingLeft: 18 }}>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      <TwoCols
        left={<>
          <Pan title="How much">
            <Chips label="Amount" hideLabel value={other ? "other" : amount} onChange={(v) => { setOther(v === "other"); if (v !== "other") setAmount(v); }}
              options={[...presets.map((a) => ({ value: a, label: `${MONEY_SIGN}${a}` })), { value: "other", label: "Another amount" }]} />
            {other && <TextField label={`Amount (${MONEY_SIGN})`} type="number" inputMode="decimal" min={1} max={10000} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} hint={`Between ${MONEY_SIGN}1 and ${MONEY_SIGN}10,000.`} />}
          </Pan>
          <Pan title="Who it's for">
            <PersonFinder value={who} onChange={setWho} needs={goes === "self" ? "name" : "email"} autoFocus={!initial} />
            <TextArea label="Message (optional)" rows={2} maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Happy birthday!" />
          </Pan>
          <Pan title="When it goes out">
            <Chips<Goes> label="When it goes out" hideLabel value={goes} onChange={setGoes} options={[{ value: "now", label: "Now" }, { value: "day", label: "On a day" }, { value: "self", label: "I'll pass it on" }]} />
            {goes === "day" && <TextField label="Day" type="date" min={dayAfter(today)} value={sendOn} onChange={(e) => setSendOn(e.target.value)} hint="It goes out at about 8 in the morning." />}
          </Pan>
        </>}
        right={<>
          <Pan title={them ? `What ${them} gets` : "What they get"}>
            <GiftCardFace {...card} />
            <p className="rp-hint">{goes === "self" ? "You get the code to copy, or the card to print." : "The code comes with it. The words around it are your Gift card email, in Settings › Emails."}</p>
          </Pan>
          {more ? (
            <Pan title="For you">
              <TextField label="Note to yourself (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} hint="Only you see this, for example “Raffle prize, spring market”." />
              <TextField label="Expiry date (optional)" type="date" min={today} value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} hint="Most provinces and US states don't let gift cards expire. Leave this blank unless you're sure." />
            </Pan>
          ) : <GhostButton size="sm" className="rp-pop-more" onClick={() => setMore(true)}>Add a note to yourself, or an expiry date</GhostButton>}
        </>} />
    </Dialog>
  );
}
