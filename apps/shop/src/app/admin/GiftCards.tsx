// Admin › Gift cards: every card the shop has sold or issued, its balance and history.
// Cards are read straight from Firestore (admin-only); every change (issue, disable, adjust,
// resend) goes through the server's giftCardAdmin action, which keeps balances and history right.
import { useAdminFeatures } from "./featuresApi";
import { recordMoveStep } from "./moveProgress";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Palette, Plus, Upload } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "./api";
import { copyText } from "./clipboard";
import {
  ActionMenu, PageActions, DestructiveButton, Dialog, Drawer, GhostButton, EmptyState, ErrorState, LoadingState, PrimaryButton,
  SearchField, SecondaryButton, SectionCard, StatusBadge, TextField, Toggle, useConfirm,
} from "./riso/components";
import {
  MAYBE_DONE, outcomeUnknown, createdTime, cardNote, dollarsToMinor, formatMinor, giftCardStatus, historyAmount, historyLabelOf, historyTime, maskedCode, matchesGiftCard,
} from "./giftCardsAdmin";
import { IssueDialog } from "./GiftCardIssue";
import { batches, readGiftCardFile, type GiftCardFile } from "./giftCardMove";
import { shopDate } from "../features/site/preorder";
import { SPREADSHEET_ACCEPT, readProblem, readSpreadsheet, type SpreadsheetRead } from "./spreadsheetFile";
import { GoogleSheetLink } from "./GoogleSheetLink";
import { FirstRows, SheetChoice } from "./SheetChoice";
import { MONEY_SIGN } from "./moneySign";
import { timeZoneWords } from "../features/site/shopTime";
import { MoreMenu } from "./riso/calm";
import { openInDesigner } from "./studioBridge";
import { Board, BoardTile, FilterTabs, Initials, Meter, PartBar, RankBars, TileList, TileRow } from "./riso/board";
import { giftCardNudge, giftCardNudges, giftCardTotals } from "./giftCardBoard";
import "./stockroom/boards.css";
import { Chips, FootSum, Pan } from "./riso/popup";
import { shopShortDay } from "./shopMoments";
import "./marketing.css";

const LINK = { color: "inherit", textDecoration: "underline", textUnderlineOffset: 2 } as const;

