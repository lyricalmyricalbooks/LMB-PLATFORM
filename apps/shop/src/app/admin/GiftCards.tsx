// Admin › Gift cards: every card the shop has sold or issued, its balance and history.
// Cards are read straight from Firestore (admin-only); every change (issue, disable, adjust,
// resend) goes through the server's giftCardAdmin action, which keeps balances and history right.
import { useAdminFeatures } from "./featuresApi";
import { recordMoveStep } from "./moveProgress";
import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Gift, Plus, Send, Upload } from "lucide-react";
import { FormGroup } from "./riso/FormKit";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { copyText } from "./clipboard";
import {
  ActionMenu, PageActions, DestructiveButton, Dialog, Drawer, EmptyState, ErrorState, LoadingState, PrimaryButton,
  SearchField, SecondaryButton, SectionCard, StatusBadge, TextArea, TextField, Toggle, useConfirm,
} from "./riso/components";
import {
  createdTime, cardNote, dollarsToMinor, formatMinor, giftCardStatus, historyAmount, historyLabelOf, historyTime, issuePayload, maskedCode, matchesGiftCard,
} from "./giftCardsAdmin";
import { batches, readGiftCardFile, type GiftCardFile } from "./giftCardMove";
import { shopDate } from "../features/site/preorder";
import { SPREADSHEET_ACCEPT, readProblem, readSpreadsheet, type SpreadsheetRead } from "./spreadsheetFile";
import { GoogleSheetLink } from "./GoogleSheetLink";
import { FirstRows, SheetChoice } from "./SheetChoice";
import { MONEY_SIGN } from "./moneySign";
import { timeZoneWords } from "../features/site/shopTime";
import { MoreMenu } from "./riso/calm";
import { FilterTabs, Meter } from "./riso/board";
import "./marketing.css";

const LINK = { color: "inherit", textDecoration: "underline", textUnderlineOffset: 2 } as const;

const when = (t: number) => (t ? new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—");
const day = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "") ? new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }) : "—");

const copy = (text: string, what = "Code") => copyText(text, what);

function Source({ card }: { card: any }) {
  if (card.source === "order" && card.orderId) {
    return <a style={LINK} href={`#orders/${encodeURIComponent(card.orderId)}`}>Bought in order {card.orderId}</a>;
  }
  if (card.source === "referral" && card.orderId) {
    return <a style={LINK} href={`#orders/${encodeURIComponent(card.orderId)}`}>Earned by telling a friend (order {card.orderId})</a>;
  }
  if (card.source === "import") return <span>Brought over from your old shop</span>;
  return <span>Issued by you</span>;
}

/** A failure after which the server may still have done the work: the connection dropped, timed out, or it answered with no reason. */
const outcomeUnknown = (err: any) => err instanceof TypeError || err?.name === "AbortError"
  || /network|failed to fetch|load failed|timed? ?out|couldn't be updated\.$/i.test(String(err?.message || ""));
const MAYBE_DONE = "This may have gone through — check the list before trying again.";

const EMPTY_ISSUE = { amount: "25", recipientEmail: "", recipientName: "", message: "", expiresOn: "", note: "", sendEmail: true };

