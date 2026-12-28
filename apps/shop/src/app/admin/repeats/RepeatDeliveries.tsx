// Orders › Repeat deliveries (24 December 2026): what goes out in the next week, what it brings in each month, whose card
// was refused, and everyone who gets something again and again. Rules and payments: functions/repeatOrders.js.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { repeatWords } from "../../../shared/repeatDeliveries";
import { BatchLabelsDialog } from "../BatchLabelsDialog";
import { labelBatchOf } from "../batchLabels";
import { moneyText } from "../eventsView";
import { getOrdersCached, invalidateOrders } from "../ordersCache";
import { plainError } from "../plainError";
import { usePhotoFinder } from "../productPhotos";
import { BigFigure, BoardTile, FilterTabs, InitialsStack, ListCard, Photo } from "../riso/board";
import { MoreMenu, NotesLine } from "../riso/calm";
import { Palette } from "lucide-react";
import { openInDesigner } from "../studioBridge";
import { EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SearchField, SecondaryButton, useConfirm } from "../riso/components";
import { repeatsApi, type RepeatChange, type RepeatList, type RepeatRow } from "./repeatsApi";
import { beads, cardLine, monthly, nextWeek, refusedWords, shownRows, tabOf, whatText, type RepeatTab } from "./repeatsView";
import "./repeats.css";

const PAGE = 40;
const TABS: Array<[RepeatTab, string]> = [["all", "All"], ["on", "Running"], ["paused", "Paused"], ["card", "Card problem"], ["ended", "Stopped"]];
const DONE: Record<RepeatChange, string> = { skip: "Skipped. We've moved it to the next one.", sooner: "It goes out with the next batch", pause: "Paused", resume: "Running again", stop: "Stopped" };

function Beads({ row, today }: { row: RepeatRow; today: string }) {
  const b = beads(row, today);
  return (
    <div className="rd-beads" data-warn={b.warn || undefined} data-quiet={b.quiet || undefined}>
      <span aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((n) => <span key={n}>{n > 0 && <u data-done={n <= b.done || undefined} />}<i data-next={n === b.done || undefined} data-skip={(b.skip && n === b.done - 1) || undefined} data-later={n > b.done || undefined} /></span>)}</span>
      <em>{b.text}</em>
    </div>
  );
}