const when = (t: number) => shopShortDay(t || null) || "—";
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
  return <span>Given by you</span>;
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
  const [way, setWay] = useState<"add" | "take">("add");
  const [amount, setAmount] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  const [words, setWords] = useState("");
  const reason = why === "other" ? words : [why, words.trim()].filter(Boolean).join(". ");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const typed = dollarsToMinor(amount);
  const delta = way === "take" ? -typed : typed;
  const had = Number(card.balanceMinor) || 0;
  const after = Number.isFinite(delta) ? Math.max(0, had + delta) : had;
  const save = async () => {
    if (!Number.isFinite(typed) || typed <= 0) { setError(`Enter how much to ${way === "add" ? "add" : "take off"}, for example 10.`); return; }
    if (!reason.trim()) { setError("Say why. It is kept in the card's history."); return; }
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
      footerStart={<FootSum title={`${formatMinor(had)} → ${formatMinor(after)}`}>{way === "take" && Number.isFinite(typed) && typed > had ? "A card can't go below zero, so all of it comes off." : "The new balance works straight away."}</FootSum>}
      footer={<>
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={save} disabled={saving || locked}>{saving ? "Saving…" : way === "add" ? "Add money" : "Take money off"}</PrimaryButton>
      </>}>
      <div className="rp-pop">
        <Pan>
          <Chips label="What to do" hideLabel value={way} onChange={setWay} options={[{ value: "add", label: "Add money" }, { value: "take", label: "Take money off" }]} />
          <TextField label={`How much (${MONEY_SIGN})`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-autofocus />
          {way === "take" && had > 0 && <GhostButton size="sm" className="rp-pop-more" onClick={() => setAmount((had / 100).toFixed(2))}>All of it, {formatMinor(had)}</GhostButton>}
        </Pan>
        <Pan>
          <Chips label="Why" value={why} onChange={setWhy} options={(way === "add" ? ["Topped up by the customer", "A thank you", "Put right a mistake"] : ["Spent in person", "Put right a mistake"]).map((v) => ({ value: v, label: v })).concat({ value: "other", label: "Something else" })} />
          <TextField label={why === "other" ? "Why" : "Anything to add (optional)"} value={words} maxLength={250} onChange={(e) => setWords(e.target.value)} />
        </Pan>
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
    <Dialog open onClose={onClose} title={`${card.sendOn ? "Email it now" : "Resend email"} · ${maskedCode(card)}`}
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

  const nudge = giftCardNudge(card);
  const facts: Array<[string, React.ReactNode]> = [
    ["Balance", <strong key="b">{formatMinor(card.balanceMinor)} <span className="rp-hint">of {formatMinor(card.initialMinor)}</span></strong>],
    ["Status", <StatusBadge key="s" tone={status.tone}>{status.label}</StatusBadge>],
    ["Recipient", card.recipientName && card.recipientEmail ? <Fragment key="r">{card.recipientName}<small>{card.recipientEmail}</small></Fragment> : card.recipientName || card.recipientEmail || "—"],
    ...(card.senderName || card.purchaserEmail ? [["From", card.senderName || card.purchaserEmail] as [string, React.ReactNode]] : []),
    ["Source", <Source key="src" card={card} />],
    ["Expires", card.expiresOn ? day(card.expiresOn) : "Never"],
    ...(card.sendOn ? [["Goes out", card.sendError ? `${day(card.sendOn)}, but the email failed. It is tried again each morning for a week.` : `${day(card.sendOn)}, in the morning`] as [string, React.ReactNode]] : []),
    ["Created", when(createdTime(card))],
    ...(card.emailedAt ? [["Last emailed", when(Date.parse(card.emailedAt))] as [string, React.ReactNode]] : []),
  ];

  return (
    <>
      <Drawer open onClose={onClose} title={`Gift card ${maskedCode(card)}`} description={card.isTest ? "A test card. It only works while payments are in test mode." : undefined}
        footerStart={card.enabled === false
          ? <SecondaryButton disabled={busy} onClick={() => setEnabled(true)}>Enable</SecondaryButton>
          : <DestructiveButton disabled={busy} onClick={() => setEnabled(false)}>Disable</DestructiveButton>}
        footer={<>
          {/* Calmer admin (pop-up review): one main button, the rarer steps in More. */}
          <ActionMenu label="More" text="More" actions={[
            { label: "Change expiry", onSelect: () => { if (!busy) setSub("expiry"); } },
            { label: card.sendOn ? "Email it now" : "Resend email", onSelect: () => { if (!busy) setSub("resend"); } },
          ]} />
          <PrimaryButton disabled={busy} onClick={() => setSub("adjust")}>Adjust balance</PrimaryButton>
        </>}>
        <div className="rp-stack" style={{ gap: 20 }}>
          {nudge && (
            <div className="ds-keep">
              <p><strong>{nudge.note}</strong><span>{nudge.why === "unsent" ? "Send it now, or to another address." : "Emailing the code again is a friendly reminder."}</span></p>
              <SecondaryButton disabled={busy} onClick={() => setSub("resend")}>{nudge.why === "unsent" ? "Send it now" : "Email it again"}</SecondaryButton>
            </div>
          )}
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
          {card.note && <div><span className="rp-label">Your note</span><p style={{ margin: "4px 0 0", overflowWrap: "anywhere" }}>{card.note}</p></div>}
          <div>
            <span className="rp-label">History</span>
            {history.length === 0 ? <p className="rp-hint">Nothing recorded yet.</p> : (
              <ol style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "grid", gap: 8 }}>
                {history.map((h, i) => (
                  <li key={i} style={{ borderTop: "1px solid var(--rp-divider)", paddingTop: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <strong>{historyLabelOf(h)}</strong>
                      {historyAmount(h) ? <strong style={{ fontVariantNumeric: "tabular-nums" }}>{historyAmount(h)}</strong> : null}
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
  const totals = useMemo(() => giftCardTotals(cards), [cards]);
  const nudges = useMemo(() => giftCardNudges(cards), [cards]);
  const parts = [{ name: "Still to spend", n: totals.left, look: "ink" as const }, { name: "Spent", n: totals.spent, look: "accent" as const }, { name: "Stopped", n: totals.ended, look: "soft" as const }].filter((p) => p.n > 0);
  const ways = [{ key: "bought", name: "Bought", n: totals.bought }, { key: "given", name: "Given by you", n: totals.given }, { key: "brought", name: "Brought over", n: totals.brought }].filter((x) => x.n > 0);
  const [query, setQuery] = useState("");
  const shownRows = rows.filter((r) => (show === "all" || kindOf(r.status.key) === show) && matchesGiftCard(r.card, query));

  if (loading) return <LoadingState label="Loading gift cards…" />;
  if (failed) return <ErrorState description="Gift cards could not be loaded. Try again in a moment." onRetry={() => { setLoading(true); load(); }} />;

  const issueButton = <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={() => setIssuing(true)}>Give a gift card</PrimaryButton>;
  const importButton = <SecondaryButton icon={<Upload size={16} aria-hidden />} onClick={() => setImporting(true)}>Bring gift cards over</SecondaryButton>;

  // The mockup: Issue gift card by the title (Bring gift cards over beside it, so a shop that already has a card can
  // still move the rest in), then the cards themselves, newest first: mint ones were bought, lilac ones issued by the shop,
  // sky ones brought over. A card that can't be spent is white and says why. Opening one shows its code and history.
  return (
    <div className="rp-stack">
      <PageActions>
        <MoreMenu actions={[
          ...(cards.length > 0 && !noNew ? [{ label: "Bring gift cards over", onSelect: () => setImporting(true) }] : []),
          { label: "Design product page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "productPage", leftTab: "sections" }) },
        ]} />
        {cards.length > 0 && !noNew && <PrimaryButton onClick={() => setIssuing(true)}>Give a gift card</PrimaryButton>}
      </PageActions>
      {cards.length === 0 ? (
        <SectionCard>
          <EmptyState sketch="cards" icon="🎁" title="No gift cards yet"
            description="Gift cards you sell or give away show here."
            action={<div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>{issueButton}{importButton}</div>} />
        </SectionCard>
      ) : (
        <>
        {ways.length > 0 && (
          <Board label="Your gift cards at a glance">
            <BoardTile title="Still to spend" tone="mint" aside={`${totals.open} ${totals.open === 1 ? "card" : "cards"}`}>
              <p className="rp-btile-big">{formatMinor(totals.left)}</p>
              <div className="iv-levels">
                <PartBar tall parts={parts.map((p) => ({ key: p.name, name: p.name, value: p.n / 100, look: p.look }))} />
                <dl>{parts.map((p) => <div key={p.name} data-look={p.look}><dt>{p.name}</dt><dd>{Math.round((p.n / (totals.left + totals.spent + totals.ended)) * 100)}%</dd></div>)}</dl>
              </div>
            </BoardTile>
            {nudges.length ? (
              <BoardTile title="Worth a reminder" tone="apricot" phone>
                <TileList label="Gift cards worth a reminder">{nudges.slice(0, 3).map((n) => { const c = cards.find((x) => x.id === n.id); const name = c.recipientName || c.recipientEmail || "No name"; return <TileRow key={n.id} media={<Initials name={name} plain size={46} />} name={name} note={n.note} onOpen={() => setSelectedId(n.id)} />; })}</TileList>
              </BoardTile>
            ) : <BoardTile title="Worth a reminder" tone="lilac" art="gift"><p className="rp-btile-line">None are ending soon or sitting unused.</p></BoardTile>}
            <BoardTile title="How they came to be">
              <RankBars label="Gift cards by how they were made" rows={ways.map((x) => ({ key: x.key, name: x.name, value: x.n, text: formatMinor(x.n) }))} />
            </BoardTile>
          </Board>
        )}
        <div className="rp-ftabs-bar">
          <FilterTabs label="Which gift cards" value={show} onChange={setShow} tabs={[
            { id: "all", label: "All", count: rows.length },
            { id: "active", label: "To spend", count: countOf("active") },
            { id: "used", label: "Spent", count: countOf("used") },
            { id: "stopped", label: "Stopped", count: countOf("stopped") },
          ]} />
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
