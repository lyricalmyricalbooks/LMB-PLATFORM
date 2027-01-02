// Tax & Bookkeeping › Shares and royalties (round two, 24 December 2026), for any shop that sells someone else's work: what
// is owed to makers and to whom, the year-end slips, and everyone with how much of what they earned is paid. A maker's
// products are one row and one payment. Figures: makers.ts and yearSlips.ts. A bookkeeper sees it without the buttons.
import { UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { slipsDue, type TaxCountry } from "../../../shared/taxDates";
import { usePhotoFinder } from "../productPhotos";
import { BoardTile, FilterTabs, ListCard, Photo } from "../riso/board";
import { EmptyState, PrimaryButton, SearchField, SecondaryButton, useConfirm } from "../riso/components";
import { withDateDone } from "./incomeTax";
import { MakerDrawer, type DrawerTab, type Pages } from "./MakerDrawer";
import { makerPagesApi } from "./makerPagesApi";
import { makerKey } from "./makerView";
import { aheadOnly, makerList, owedTotals, progressWords, withShares, type Maker } from "./makers";
import { AddMakerDialog, longDay, PayDialog, SlipsDialog, StatementsDialog, type SaveState } from "./MakerWindows";
import { CheckLine } from "./MoneyOverview";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { stockistReceiptApi } from "./stockistReceipt";
import type { StockroomRecords } from "./stockroomData";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { EMAIL, makerDetailsOf, withMakerDetails, slipsYear, yearSlips, type MakerDetails } from "./yearSlips";
import "./moneyInOut.css";
import "./expenses.css";
import "./taxCentre.css";
import "./makers.css";

type Row = Record<string, any>;
type Tab = "all" | "owed" | "back";
type Win = null | { kind: "pay" | "back"; makers: Maker[] } | { kind: "statements" } | { kind: "slips" } | { kind: "add"; to?: Maker };
const COUNT = ["", "", "both", "all three", "all four", "all five"];

export function MakersView({ records, year: picked, today, currency, country, shop, toHome, onTaxCenter, onState, onBooks, onOpenBook, notes }: {
  records: StockroomRecords; year: string; today: string; currency: string; country: TaxCountry; /** The shop's name, for what makers are sent. */ shop: string;
  /** A payment in the shop's own currency, as the ledger counts it. */ toHome: (payment: { bookId: string; id: string }, currency: string, amount: number) => number;
  onTaxCenter?: (taxCenter: Row) => void; onState?: SaveState; onBooks?: (changes: Record<string, Row>) => void; onOpenBook?: (bookId: string) => void; notes?: React.ReactNode;
}) {
  const photoOf = usePhotoFinder();
  const canChange = !!(onTaxCenter && onState);
  const books = records.books as Row[], tc = (records.taxCenter || null) as Row | null;
  const makers = useMemo(() => makerList(records), [records]);
  const year = slipsYear(makers, country, picked, today);
  const slips = useMemo(() => yearSlips({ makers, taxCenter: tc, books, year, country, toHome }), [makers, tc, books, year, country, toHome]);
  const [tab, setTab] = useState<Tab>("all"), [query, setQuery] = useState(""), [win, setWin] = useState<Win>(null), [open, setOpen] = useState<{ id: string; tab: DrawerTab } | null>(null);
  const [note, setNote] = useState<SaveNote | null>(null), [busy, setBusy] = useState(false);
  const [ask, confirmNode] = useConfirm();
  const [pages, setPages] = useState<Pages>(null);
  useEffect(() => {
    if (!canChange || !makers.length) return;
    let alive = true;
    makerPagesApi.list().then((p) => { if (alive) setPages(p); }, (e) => { if (alive) setPages(e?.code === "owner_only" ? "hidden" : "error"); });
    return () => { alive = false; };
  }, [canChange, makers.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const detailsOf = (key: string): MakerDetails => makerDetailsOf(tc, key, books);
  const emailOf = (m: Maker) => (m.key ? detailsOf(m.key).email : "");
  const owed = makers.filter((m) => m.owed > 0), back = makers.filter((m) => m.owed < 0), totals = owedTotals(makers);
  const listed = (tab === "owed" ? owed : tab === "back" ? back : makers).filter((m) => { const q = query.trim().toLowerCase(); return !q || `${m.name} ${m.products.map((p) => p.title).join(" ")}`.toLowerCase().includes(q); });

  async function saveSetup(mutate: (tc: Row | null) => Row, done: string): Promise<SaveNote> {
    setBusy(true);
    const r = await saveTaxCenter(mutate, done);
    if (r.ok && r.taxCenter) onTaxCenter?.(r.taxCenter);
    setBusy(false);
    return r.note;
  }
  /** Saves who made what and their part; the answer is what went wrong, or "". */
  async function saveShares(ids: string[], name: string, percent: number): Promise<string> {
    try {
      const r = await stockroomWriteApi.updateSetting("catalog", withShares(ids, name, percent));
      if (r.status !== "saved" && r.status !== "unchanged") return describeResult(r).text;
      const now = (r.value || {}) as Record<string, Row>;
      onBooks?.(Object.fromEntries(ids.filter((id) => now[id]).map((id) => [id, { author: now[id].author, profitTiers: now[id].profitTiers }])));
      return "";
    } catch (e) { return e instanceof Error ? e.message : "That didn’t save. Nothing was changed."; }
  }

  const due = longDay(slipsDue(country, Number(year))), slipsId = `slips:${year}`, slipsDone = !!tc?.incomeTax?.done?.[slipsId];
  const unsaid = slips.filter((s) => s.state === "ask"), nowhere = slips.filter((s) => s.state === "slip" && !s.details.address.trim()), askable = nowhere.filter((s) => EMAIL.test(s.details.email));
  async function askAddresses() {
    if (!(await ask({ title: askable.length === 1 ? `Ask ${askable[0].name} for their address?` : `Ask ${askable.length} makers for their address?`, message: `An email goes to ${askable.map((s) => s.name).join(", ")}, asking for their full name and mailing address. Their answer comes to your inbox.`, confirmLabel: askable.length === 1 ? "Send it" : "Send them", tone: "plain" }))) return;
    setBusy(true);
    let sent = 0;
    for (const s of askable) {
      try { await stockistReceiptApi.sendNote({ to: s.details.email, subject: `Your address for your ${year} tax slip`, text: `Hi ${s.name},\n\nWe’re getting ready to send you a tax slip for what ${shop || "we"} paid you in ${year}. Please reply with your full name and your mailing address.\n\nPlease don’t put your tax number in an email. We’ll ask you for it another way.\n\nThank you.` }); sent++; } catch { /* counted below */ }
    }
    setBusy(false);
    setNote(sent === askable.length ? { tone: "ok", text: sent === 1 ? "Sent. Add the address here when they answer." : `${sent} emails sent. Add each address here when they answer.` } : { tone: "error", text: `${askable.length - sent} of ${askable.length} didn’t send. Try again in a minute.` });
  }
  const openKey = (key: string, t: DrawerTab) => { const m = makers.find((x) => (x.key || x.id) === key); if (m) { setWin(null); setOpen({ id: m.id, tab: t }); } };
  const chosen = open ? makers.find((m) => m.id === open.id) : undefined;
  const done = (text: string) => { setWin(null); setOpen(null); setNote({ tone: "ok", text }); };

  const add = win?.kind === "add" ? <AddMakerDialog books={books} makers={makers} photoOf={photoOf} start={win.to ? { name: win.to.name, percent: win.to.products[0]?.percent ?? null } : undefined} onClose={() => setWin(null)}
    onSave={async (ids, name, percent, more) => {
      const why = await saveShares(ids, name, percent);
      if (why) return why;
      const key = makerKey(name);
      const kept = Object.keys(more).length ? await saveSetup((c) => withMakerDetails(c, key, more), "") : null;
      done(kept?.tone === "error" ? `${name} is added, but their email and payment kind didn’t save. Open them and add those again.` : win.to ? `Added to ${name}.` : `${name} is added. Their part of each sale is worked out from now on.`);
      return "";
    }} /> : null;

  if (!makers.length) return (
    <>
      {notes}
      {note && <p className="rp-sr-save" data-tone={note.tone} role="status">{note.text}</p>}
      <ListCard label="Makers"><EmptyState sketch="rows" title="Nobody gets a share yet" description="Sell something made by someone else? Add them and their part of each sale, and what you owe them is worked out for you."
        action={canChange && onBooks ? <PrimaryButton icon={<UserPlus size={17} aria-hidden />} onClick={() => setWin({ kind: "add" })}>Add a maker</PrimaryButton> : undefined} /></ListCard>
      {add}
    </>
  );

  const main = owed.filter((m) => m.currency === totals[0]?.currency), names = main.slice(0, main.length > 4 ? 3 : 4), rest = main.slice(names.length);
  return (
    <>
      {notes}
      <section className="rp-board rp-tc-top rp-mk-top" aria-label="What you owe your makers">
        <BoardTile title={owed.length ? "Owed to makers" : "Everyone is paid"} tone="lilac" className="rp-mk-owes">
          {owed.length ? <>
            <p className="rp-btile-big">{totals.map((t) => fmt(t.amount, t.currency)).join(" + ")}</p>
            <span className="rp-mk-bar" aria-hidden="true">{[...names, ...(rest.length ? [{ id: "rest", owed: rest.reduce((n, m) => n + m.owed, 0) }] : [])].map((m, i) => <i key={m.id} data-n={i} style={{ flexGrow: m.owed }} />)}</span>
            <ul className="rp-mk-names">{names.map((m, i) => <li key={m.id} data-n={i}><button type="button" onClick={() => setOpen({ id: m.id, tab: "money" })}>{m.name || m.products[0].title}</button><b>{fmt(m.owed, m.currency)}</b></li>)}
              {rest.length > 0 && <li data-n={names.length}><button type="button" onClick={() => setTab("owed")}>{rest.length} more</button><b>{fmt(rest.reduce((n, m) => n + m.owed, 0), main[0].currency)}</b></li>}</ul>
            {canChange && <div className="rp-ex-foot"><PrimaryButton onClick={() => setWin({ kind: "pay", makers: owed })}>{owed.length === 1 ? `Pay ${owed[0].name || "them"}` : `Pay ${COUNT[owed.length] || `all ${owed.length}`}`}</PrimaryButton></div>}
          </> : <p className="rp-btile-line">New sales add to what each maker earns, and it shows here.</p>}
        </BoardTile>
        <BoardTile title={`Year-end slips for ${year}`} className="rp-mk-slipstile" phone>
          <p className="rp-btile-note">{slips.length ? slipsDone ? "You marked these as sent." : `Totals per maker, with the box each goes in. Due ${due}.` : `Once you pay a maker in ${year}, their total for the year shows here.`}</p>
          {slips.length > 0 && <>
            <ul className="rp-ov-checks">
              <CheckLine ok={!unsaid.length} text={unsaid.length ? `${unsaid.length} ${unsaid.length === 1 ? "maker needs" : "makers need"} a payment type` : slips.length === 1 ? "Your maker has a payment type" : `${slips.length === 2 ? "Both" : `All ${slips.length}`} makers have a payment type`} action={unsaid.length && canChange ? <SecondaryButton size="sm" onClick={() => setWin({ kind: "slips" })}>Pick</SecondaryButton> : undefined} />
              {/* An accountant's copy holds no addresses, so nothing is said about them there. */}
              {canChange && (nowhere.length > 0 || slips.some((s) => s.state === "slip")) && <CheckLine ok={!nowhere.length} text={nowhere.length ? `${nowhere.length} ${nowhere.length === 1 ? "address" : "addresses"} missing` : "Every address is here"}
                action={nowhere.length ? askable.length ? <SecondaryButton size="sm" disabled={busy} onClick={() => void askAddresses()}>{askable.length === 1 ? "Ask" : "Ask them"}</SecondaryButton> : <SecondaryButton size="sm" onClick={() => openKey(nowhere[0].key, "details")}>Add</SecondaryButton> : undefined} />}
            </ul>
            <div className="rp-ex-foot"><SecondaryButton onClick={() => setWin({ kind: "slips" })}>See the slips</SecondaryButton></div>
          </>}
        </BoardTile>
      </section>

      <ListCard label="Makers" head={<>
        <FilterTabs<Tab> label="Show" value={tab} onChange={setTab} tabs={[{ id: "all", label: "Everyone", count: makers.length }, { id: "owed", label: "Owed", count: owed.length }, { id: "back", label: back.every(aheadOnly) ? "Paid ahead" : "They owe you", count: back.length }]} />
        {makers.length > 8 && <SearchField label="Find a maker" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />}
        {canChange && <span className="rp-mk-heads"><SecondaryButton onClick={() => setWin({ kind: "statements" })}>Send statements</SecondaryButton>{onBooks && <SecondaryButton onClick={() => setWin({ kind: "add" })}>Add a maker</SecondaryButton>}</span>}
      </>}>
        {note && <p className="rp-sr-save rp-mo-note" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
        {listed.length ? <ul className="rp-ex-list">{listed.map((m) => {
          const p = progressWords(m), first = m.products[0], ahead = aheadOnly(m);
          return (
            <li key={m.id} className="rp-ex-row rp-mk-row" data-tall="">
              <Photo src={photoOf({ id: first.bookId, title: first.title })} name={first.title} size={44} />
              <span className="rp-ex-what"><button type="button" className="rp-mk-open" onClick={() => setOpen({ id: m.id, tab: "money" })}>{m.name || "No name"}</button><small>{m.products.length === 1 ? `${first.title}${first.split ? `, shared ${first.split.replace(/ /g, "\u00a0")}` : ""}` : `${first.title} and ${m.products.length - 1} more`}</small></span>
              <span className="rp-mk-prog"><span className="rp-mk-track" aria-hidden="true"><i style={{ width: `${Math.min(100, p.part * 100)}%` }} /></span><small>{p.text}</small></span>
              <span className="rp-mk-do">{m.owed > 0 && canChange ? <SecondaryButton size="sm" aria-label={`Pay ${m.name || first.title}`} onClick={() => setWin({ kind: "pay", makers: [m] })}>Pay</SecondaryButton> : <SecondaryButton size="sm" aria-label={`Open ${m.name || first.title}`} onClick={() => setOpen({ id: m.id, tab: "money" })}>Open</SecondaryButton>}</span>
              <span className="rp-ex-sum"><b>{fmt(Math.abs(m.owed), m.currency)}</b><small data-tone={m.clash ? "error" : undefined}>{m.clash ? "Needs a look" : m.owed > 0 ? "owed" : m.owed < 0 ? ahead ? "paid ahead" : "they owe you" : "all paid"}</small></span>
            </li>
          );
        })}</ul> : <EmptyState inline title={query.trim() ? "Nobody by that name" : tab === "owed" ? "Everyone is paid" : "Nobody owes you"} />}
      </ListCard>

      {chosen && !win && <MakerDrawer key={chosen.id} maker={chosen} tab={open!.tab} details={detailsOf(chosen.key)} pages={canChange ? pages : "hidden"} photoOf={photoOf} shop={shop} onPages={setPages} onOpenBook={onOpenBook} onClose={() => setOpen(null)}
        onState={onState} onPay={canChange && !chosen.clash ? () => setWin({ kind: "pay", makers: [chosen] }) : undefined} onBack={canChange && !chosen.clash ? () => setWin({ kind: "back", makers: [chosen] }) : undefined}
        onAdd={canChange && onBooks ? () => setWin({ kind: "add", to: chosen }) : undefined} onShare={canChange && onBooks ? (id, percent) => saveShares([id], chosen.name, percent) : undefined}
        onDetails={canChange ? (change) => saveSetup((c) => withMakerDetails(c, chosen.key, change), "Details saved.") : undefined} />}
      {(win?.kind === "pay" || win?.kind === "back") && <PayDialog makers={win.makers} back={win.kind === "back"} books={books} emailOf={emailOf} shop={shop} today={today} onState={onState!} onDone={done} onClose={() => setWin(null)} />}
      {win?.kind === "statements" && <StatementsDialog makers={makers} emailOf={emailOf} shop={shop} today={today} onDone={done} onClose={() => setWin(null)}
        onEmails={async (list) => { await saveSetup((c) => list.reduce<Row>((t, e) => withMakerDetails(t, e.key, { email: e.email }), c || {}), ""); }} />}
      {win?.kind === "slips" && <SlipsDialog slips={slips} year={year} due={due} done={slipsDone} currency={currency} country={country} shop={shop} busy={busy} onOpen={(key) => openKey(key, "details")} onClose={() => setWin(null)}
        onKind={canChange ? (key, kind) => void saveSetup((c) => withMakerDetails(c, key, { kind }), "") : undefined} onSent={canChange ? (yes) => void saveSetup((c) => withDateDone(c, slipsId, yes ? new Date().toISOString() : ""), "") : undefined} />}
      {add}
      {confirmNode}
    </>
  );
}