/** Issue a card. Orders › an order › Give store credit opens it filled in for that customer (`credit`). */
export function IssueDialog({ onClose, onIssued, initial, credit = false }: {
  onClose: () => void; onIssued: () => void; initial?: Partial<typeof EMPTY_ISSUE>; credit?: boolean;
}) {
  const [form, setForm] = useState({ ...EMPTY_ISSUE, ...initial });
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // After a failure with an unknown outcome, Create stays off so a second click can't issue a second card.
  const [locked, setLocked] = useState(false);
  const [issued, setIssued] = useState<null | { code: string; last4: string; emailError?: string; emailed: boolean }>(null);
  const set = (k: keyof typeof EMPTY_ISSUE, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const issue = async () => {
    const built = issuePayload(form);
    if (built.ok === false) { setProblems(built.problems); return; }
    setProblems([]);
    setSaving(true);
    try {
      const result = await adminApi.giftCardAdmin("issue", built.payload);
      setIssued({ code: result.code || "", last4: result.last4 || "", emailError: result.emailError, emailed: !!built.payload.sendEmail });
      onIssued();
    } catch (err: any) {
      const unknown = outcomeUnknown(err);
      if (unknown) { setLocked(true); onIssued(); }
      setProblems([`${err?.message || "The gift card couldn't be created."}${unknown ? ` ${MAYBE_DONE}` : ""}`]);
    } finally {
      setSaving(false);
    }
  };

  if (issued) {
    return (
      <Dialog open onClose={onClose} title={credit ? "Store credit created" : "Gift card created"}
        description="Copy the code now if you're passing it on yourself. You can see it again any time: open the card from the Gift cards list."
        footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
        <div className="rp-stack" style={{ gap: 12 }}>
          <p className="rp-mono" style={{ fontSize: "var(--rp-text-xl)", margin: 0, overflowWrap: "anywhere" }} aria-label={`Gift card code ${issued.code.split("").join(" ")}`}>{issued.code}</p>
          <div><SecondaryButton size="sm" icon={<Copy size={14} aria-hidden />} onClick={() => copy(issued.code)}>Copy code</SecondaryButton></div>
          {issued.emailed && !issued.emailError && <p className="rp-hint" role="status">The code was emailed to the recipient.</p>}
          {issued.emailError && <p className="rp-error-text" role="alert">The card was created, but the email couldn't be sent: {issued.emailError} Use “Resend email” on the card once the problem is fixed.</p>}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog open onClose={onClose} title={credit ? "Give store credit" : "Issue a gift card"} size="lg"
      description={credit
        ? "The customer gets a code worth this amount to spend at checkout. It doesn't refund their card."
        : "For a prize, store credit or a goodwill gesture. It works at checkout like a bought one."}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={issue} disabled={saving || locked}>{saving ? "Creating…" : credit ? "Give store credit" : "Create gift card"}</PrimaryButton>
      </>}>
      <div className="rp-stack" style={{ gap: 16 }}>
        {problems.length > 0 && (
          <div role="alert" className="rp-error-text">
            <strong>{locked ? "Something went wrong:" : `Fix ${problems.length === 1 ? "this" : "these"} first:`}</strong>
            <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}
        <div className="gc-issue">
        <FormGroup title="The card" icon={<Gift size={18} />} tone="lilac">
          <TextField label={`Amount (${MONEY_SIGN})`} type="number" min={1} max={10000} step="0.01" value={form.amount} onChange={(e) => set("amount", e.target.value)} data-autofocus hint={`Between ${MONEY_SIGN}1 and ${MONEY_SIGN}10,000.`} />
          <TextField label="Expiry date (optional)" type="date" value={form.expiresOn} onChange={(e) => set("expiresOn", e.target.value)} hint="Most provinces and US states don't let gift cards expire. Leave this blank unless you're sure." />
        <TextField label="Internal note (optional)" maxLength={500} value={form.note} onChange={(e) => set("note", e.target.value)} hint="Only you see this, e.g. “Raffle prize, spring market”." />
        </FormGroup>
        <FormGroup title="Who it's for" icon={<Send size={18} />} tone="sky">
          <div className="gc-two">
          <TextField label="Recipient's name (optional)" value={form.recipientName} maxLength={100} onChange={(e) => set("recipientName", e.target.value)} />
          <TextField label="Recipient's email (optional)" type="email" value={form.recipientEmail} maxLength={320} onChange={(e) => set("recipientEmail", e.target.value)} />
          </div>
        <TextArea label="Message to the recipient (optional)" rows={3} maxLength={300} value={form.message} onChange={(e) => set("message", e.target.value)} hint="Shown in the gift card email. Up to 300 characters." />
        <Toggle label="Email the code to the recipient" checked={form.sendEmail} onChange={(v) => set("sendEmail", v)} />
        <p className="rp-hint" style={{ margin: 0 }}>Uses the “Gift card” email in Settings › Emails.</p>
        </FormGroup>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Bring gift cards over (plan 23.5): the old shop's gift card file → a preview → the server writes the cards, keeping
 * each balance (and each code, when the file has it whole). Bringing the same file again adds nothing.
 */
export function ImportDialog({ onClose, onDone, initialFile }: { onClose: () => void; onDone: () => void; initialFile?: File }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [file, setFile] = useState<GiftCardFile | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<null | { added: number; emailed: number; emailFailed: number; skipped: { line: number; reason: string }[] }>(null);

  const [book, setBook] = useState<{ file: File } & SpreadsheetRead | null>(null);
  const choose = async (picked: File | undefined, sheet?: string) => {
    if (!picked) return;
    setError(""); setResult(null); setName(picked.name); if (!sheet) setBook(null);
    if (picked.size > 5 * 1024 * 1024) { setFile(null); setError("That file is larger than 5 MB. Split it and bring the parts one at a time."); return; }
    try { const read = await readSpreadsheet(picked, sheet); setBook({ file: picked, ...read }); setFile(readGiftCardFile(read.text, shopDate())); }
    catch (err) { setFile(null); setError(readProblem(err)); }
  };

  // A file dropped somewhere else (the Helper’s chat) is read as soon as the window opens.
  useEffect(() => { if (initialFile) void choose(initialFile); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const bring = async () => {
    if (!file?.cards.length || busy) return;
    setBusy(true); setError("");
    const lineOf = new Map(file.cards.map((c) => [c.oldRef, c.line]));
    const done = { added: 0, emailed: 0, emailFailed: 0, skipped: [] as { line: number; reason: string }[] };
    try {
      for (const batch of batches(file.cards.map(({ line: _line, lastChars: _last, ...card }) => card))) {
        const answer = await adminApi.giftCardAdmin("import", { cards: batch, sendEmail: sendEmail && file.canEmail > 0 });
        done.added += Number(answer.added) || 0;
        done.emailed += Number(answer.emailed) || 0;
        done.emailFailed += Number(answer.emailFailed) || 0;
        for (const s of Array.isArray(answer.skipped) ? answer.skipped : []) done.skipped.push({ line: lineOf.get(s.oldRef) ?? 0, reason: String(s.reason || "skipped") });
      }
      if (done.added) void recordMoveStep("move-giftcards");
      setResult(done);
      onDone();
    } catch (err: any) {
      // Bringing the file again is always safe: cards already here are skipped.
      setError(`${err?.message || "The gift cards couldn't be brought over."} Choose the same file again to finish: cards already brought over are skipped.`);
      if (done.added) onDone();
    } finally {
      setBusy(false);
    }
  };

  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const skippedList = (rows: { line: number; reason: string }[]) => rows.length > 0 && (
    <details>
      <summary className="rp-hint">{plural(rows.length, "line")} left out</summary>
      <ul className="rp-hint" style={{ margin: "6px 0 0", paddingLeft: 18, maxHeight: 200, overflow: "auto" }}>
        {rows.slice(0, 200).map((r, i) => <li key={`${r.line}-${i}`}>{r.line ? `Line ${r.line}: ` : ""}{r.reason}</li>)}
      </ul>
    </details>
  );

  if (result) {
    return (
      <Dialog open onClose={onClose} title="Gift cards brought over" footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
        <div className="rp-stack" style={{ gap: 12 }} role="status">
          <StatusBadge tone={result.added ? "success" : "neutral"}>{plural(result.added, "gift card")} added</StatusBadge>
          {result.emailed > 0 && <p className="rp-hint" style={{ margin: 0 }}>{plural(result.emailed, "holder")} {result.emailed === 1 ? "was" : "were"} emailed a new code.</p>}
          {result.emailFailed > 0 && <p className="rp-error-text" style={{ margin: 0 }}>{plural(result.emailFailed, "email")} couldn't be sent. Open those cards and use “Resend email” once the problem is fixed.</p>}
          {skippedList(result.skipped)}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog open onClose={() => { if (!busy) onClose(); }} title="Bring gift cards over" size="lg"
      description="Choose the gift card file from your old shop. Every card with money left comes over with its balance, so the people holding them can still spend them."
      footer={<>
        <SecondaryButton disabled={busy} onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton disabled={busy || !file?.cards.length} onClick={bring}>
          {busy ? "Bringing them over…" : file?.cards.length ? `Bring ${plural(file.cards.length, "gift card")} over` : "Nothing to bring over"}
        </PrimaryButton>
      </>}>
      <div className="rp-stack" style={{ gap: 12 }}>
        <input ref={fileRef} type="file" accept={SPREADSHEET_ACCEPT} hidden aria-label="Gift card file"
          onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <SecondaryButton icon={<Upload size={16} aria-hidden />} disabled={busy} onClick={() => fileRef.current?.click()}>{name ? "Choose another file" : "Choose the file"}</SecondaryButton>
          <GoogleSheetLink disabled={busy} onFile={(f) => void choose(f)} />
          {name && <span className="rp-mono" style={{ overflowWrap: "anywhere" }}>{name}</span>}
          {book && <SheetChoice sheets={book.sheets} sheet={book.sheet} disabled={busy} onChange={(s) => void choose(book.file, s)} />}
        </div>
        {book && <FirstRows text={book.text} />}
        {!file && <p className="rp-hint" style={{ margin: 0 }}>In your old shop, open its gift cards page and export them as a CSV or Excel file.</p>}
        {error && <p role="alert" className="rp-error-text" style={{ margin: 0 }}>{error}</p>}
        {file && (file.problems.length ? (
          <div role="alert" className="rp-error-text">{file.problems.map((p) => <p key={p} style={{ margin: 0 }}>{p}</p>)}</div>
        ) : (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }} aria-live="polite">
              <StatusBadge tone="info">{plural(file.cards.length, "gift card")}</StatusBadge>
              <StatusBadge tone="neutral">{formatMinor(file.totalMinor)} in balances</StatusBadge>
            </div>
            {file.keepCodes > 0 && <p className="rp-hint" style={{ margin: 0 }}>{plural(file.keepCodes, "card")} keep{file.keepCodes === 1 ? "s" : ""} {file.keepCodes === 1 ? "its" : "their"} code, so {file.keepCodes === 1 ? "it works" : "they work"} at checkout just as before.</p>}
            {file.newCodes > 0 && <p className="rp-hint" style={{ margin: 0 }}>Your old shop's file hides the full code of {plural(file.newCodes, "card")}, so {file.newCodes === 1 ? "it gets" : "they get"} a new code here. The old code won't work in this shop.</p>}
            {file.canEmail > 0 && <Toggle label={`Email the ${plural(file.canEmail, "holder")} with an email address their new code`} checked={sendEmail} onChange={setSendEmail} />}
            {file.newCodes > file.canEmail && <p className="rp-hint" style={{ margin: 0 }}>{plural(file.newCodes - file.canEmail, "card")} with a new code {file.newCodes - file.canEmail === 1 ? "has" : "have"} no email address: open {file.newCodes - file.canEmail === 1 ? "it" : "them"} afterwards to copy the code and pass it on yourself.</p>}
            {skippedList(file.skipped)}
          </>
        ))}
      </div>
    </Dialog>
  );
}

function AdjustDialog({ card, onClose, onDone }: { card: any; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const delta = dollarsToMinor(amount);
  const after = Number.isFinite(delta) ? Math.max(0, (Number(card.balanceMinor) || 0) + delta) : null;
  const save = async () => {
    if (!Number.isFinite(delta) || !delta) { setError("Enter an amount to add, or a minus amount (e.g. -10) to remove."); return; }
    if (!reason.trim()) { setError("Add a reason — it is kept in the card's history."); return; }
    setSaving(true); setError("");
    try {
      const result = await adminApi.giftCardAdmin("adjust", { id: card.id, deltaMinor: delta, reason: reason.trim() });
      toast.success(result.clamped
        ? `Only ${formatMinor(Math.abs(result.appliedMinor || 0))} could be ${(result.appliedMinor || 0) < 0 ? "removed" : "added"}. Balance is now ${formatMinor(result.balanceMinor)}`
        : `Balance is now ${formatMinor(result.balanceMinor)}`);
      onDone();
    } catch (err: any) {
      const unknown = outcomeUnknown(err);
      if (unknown) setLocked(true);
      setError(`${err?.message || "The balance couldn't be changed."}${unknown ? ` ${MAYBE_DONE}` : ""}`);
    } finally { setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title={`Adjust balance · ${maskedCode(card)}`}
      description={`Current balance ${formatMinor(card.balanceMinor)}. The balance never goes below $0.`}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={save} disabled={saving || locked}>{saving ? "Saving…" : "Save adjustment"}</PrimaryButton>
      </>}>
      <div className="rp-stack" style={{ gap: 16 }}>
        <TextField label={`Amount to add (${MONEY_SIGN})`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-autofocus
          hint={after !== null && delta ? `New balance: ${formatMinor(after)}. Use a minus sign to remove money, e.g. -10.` : "Use a minus sign to remove money, e.g. -10."} />
        <TextField label="Reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer paid part in cash" />
        {error && <p role="alert" className="rp-error-text" style={{ margin: 0 }}>{error}</p>}
      </div>
    </Dialog>
  );
}

function ResendDialog({ card, onClose, onDone }: { card: any; onClose: () => void; onDone: () => void }) {
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const send = async () => {
    const address = to.trim().toLowerCase();
    if (address && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) { setError("Check the email address."); return; }
    if (!address && !card.recipientEmail) { setError("This card has no recipient email. Enter an address to send it to."); return; }
    setSaving(true); setError("");
    try {
      await adminApi.giftCardAdmin("resend", { id: card.id, ...(address ? { to: address } : {}) });
      toast.success(`Gift card emailed to ${address || card.recipientEmail}`);
      onDone();
    } catch (err: any) {
      const unknown = outcomeUnknown(err);
      if (unknown) setLocked(true);
      setError(`${err?.message || "The email couldn't be sent."}${unknown ? ` ${MAYBE_DONE}` : ""}`);
    } finally { setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title={`Resend email · ${maskedCode(card)}`}
      description={card.recipientEmail ? `Sends the gift card email to ${card.recipientEmail} again, or to another address below.` : "Enter the address to send the gift card email to."}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={send} disabled={saving || locked}>{saving ? "Sending…" : "Send email"}</PrimaryButton>
      </>}>
      <div className="rp-stack" style={{ gap: 12 }}>
        <TextField label={card.recipientEmail ? "Send to a different address (optional)" : "Send to"} type="email" value={to} onChange={(e) => setTo(e.target.value)} data-autofocus />
        {error && <p role="alert" className="rp-error-text" style={{ margin: 0 }}>{error}</p>}
      </div>
    </Dialog>
  );
}

function ExpiryDialog({ card, onClose, onDone }: { card: any; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(String(card.expiresOn || ""));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async (expiresOn: string) => {
    setSaving(true); setError("");
    try {
      await adminApi.giftCardAdmin("setExpiry", { id: card.id, expiresOn, ...(reason.trim() ? { reason: reason.trim() } : {}) });
      toast.success(expiresOn ? `Card now expires ${day(expiresOn)}` : "Card no longer expires");
      onDone();
    } catch (err: any) {
      setError(err?.message || "The expiry couldn't be changed.");
    } finally { setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title={`Change expiry · ${maskedCode(card)}`}
      description={card.expiresOn ? `Currently expires ${day(card.expiresOn)}. Check your province's gift card rules before shortening it.` : "This card never expires right now."}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        {card.expiresOn && <SecondaryButton disabled={saving} onClick={() => save("")}>Remove expiry</SecondaryButton>}
        <PrimaryButton disabled={saving || !date} onClick={() => save(date)}>{saving ? "Saving…" : "Save expiry"}</PrimaryButton>
      </>}>
      <div className="rp-stack" style={{ gap: 12 }}>
        <TextField label="Expires on" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-autofocus hint={`Last day the card works (${timeZoneWords()}).`} />
        <TextField label="Reason (optional)" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Extended as a courtesy" hint="Kept in the card's history." />
        {error && <p role="alert" className="rp-error-text" style={{ margin: 0 }}>{error}</p>}
      </div>
    </Dialog>
  );
}

function CardDrawer({ card, onClose, onChanged }: { card: any; onClose: () => void; onChanged: () => void }) {
  const [ask, confirmNode] = useConfirm();
  const [sub, setSub] = useState<null | "adjust" | "resend" | "expiry">(null);
  const [busy, setBusy] = useState(false);
  const status = giftCardStatus(card);
  const history = [...(Array.isArray(card.history) ? card.history : [])].sort((a, b) => historyTime(b) - historyTime(a));

  const setEnabled = async (enabled: boolean) => {
    if (!enabled && !(await ask({ title: "Disable this gift card?", message: `${maskedCode(card)} (${formatMinor(card.balanceMinor)} left) will stop working at checkout until you enable it again. The balance is kept.`, confirmLabel: "Disable gift card" }))) return;
    setBusy(true);
    try {
      await adminApi.giftCardAdmin("setEnabled", { id: card.id, enabled });
      toast.success(enabled ? "Gift card enabled" : "Gift card disabled");
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || "The gift card couldn't be updated.");
    } finally { setBusy(false); }
  };

  const facts: Array<[string, React.ReactNode]> = [
    ["Balance", <strong key="b">{formatMinor(card.balanceMinor)} <span className="rp-hint">of {formatMinor(card.initialMinor)}</span></strong>],
    ["Status", <StatusBadge key="s" tone={status.tone}>{status.label}</StatusBadge>],
    ["Recipient", [card.recipientName, card.recipientEmail].filter(Boolean).join(" · ") || "—"],
    ["From", card.senderName || card.purchaserEmail || "—"],
    ["Source", <Source key="src" card={card} />],
    ["Expires", card.expiresOn ? day(card.expiresOn) : "Never"],
    ["Created", when(createdTime(card))],
    ...(card.emailedAt ? [["Last emailed", when(Date.parse(card.emailedAt))] as [string, React.ReactNode]] : []),
  ];

  return (
    <>
      <Drawer open onClose={onClose} title={`Gift card ${maskedCode(card)}`} description={card.isTest ? "Test card — only works while payments are in test mode." : undefined}
        footerStart={card.enabled === false
          ? <SecondaryButton disabled={busy} onClick={() => setEnabled(true)}>Enable</SecondaryButton>
          : <DestructiveButton disabled={busy} onClick={() => setEnabled(false)}>Disable</DestructiveButton>}
        footer={<>
          {/* Calmer admin (pop-up review): one main button, the rarer steps in More. */}
          <ActionMenu label="More" text="More" actions={[
            { label: "Change expiry", onSelect: () => { if (!busy) setSub("expiry"); } },
            { label: "Resend email", onSelect: () => { if (!busy) setSub("resend"); } },
          ]} />
          <PrimaryButton disabled={busy} onClick={() => setSub("adjust")}>Adjust balance</PrimaryButton>
        </>}>
        <div className="rp-stack" style={{ gap: 20 }}>
          <div>
            <span className="rp-label">Full code</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 4 }}>
              <span className="rp-mono" style={{ fontSize: "var(--rp-text-lg)", overflowWrap: "anywhere" }}>{card.code || "—"}</span>
              {card.code && <SecondaryButton size="sm" icon={<Copy size={14} aria-hidden />} onClick={() => copy(card.code)}>Copy</SecondaryButton>}
            </div>
          </div>
          <dl className="gc-facts">
            {facts.map(([k, v]) => (
              <div key={k} data-lead={k === "Balance" || undefined}>
                <dt>{k}</dt><dd>{v}</dd>
              </div>
            ))}
          </dl>
          {card.message && <div><span className="rp-label">Message</span><blockquote style={{ margin: "4px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>“{card.message}”</blockquote></div>}
          {card.note && <div><span className="rp-label">Internal note</span><p style={{ margin: "4px 0 0", overflowWrap: "anywhere" }}>{card.note}</p></div>}
          <div>
            <span className="rp-label">History</span>
            {history.length === 0 ? <p className="rp-hint">Nothing recorded yet.</p> : (
              <ol style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: 8 }}>
                {history.map((h, i) => (
                  <li key={i} style={{ borderTop: "1px solid var(--rp-divider)", paddingTop: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{historyLabelOf(h)}</strong>
                      {historyAmount(h) ? <span className="rp-mono">{historyAmount(h)}</span> : null}
                    </div>
                    <div className="rp-hint">
                      {when(historyTime(h))}
                      {h.orderId ? <> · <a style={LINK} href={`#orders/${encodeURIComponent(h.orderId)}`}>Order {h.orderId}</a></> : null}
                      {h.bookingId ? <> · <a style={LINK} href="#bookings">Bookings</a></> : null}
                      {h.actor ? ` · ${h.actor}` : ""}
                    </div>
                    {h.reason && <div style={{ overflowWrap: "anywhere" }}>{h.reason}</div>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </Drawer>
      {sub === "adjust" && <AdjustDialog card={card} onClose={() => setSub(null)} onDone={() => { setSub(null); onChanged(); }} />}
      {sub === "expiry" && <ExpiryDialog card={card} onClose={() => setSub(null)} onDone={() => { setSub(null); onChanged(); }} />}
      {sub === "resend" && <ResendDialog card={card} onClose={() => setSub(null)} onDone={() => { setSub(null); onChanged(); }} />}
      {confirmNode}
    </>
  );
}

export function GiftCards({ openId, onOpened }: { openId?: string | null; onOpened?: () => void }) {
  const [cards, setCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(openId || null);
  const [issuing, setIssuing] = useState(false);
  // Switched off by the platform: the cards already out there are looked after, and no new one is made.
  const noNew = useAdminFeatures().off.includes("giftcards");
  const [importing, setImporting] = useState(false);

  const load = async () => {
    setFailed(false);
    try {
      const list = await adminApi.getGiftCards();
      setCards(list.sort((a, b) => createdTime(b) - createdTime(a)));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);
  // Links such as /admin#gift-cards/<id> (from an order) open that card.
  useEffect(() => { if (openId) { setSelectedId(openId); onOpened?.(); } }, [openId]);

  const refreshOne = async (id: string) => {
    try {
      const fresh = await adminApi.getGiftCard(id);
      if (fresh) setCards((list) => list.map((c) => (c.id === id ? fresh : c)));
    } catch { load(); }
  };

  const rows = useMemo(() => cards.map((c) => ({ card: c, status: giftCardStatus(c) })), [cards]);
  const selected = cards.find((c) => c.id === selectedId) || null;
  const [show, setShow] = useState<"all" | "active" | "used" | "stopped">("all");

  const kindOf = (key: string) => (key === "active" || key === "used" ? key : "stopped");
  const countOf = (k: string) => rows.filter((r) => kindOf(r.status.key) === k).length;
  const toSpend = rows.reduce((sum, r) => sum + (r.status.key === "active" ? Number(r.card.balanceMinor) || 0 : 0), 0);
  const [query, setQuery] = useState("");
  const shownRows = rows.filter((r) => (show === "all" || kindOf(r.status.key) === show) && matchesGiftCard(r.card, query));

  if (loading) return <LoadingState label="Loading gift cards…" />;
  if (failed) return <ErrorState description="Gift cards could not be loaded. Try again in a moment." onRetry={() => { setLoading(true); load(); }} />;

  const issueButton = <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={() => setIssuing(true)}>Issue gift card</PrimaryButton>;
  const importButton = <SecondaryButton icon={<Upload size={16} aria-hidden />} onClick={() => setImporting(true)}>Bring gift cards over</SecondaryButton>;

  // The mockup: Issue gift card by the title (Bring gift cards over beside it, so a shop that already has a card can
  // still move the rest in), then the cards themselves, newest first: mint ones were bought, lilac ones issued by the shop,
  // sky ones brought over. A card that can't be spent is white and says why. Opening one shows its code and history.
  return (
    <div className="rp-stack">
      {cards.length > 0 && !noNew && <PageActions><MoreMenu actions={[{ label: "Bring gift cards over", onSelect: () => setImporting(true) }]} /><PrimaryButton onClick={() => setIssuing(true)}>Issue gift card</PrimaryButton></PageActions>}
      {cards.length === 0 ? (
        <SectionCard>
          <EmptyState sketch="cards" icon="🎁" title="No gift cards yet"
            description="Gift cards you sell or give away show here."
            action={<div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>{issueButton}{importButton}</div>} />
        </SectionCard>
      ) : (
        <>
        <div className="rp-ftabs-bar">
          <FilterTabs label="Which gift cards" value={show} onChange={setShow} tabs={[
            { id: "all", label: "All", count: rows.length },
            { id: "active", label: "To spend", count: countOf("active") },
            { id: "used", label: "Spent", count: countOf("used") },
            { id: "stopped", label: "Stopped", count: countOf("stopped") },
          ]} />
          {toSpend > 0 && <p className="gc-total">{formatMinor(toSpend)} still to spend</p>}
          <SearchField label="Search gift cards" placeholder="Name or last four" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {shownRows.length === 0 ? <SectionCard><EmptyState icon="🎁" title="None like that" description={query ? "Check the spelling, or clear the search." : "Pick another filter to see your other gift cards."} /></SectionCard> :
        <ul className="gc-list" aria-label="Gift cards">
          {shownRows.map(({ card, status }) => {
            const live = status.key === "active";
            const tone = !live ? undefined : card.source === "order" ? "mint" : card.source === "import" ? "sky" : "lilac";
            return (
              <li key={card.id} className="gc" data-tone={tone} onClick={() => setSelectedId(card.id)}>
                <div className="gc-top">
                  <button type="button" className="gc-name" onClick={(e) => { e.stopPropagation(); setSelectedId(card.id); }} aria-label={`Open gift card ending ${card.last4}`}>{card.recipientName || card.recipientEmail || "No name"}</button>
                  <span className="gc-code">{maskedCode(card)}</span>
                </div>
                <p className="gc-left">{formatMinor(card.balanceMinor)}</p>
                <Meter value={Number(card.balanceMinor) || 0} of={Number(card.initialMinor) || 0} label={`${formatMinor(card.balanceMinor)} left of ${formatMinor(card.initialMinor)}`} />
                <div className="gc-foot"><span>left of {formatMinor(card.initialMinor)}</span><span>{cardNote(card, status)}</span></div>
              </li>
            );
          })}
          {show === "all" && !query && !noNew && <li className="gc-give"><button type="button" onClick={() => setIssuing(true)}><strong>Give a gift card</strong><span>As a thank you, a prize or to put something right</span></button></li>}
        </ul>}
        </>
      )}
      {selected && <CardDrawer key={selected.id} card={selected} onClose={() => setSelectedId(null)} onChanged={() => refreshOne(selected.id)} />}
      {selectedId && !selected && !loading && (
        <Dialog open onClose={() => setSelectedId(null)} title="Gift card not found" footer={<PrimaryButton onClick={() => setSelectedId(null)}>Close</PrimaryButton>}>
          <p className="rp-card-desc" style={{ margin: 0 }}>That gift card isn't in the list. It may still be being created — reload in a moment.</p>
        </Dialog>
      )}
      {issuing && <IssueDialog onClose={() => setIssuing(false)} onIssued={load} />}
      {importing && <ImportDialog onClose={() => setImporting(false)} onDone={load} />}
    </div>
  );
}
