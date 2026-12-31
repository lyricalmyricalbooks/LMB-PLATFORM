// Stockroom › Invoices › Quotes (on the board kit, like Invoices: one action per row, Create quote in the header). A quote is made in the invoice editor (`kind="quote"`), emailed from the shop's own
// address, and turned into a draft invoice in one click once the customer says yes. Rules in quoteMake.ts; every save
// goes through stockroomWrite.ts and its result is shown (WRITING.md).
import { useMemo, useRef, useState } from "react";
import { fmt } from "@stockroom/money.js";
import { shopShortDay } from "../shopMoments";

import { BigFigure, Board, BoardTile, Donut, FilterTabs, Initials, InitialsStack, ListCard, TileList, TileRow } from "../riso/board";
import { ActionMenu, Dialog, EmptyState, PageActions, PrimaryButton, SecondaryButton, StatusBadge, useConfirm } from "../riso/components";
import { useShopWords } from "../shopWords";
import { InvoiceEditor, invoiceSettingsOf, useShopNameForInvoices, type InvoiceNotice } from "./InvoiceDialogs";
import { newInvoiceId, stockistNames, todayText, type InvoiceForm } from "./invoiceMake";
import { invoicePage, printInvoice } from "./invoicePaper";
import type { NativePageProps } from "./nativePages";
import {
  acceptQuoteChange, blankQuote, declineQuoteChange, formFromQuote, inQuoteFilter, invoiceNumberFor, markQuoteSentChange, quoteEmail, quoteList,
  quotesSummary, QUOTE_FILTERS, reopenQuoteChange, type QuoteFilter, type QuoteRow,
} from "./quoteMake";
import { RecordsGate } from "./RecordsGate";
import { stockistReceiptApi } from "./stockistReceipt";
import type { StockroomRecords } from "./stockroomData";
import { moneyText } from "./stockists";
import { daysSinceSent, quoteFollowUp } from "./moneyStories";
import { Heads } from "../riso/popup";
import { WriteNote } from "./WriteNote";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import "./money.css";
import "./sales.css";
import "./stockroom.css";
import "./stockists.css";
import "./boards.css";
import { GoToProducts } from "../GoToProducts";

type Rec = Record<string, any>;

export function QuotesPage({ load, onOpen }: Partial<NativePageProps> & { load?: () => Promise<StockroomRecords> }) {
  return <RecordsGate what="quotes" load={load}>{(records) => <QuotesBoard initial={records} onOpen={onOpen} />}</RecordsGate>;
}

const STATUS: Record<QuoteRow["status"], { tone: "neutral" | "info" | "success" | "danger" | "warning"; word: string }> = {
  draft: { tone: "neutral", word: "Draft" }, sent: { tone: "info", word: "Waiting" }, accepted: { tone: "success", word: "Accepted" },
  declined: { tone: "neutral", word: "Declined" }, expired: { tone: "warning", word: "Expired" },
};
const badge = (r: QuoteRow) => <StatusBadge tone={STATUS[r.status].tone} glyph={false}>{STATUS[r.status].word}</StatusBadge>;

async function saveBook(bookId: string, mutate: (s: Rec) => Rec, done: string): Promise<{ ok: true; state: Rec; notice: InvoiceNotice } | { ok: false; notice: InvoiceNotice }> {
  try {
    const result = await stockroomWriteApi.saveBookState(bookId, mutate);
    const said = describeResult(result);
    if (result.status === "refused" || result.status === "failed") return { ok: false, notice: { tone: "error", lines: [said.text, "Nothing was changed."] } };
    return { ok: true, state: result.state as Rec, notice: { tone: said.tone, lines: said.tone === "ok" ? [done] : [done, said.text] } };
  } catch (error) {
    return { ok: false, notice: { tone: "error", lines: [error instanceof Error ? error.message : "That didn't save. Try again.", "Nothing was changed."] } };
  }
}

function Note({ notice }: { notice: InvoiceNotice }) {
  return <div className="rp-sk-notice" data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>{notice.lines.map((l) => <p key={l}>{l}</p>)}</div>;
}

/** A waiting quote nobody has answered for this many days is worth a nudge. */
const NUDGE_AFTER = 5;
const ago = (n: number) => (n === 0 ? "Sent today" : n === 1 ? "Sent yesterday" : `Sent ${n} days ago`);

type Open = { kind: "edit"; form: InvoiceForm } | { kind: "view"; id: string };