export function RepeatDeliveries({ onOpenOrder, onOpenOrders, onOpenProducts }: { onOpenOrder: (id: string) => void; onOpenOrders: () => void; onOpenProducts: () => void }) {
  const [list, setList] = useState<RepeatList | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<RepeatTab>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [labels, setLabels] = useState<ReturnType<typeof labelBatchOf> | null>(null);
  const [busy, setBusy] = useState("");
  const [confirm, confirmNode] = useConfirm();
  const photo = usePhotoFinder();
  const rowsAt = useRef<HTMLDivElement>(null);
  const alive = useRef(true);

  const load = useCallback(async () => {
    setFailed(false);
    try { const found = await repeatsApi.list(); if (alive.current) setList(found); } catch { if (alive.current) setFailed(true); }
  }, []);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, [load]);

  const week = useMemo(() => (list ? nextWeek(list) : null), [list]);
  const rows = useMemo(() => (list ? shownRows(list, tab, search) : []), [list, tab, search]);

  if (failed) return <ErrorState title="Your repeat deliveries couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={() => { void load(); }} />;
  if (!list || !week) return <LoadingState label="Loading…" />;
  if (!list.deliveries.length) return (
    <EmptyState sketch="calendar" tone="mint" title="Sell something again and again"
      description="Coffee, candles, vitamins: anything people run out of. Turn on repeat deliveries in a product, and shoppers can have it sent every few weeks. Each one arrives here as an ordinary paid order."
      action={<PrimaryButton onClick={onOpenProducts}>Choose a product</PrimaryButton>} />
  );

  const change = async (r: RepeatRow, op: RepeatChange) => {
    const who = r.name || r.email || "This person";
    if (op === "stop" && !(await confirm({ title: `Stop ${who}'s deliveries?`, message: `Nothing more is sent or charged. ${who} can start again from your website.`, confirmLabel: "Stop them", tone: "danger" }))) return;
    if (op === "sooner" && !(await confirm({ title: `Send ${who}'s next one now?`, message: `Their card is charged ${moneyText(r.beforeTaxMinor, r.currency)} plus any tax, and it becomes an order to pack.`, confirmLabel: "Send it now" }))) return;
    setBusy(r.id);
    try {
      const next = await repeatsApi.change(r.id, op);
      if (!alive.current) return;
      setList((now) => now && { ...now, deliveries: now.deliveries.map((d) => (d.id === r.id ? next : d)) });
      toast.success(DONE[op]);
    } catch (err) { toast.error(refusedWords((err as { code?: unknown })?.code) || plainError(err, "That didn't save")); void load(); } finally { if (alive.current) setBusy(""); }
  };
  const todays = new Set(list.deliveries.filter((r) => r.lastOrderId && r.lastSentDay === list.today).map((r) => r.lastOrderId));
  const printToday = async () => {
    setBusy("labels");
    try {
      const orders = await getOrdersCached({ force: true });
      const mine = orders.filter((o) => todays.has(o.id));
      const batch = labelBatchOf(orders, new Set(mine.map((o) => o.id)));
      if (batch.act.length) { setLabels(batch); return; }
      const waiting = mine.filter((o) => !o.trackingNumber && !o.shippingLabel && !["shipped", "delivered"].includes(String(o.fulfillmentStatus || o.status || "")));
      if (!waiting.length) { toast.success("Today's repeat orders are already on their way"); return; }
      toast(waiting.length === 1 ? "Pack this order first, then buy its label here" : "Pack today's orders first, then their labels are ready to print");
      if (waiting.length === 1) onOpenOrder(waiting[0].id); else onOpenOrders();
    } catch (err) { toast.error(plainError(err, "Today's orders couldn't be loaded")); } finally { if (alive.current) setBusy(""); }
  };

  const month = monthly(list), card = cardLine(list);
  const counts = (id: RepeatTab) => (id === "all" ? list.deliveries.length : list.deliveries.filter((r) => tabOf(r) === id).length);
  const seeCards = () => { setTab("card"); setSearch(""); rowsAt.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return (
    <div className="rd-page">
      <PageActions>
        <SecondaryButton size="sm" icon={<Palette size={15} aria-hidden />} onClick={() => openInDesigner({ templateId: "productPage", leftTab: "sections" })}>Design product page</SecondaryButton>
      </PageActions>
      <div className="rd-lead" data-alone={!card.people || undefined}>
        <BoardTile tone="mint" className="rd-week" title="Next 7 days">
          <div className="rd-weekhead">
            <p className="rp-btile-big">{week.total ? `${week.total} to pack` : "Nothing to pack"}</p>
            {todays.size > 0 && <PrimaryButton disabled={busy === "labels"} onClick={() => { void printToday(); }}>{busy === "labels" ? "Getting them…" : "Print today's labels"}</PrimaryButton>}
          </div>
          <ul className="rd-days" tabIndex={0} aria-label="What goes out each day">
            {week.days.map((d) => (
              <li key={d.day} data-on={d.things.length > 0 || undefined}>
                <header><i>{d.name}</i><b>{d.date}</b></header>
                <div className="rd-pics">
                  {d.things.slice(0, 3).map((t) => <span key={t.key} title={`${t.title}, ${t.n}`}><Photo src={t.photo || photo({ id: t.id, title: t.title })} name={t.title} /><b>{t.n}</b><span className="rp-sr-only">{t.title}</span></span>)}
                  {d.things.length > 3 && <em>and {d.things.length - 3} more</em>}
                </div>
              </li>
            ))}
          </ul>
        </BoardTile>
        <div className="rd-side">
          <BoardTile tone="lilac" title="Coming in each month" art={card.people ? undefined : "coins"} phone>
            <BigFigure text={moneyText(month.minor, list.currency)} />
            <p className="rp-btile-note">From {month.people.length} {month.people.length === 1 ? "person" : "people"}</p>
            {month.people.length > 0 && <div className="rp-btile-foot"><InitialsStack names={month.people} size={40} /></div>}
          </BoardTile>
          {card.people > 0 && (
            <BoardTile tone="apricot" title="Card didn't go through" phone>
              <p className="rp-btile-big">{card.people} {card.people === 1 ? "person" : "people"}</p>
              <p className="rp-btile-note">{card.line}</p>
              <div className="rp-btile-foot"><SecondaryButton onClick={seeCards}>See who</SecondaryButton></div>
            </BoardTile>
          )}
        </div>
      </div>
      <div ref={rowsAt}>
        <ListCard label="Repeat deliveries" head={<>
          <FilterTabs label="Show" value={tab} onChange={(t) => { setTab(t); setShown(PAGE); }} tabs={TABS.filter(([id]) => id === "all" || id === "on" || id === tab || counts(id) > 0).map(([id, label]) => ({ id, label, count: counts(id) }))} />
          <SearchField label="Search repeat deliveries" placeholder="Name or product" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} />
        </>}>
          {rows.length ? (
            <ul className="rd-rows">
              {rows.slice(0, shown).map((r) => {
                const b = beads(r, list.today), first = r.lines[0];
                return (
                  <li key={r.id} data-ended={r.state === "ended" || undefined} aria-busy={busy === r.id || undefined}>
                    <Photo src={first?.photoUrl || photo({ id: first?.id, title: first?.title })} name={first?.title} size={56} />
                    <div className="rd-t">
                      <strong>{whatText(r)}</strong><em>{r.name || r.email}<span className="rd-phone">, {repeatWords(r.every).toLowerCase()}</span>{r.test ? ", practice" : ""}</em>
                      <em className="rd-phone" data-warn={b.warn || undefined}>{b.text}</em>
                    </div>
                    <span className="rd-note">{repeatWords(r.every)}</span>
                    <Beads row={r} today={list.today} />
                    <span className="rd-money">{moneyText(r.beforeTaxMinor, r.currency)}</span>
                    <MoreMenu label={`More for ${r.name || r.email}`} actions={[
                      r.state === "active" && !r.problem && { label: "Skip the next one", onSelect: () => { void change(r, "skip"); } },
                      r.state === "active" && !r.problem && { label: "Send the next one now", onSelect: () => { void change(r, "sooner"); } },
                      r.state === "active" && { label: "Pause", onSelect: () => { void change(r, "pause"); } },
                      r.state === "paused" && r.problem?.kind !== "card" && { label: "Start again", onSelect: () => { void change(r, "resume"); } },
                      !!r.lastOrderId && { label: "Open the last order", onSelect: () => onOpenOrder(r.lastOrderId) },
                      r.state !== "ended" && { label: "Stop", tone: "danger", onSelect: () => { void change(r, "stop"); } },
                    ]} />
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState inline title={search.trim() ? "Nobody matches that" : "Nothing here"} description={search.trim() ? "Try a shorter name, or a product." : "Try another tab."} />}
          {rows.length > shown && <div className="rd-more"><SecondaryButton onClick={() => setShown(shown + PAGE)}>Show more</SecondaryButton></div>}
        </ListCard>
      </div>
      {list.more && <NotesLine notes={["The first 500 repeat deliveries are shown and counted."]} />}
      {labels && <BatchLabelsDialog orders={labels.act} skipped={labels.skipped} onClose={(bought) => { setLabels(null); if (bought) invalidateOrders(); }} />}
      {confirmNode}
    </div>
  );
}