export function QuotesBoard({ initial, onOpen }: { initial: StockroomRecords; onOpen?: NativePageProps["onOpen"] }) {
  const w = useShopWords();
  const [records, setRecords] = useState(initial);
  const shopName = useShopNameForInvoices();
  const settings = invoiceSettingsOf(records, shopName);
  const rows = useMemo(() => quoteList(records), [records]);
  const summary = useMemo(() => quotesSummary(rows), [rows]);
  const [filter, setFilter] = useState<QuoteFilter>("all");
  const [open, setOpen] = useState<Open | null>(null);
  const [notice, setNotice] = useState<InvoiceNotice | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [following, setFollowing] = useState<string | null>(null);
  const [shown, setShown] = useState(10);
  const [ask, confirmNode] = useConfirm();
  // One invoice id per quote being accepted, fixed before the first try, so a retry can't make two invoices.
  const invoiceIds = useRef(new Map<string, string>());
  const stateSaved = (bookId: string, state: Rec) => setRecords((r) => ({ ...r, states: { ...r.states, [bookId]: state } }));
  const listed = rows.filter((r) => inQuoteFilter(r, filter));
  const current = open?.kind === "view" ? rows.find((r) => r.id === open.id) || null : null;
  const canMake = records.books.length > 0;
  const mailOf = (r: QuoteRow) => quoteEmail(r.quote, settings, r.code).to;
  const chasing = following ? rows.find((r) => r.id === following && r.status === "sent") || null : null;
  // The email has gone by now, so a failed save says that only the note is missing.
  const followed = async (r: QuoteRow, to: string) => {
    const res = await saveBook(r.ownerBookId, markQuoteSentChange(r.id, Date.now(), { to }), `Follow-up sent to ${to}.`);
    if (res.ok) stateSaved(r.ownerBookId, res.state);
    setNotice(res.ok ? res.notice : { tone: "warn", lines: [`The follow-up went to ${to}, but couldn't be noted on the quote.`, ...res.notice.lines] });
  };
  const nudge = (r: QuoteRow) => {
    const since = r.status === "sent" ? daysSinceSent(r, Date.now()) : null;
    if (since === null) return null;
    const to = mailOf(r);
    if (since < NUDGE_AFTER) return null;
    return <Heads title={`${since} days with no answer`} action={to ? <SecondaryButton size="sm" onClick={() => { setNotice(null); setFollowing(r.id); }}>Follow up</SecondaryButton>
      : <SecondaryButton size="sm" onClick={() => setOpen({ kind: "edit", form: formFromQuote(records, r) })}>Add their email</SecondaryButton>}>{r.validUntil ? `Good until ${shopShortDay(r.validUntil)}` : "A short note often gets a reply"}</Heads>;
  };

  const run = async (r: QuoteRow, mutate: (s: Rec) => Rec, done: string) => {
    if (acting) return false;
    setActing(r.id); setNotice(null);
    const res = await saveBook(r.ownerBookId, mutate, done);
    setActing(null);
    setNotice(res.notice);
    if (res.ok) stateSaved(r.ownerBookId, res.state);
    return res.ok;
  };
  const accept = async (r: QuoteRow) => {
    if (!(await ask({ title: `Turn ${r.num || "this quote"} into an invoice?`, message: `A draft invoice for ${fmt(r.total, r.code)} to ${r.billedTo} is made with the same lines. You can check it, then send it.`, confirmLabel: "Make the invoice" }))) return;
    const invoiceId = invoiceIds.current.get(r.id) || newInvoiceId(Date.now());
    invoiceIds.current.set(r.id, invoiceId);
    const num = invoiceNumberFor(records, r, settings);
    const ok = await run(r, acceptQuoteChange(records, r, { invoiceId, num, now: Date.now(), today: todayText() }), `${r.num || "The quote"} is accepted. Invoice ${num} is waiting as a draft under Invoices.`);
    if (ok) setOpen(null);
  };
  const email = async (r: QuoteRow) => {
    const mail = quoteEmail(r.quote, settings, r.code);
    if (!mail.to) { setNotice({ tone: "warn", lines: ["No email address on this quote. Edit it to add one."] }); return; }
    if (!(await ask({ title: `Email ${r.num || "this quote"}?`, message: `It goes to ${mail.to} from your shop's address, with the lines and the total.`, confirmLabel: "Send it" }))) return;
    if (acting) return;
    setActing(r.id); setNotice(null);
    try { await stockistReceiptApi.sendNote(mail); }
    catch (e) { setActing(null); setNotice({ tone: "error", lines: [`The quote wasn't sent: ${e instanceof Error ? e.message : "try again in a minute."}`] }); return; }
    setActing(null);
    const res = await saveBook(r.ownerBookId, markQuoteSentChange(r.id, Date.now(), { to: mail.to }), `${r.num || "Quote"} emailed to ${mail.to}.`);
    if (!res.ok) { setNotice({ tone: "warn", lines: [`${r.num || "The quote"} was emailed to ${mail.to}, but couldn't be marked sent.`, ...res.notice.lines] }); return; }
    stateSaved(r.ownerBookId, res.state); setNotice(res.notice);
  };

  const action = (r: QuoteRow) => {
    if (r.status === "draft") return <SecondaryButton size="sm" busy={acting === r.id} disabled={!!acting} onClick={() => run(r, markQuoteSentChange(r.id, Date.now()), `${r.num || "Quote"} is marked sent.`)} aria-label={`Mark ${r.num} sent`}>Mark sent</SecondaryButton>;
    if (r.status === "sent" || r.status === "expired") return <SecondaryButton size="sm" busy={acting === r.id} disabled={!!acting} onClick={() => accept(r)} aria-label={`Turn ${r.num} into an invoice`}>Make invoice</SecondaryButton>;
    if (r.status === "accepted" && r.invoiceNum) return <span className="rp-hint">Invoice {r.invoiceNum}</span>;
    return null;
  };
  const view = (r: QuoteRow) => { setNotice(null); setOpen({ kind: "view", id: r.id }); };
  const waiting = rows.filter((r) => r.status === "sent").sort((x, y) => (x.validUntil || "9").localeCompare(y.validUntil || "9"));
  const acceptedAt = (r: QuoteRow) => Number(r.quote.acceptedAt) || 0;
  const wonLately = rows.filter((r) => r.status === "accepted" && acceptedAt(r) >= Date.now() - 30 * 86_400_000).sort((x, y) => acceptedAt(y) - acceptedAt(x));
  const answered = summary.counts.accepted + summary.counts.declined + summary.counts.expired;

  if (open?.kind === "edit") {
    return <InvoiceEditor kind="quote" records={records} settings={settings} start={open.form} onClose={() => setOpen(null)}
      onSaved={(bookId, state, n) => { stateSaved(bookId, state); setNotice(n); setOpen(null); }} />;
  }
  return (
    <div className="rp-sk">
      <PageActions>
        {canMake && <PrimaryButton onClick={() => { setNotice(null); setOpen({ kind: "edit", form: blankQuote(records, settings, { person: !stockistNames(records).length }) }); }}>Create quote</PrimaryButton>}
      </PageActions>
      {notice && <Note notice={notice} />}
      {rows.length ? <>
        {/* Restyle, 23 December 2026: the quote to follow up first, then what was won and how often a quote is. */}
        <Board label="Quotes at a glance">
          <BoardTile title="Waiting on a reply" tone={waiting.length ? "sky" : undefined}>
            {waiting.length ? <BigFigure text={moneyText(summary.waiting)} /> : <p className="rp-btile-big" data-size="words">No quote is waiting</p>}
            {waiting.length
              ? <TileList label="Waiting on a reply, first to run out">{waiting.slice(0, 3).map((r) => <TileRow key={r.id} media={<Initials name={r.billedTo} plain />} name={r.billedTo} note={[fmt(r.total, r.code), daysSinceSent(r, Date.now()) === null ? "" : ago(daysSinceSent(r, Date.now())!).toLowerCase()].filter(Boolean).join(", ")} onOpen={() => view(r)} />)}</TileList>
              : <p className="rp-btile-note">Send one and it waits here until they answer.</p>}
          </BoardTile>
          <BoardTile title="Won in the last 30 days" tone="mint">
            <p className="rp-btile-big" data-size="money">{moneyText(summary.won30) || "Nothing yet"}</p>
            {wonLately[0] && <p className="rp-btile-note">Last from {wonLately[0].billedTo}</p>}
            {wonLately.length > 0 && <div className="rp-btile-foot"><InitialsStack names={[...new Set(wonLately.map((r) => r.billedTo))]} /></div>}
          </BoardTile>
          <BoardTile title="How often they say yes">
            {answered ? <Donut share={summary.counts.accepted / answered} part="Yes" rest="No, or ran out" />
              : <p className="rp-btile-empty">Shows once a customer has answered a quote.</p>}
          </BoardTile>
        </Board>
        <ListCard label="Quotes" head={<FilterTabs<QuoteFilter> label="Show quotes" value={filter} onChange={(f) => { setFilter(f); setShown(10); }}
          tabs={QUOTE_FILTERS.filter((f) => f.id === "all" || f.id === filter || summary.counts[f.id] > 0).map((f) => ({ id: f.id, label: f.label, count: summary.counts[f.id] }))} />}>
          {listed.length ? <>
            <table className="rp-listtable">
              <caption className="rp-sr-only">Quotes</caption>
              <thead><tr>
                <th scope="col" colSpan={2}>Customer</th>
                <th scope="col" className="rp-wide">Date</th>
                <th scope="col" className="rp-wide">Status</th>
                <th scope="col" className="rp-num">Amount</th>
                <th scope="col" className="rp-wide"><span className="rp-sr-only">What to do</span></th>
              </tr></thead>
              <tbody>{listed.slice(0, shown).map((r) => (
                <tr key={r.id} data-open="" onClick={() => view(r)}>
                  <td className="sb-pic"><Initials name={r.billedTo} /></td>
                  <td><button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); view(r); }} aria-label={`Open ${r.num || "quote"} for ${r.billedTo}`}>{r.billedTo}</button>
                    <span className="rp-row-sub">{r.num || "Quote"}{!r.person && <span className="rp-wide-only">, stockist</span>}</span></td>
                  <td className="rp-wide">{r.date ? shopShortDay(r.date) : "—"}</td>
                  <td className="rp-wide">{badge(r)}{(r.status === "sent" || r.status === "expired") && r.validUntil && <span className="rp-row-sub">{r.status === "sent" ? "Good until" : "Ran out"} {shopShortDay(r.validUntil)}</span>}</td>
                  <td className="rp-num">{fmt(r.total, r.code)}<span className="rp-narrow"><span className="rp-row-sub">{STATUS[r.status].word}</span></span></td>
                  <td className="rp-wide sb-acts" onClick={(e) => e.stopPropagation()}>{action(r)}</td>
                </tr>
              ))}</tbody>
            </table>
            {listed.length > shown && <div className="sb-more"><SecondaryButton size="sm" onClick={() => setShown((n) => n + 20)}>Show more ({listed.length - shown} left)</SecondaryButton></div>}
          </> : <EmptyState inline icon="📝" title="Nothing here" description="No quotes with this status." />}
        </ListCard>
      </> : <section className="rp-card rp-reorder-card"><EmptyState sketch="rows" icon="📝" title="No quotes yet" description={w(canMake ? "Send a price before the sale. When they say yes, it becomes an invoice in one click." : "Add a book first, then send quotes from here.")} action={canMake ? undefined : <GoToProducts />} /></section>}
      {confirmNode}
      {current && (
        <Dialog open size="lg" onClose={acting ? () => undefined : () => setOpen(null)} title={current.num || "Quote"} description={`${current.billedTo} · ${fmt(current.total, current.code)} · ${STATUS[current.status].word}`}
          // Calmer admin (pop-up review): the next step as the main button, the rest in More.
          footer={<>
            <ActionMenu label="More" text="More" actions={[
              ...(current.status !== "accepted" ? [{ label: "Edit", onSelect: () => setOpen({ kind: "edit", form: formFromQuote(records, current) }) }] : []),
              ...(current.status === "draft" || current.status === "sent" || current.status === "expired" ? [{ label: "Email it", onSelect: () => email(current) }] : []),
              ...(current.status === "sent" || current.status === "expired" || current.status === "draft" ? [{ label: "They said no", onSelect: () => run(current, declineQuoteChange(current.id, Date.now()), `${current.num || "Quote"} is marked declined.`) }] : []),
              { label: "Print or save PDF", onSelect: () => printInvoice(current.quote, settings, todayText(), { quote: true }) },
            ]} />
            {current.status === "declined" ? <PrimaryButton onClick={() => run(current, reopenQuoteChange(current.id, Date.now()), `${current.num || "Quote"} is open again.`)} disabled={!!acting}>Open it again</PrimaryButton>
              : current.status === "accepted" ? (onOpen ? <PrimaryButton onClick={() => onOpen("invoices")}>Go to invoices</PrimaryButton> : null)
              : <PrimaryButton onClick={() => accept(current)} busy={acting === current.id}>Accepted: make invoice</PrimaryButton>}
          </>}>
          {notice && <Note notice={notice} />}
          {nudge(current)}
          {current.status === "accepted" && <p className="rp-hint">Accepted{current.quote.acceptedAt ? ` on ${shopShortDay(new Date(current.quote.acceptedAt).toLocaleDateString("en-CA"))}` : ""}. It became invoice {current.invoiceNum || "—"}.</p>}
          {Array.isArray(current.quote.emails) && current.quote.emails.length > 0 && <p className="rp-hint">Emailed {current.quote.emails.length === 1 ? "once" : `${current.quote.emails.length} times`}, last to {current.quote.emails[current.quote.emails.length - 1].to}.</p>}
          <iframe className="rp-inv-paper" title={`Quote ${current.num}`} srcDoc={invoicePage(current.quote, settings, todayText(), { quote: true })} />
        </Dialog>
      )}
      {chasing && <WriteNote title={`Follow up with ${chasing.billedTo}`} name={chasing.quote.storeContact || chasing.billedTo} to={mailOf(chasing)} about={mailOf(chasing)}
        ideas={[quoteFollowUp(chasing, settings.name || shopName, todayText())]} start={quoteFollowUp(chasing, settings.name || shopName, todayText())} onClose={() => setFollowing(null)} onSent={() => void followed(chasing, mailOf(chasing))} />}
    </div>
  );
}
