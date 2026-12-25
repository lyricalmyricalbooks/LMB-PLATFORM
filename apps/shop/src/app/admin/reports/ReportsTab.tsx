// Analytics › Your reports (an extra feature, shared/extraFeatures.ts): a sentence the owner changes word by word, its
// answer beside it, and the ones they saved. The working out is reportModel.ts; approved design 24 December 2026.
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Download, PenLine, Star, UserRound } from "lucide-react";
import { SHOP_CURRENCY } from "../moneySign";
import { plainError } from "../plainError";
import { usePhotoFinder } from "../productPhotos";
import { useShopWords } from "../shopWords";
import type { Book, Order } from "../overview/overviewInsights";
import { money, moneyFigure } from "../overview/OverviewParts";
import { Initials, Photo } from "../riso/board";
import { ActionMenu, ConfirmDialog, Dialog, LoadingState, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { MoreMenu } from "../riso/calm";
import { answerReport, ordersBehind, BYS, FIRST, MEASURES, PERIODS, READY_MADE, reportCsv, reportLine, reportTitle, sameQuestion, showValue, suggestedName, WHOS, wordsOf, type Question, type ReportRow, type SavedReport } from "./reportModel";
import { reportsStore } from "./reportsStore";
import { orderFigures } from "../analytics/storyFigures";
import { FigureStory, orderFacts, OrderParts } from "../analytics/FigureStory";
import "./reports.css";

const SHOWN = 8;

function Pick<T extends string>({ label, choices, value, onPick, words }: { label: string; choices: Array<{ id: T; words: string }>; value: T; onPick: (id: T) => void; words: (text: string) => string }) {
  return <ActionMenu label={`${label}: ${words(wordsOf(choices, value))}`} text={words(wordsOf(choices, value))} actions={choices.map((c) => ({ label: words(c.words), checked: c.id === value, onSelect: () => onPick(c.id) }))} />;
}

export function ReportsTab({ orders, books, onDownload }: { orders: Order[] | null; books: Book[]; onDownload: (name: string, csv: string) => void }) {
  const w = useShopWords();
  const photo = usePhotoFinder();
  const [q, setQ] = useState<Question>(FIRST);
  const [saved, setSaved] = useState<SavedReport[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const [naming, setNaming] = useState<{ id?: string; name: string } | null>(null);
  const [removing, setRemoving] = useState<SavedReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<ReportRow | null>(null);
  const ask = useRef<HTMLElement>(null);

  const load = () => { setFailed(false); reportsStore.loadReports().then(setSaved, () => setFailed(true)); };
  useEffect(load, []);

  const answer = useMemo(() => (orders ? answerReport(q, orders, books) : null), [q, orders, books]);
  const list = saved?.length ? saved : READY_MADE;
  const lines = useMemo(() => new Map(orders ? list.map((r) => [r.id, reportLine(r, answerReport(r, orders, books), moneyFigure)]) : []), [list, orders, books]);
  const open = saved?.find((r) => sameQuestion(r, q));
  const change = (patch: Partial<Question>) => { setQ((was) => ({ ...was, ...patch })); setAll(false); };

  // On a phone the saved ones sit under the answer, so opening one brings the page back up to it.
  const openSaved = (r: SavedReport) => { change({ measure: r.measure, by: r.by, period: r.period, who: r.who }); requestAnimationFrame(() => ask.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" })); };

  const keep = async (change: (was: SavedReport[]) => SavedReport[], done: string) => {
    setBusy(true);
    try { setSaved(await reportsStore.changeReports(change)); toast.success(done); setNaming(null); setRemoving(null); }
    catch (err) { toast.error(plainError(err, "That didn't save. Try again")); }
    finally { setBusy(false); }
  };
  const save = () => {
    const name = naming?.name.trim();
    if (!name) return;
    if (naming?.id) void keep((was) => was.map((r) => (r.id === naming.id ? { ...r, name } : r)), "Renamed");
    else void keep((was) => [{ ...q, id: `r${Date.now().toString(36)}`, name }, ...was], "Saved to your reports");
  };

  if (!orders || !answer) return <LoadingState label="Reading your orders…" />;
  const rows = all ? answer.rows : answer.rows.slice(0, SHOWN);
  return (
    <><div className="rr-page rp-board">
      <section ref={ask} className="rr-ask" aria-label="What to show">
        <div className="rr-say">
          <span>Show me</span> <Pick label="Show" choices={MEASURES} value={q.measure} onPick={(measure) => change({ measure })} words={w} />
          <span>for each</span> <Pick label="For each" choices={BYS} value={q.by} onPick={(by) => change({ by })} words={w} />
          <span>in</span> <Pick label="When" choices={PERIODS} value={q.period} onPick={(period) => change({ period })} words={w} />
          <span>from</span> <Pick label="From" choices={WHOS} value={q.who} onPick={(who) => change({ who })} words={w} />
        </div>
        <footer>
          {!open && <PrimaryButton disabled={!saved} onClick={() => setNaming({ name: w(suggestedName(q)) })}><Star size={17} aria-hidden /> Save this report</PrimaryButton>}
          <SecondaryButton disabled={!answer.rows.length} onClick={() => onDownload(`${reportTitle(q).toLowerCase().replace(/ /g, "-")}.csv`, reportCsv(q, answer, SHOP_CURRENCY))}><Download size={17} aria-hidden /> Download</SecondaryButton>
          {open && <MoreMenu label={`More for ${open.name}`} actions={[{ label: "Rename", onSelect: () => setNaming({ id: open.id, name: open.name }) }, { label: "Delete", tone: "danger", onSelect: () => setRemoving(open) }]} />}
        </footer>
      </section>

      <section className="rr-out" data-phone="" aria-live="polite">
        <header><h2>{w(reportTitle(q))}</h2>{answer.rows.length > 0 && <strong>{showValue(q.measure, answer.total, moneyFigure)}</strong>}</header>
        {answer.rows.length ? <>
          <ol>{rows.map((r) => (
            <li key={r.key}>
              {q.by === "product" ? <Photo src={photo({ id: r.key, title: r.label })} name={r.label} size={54} /> : q.by === "customer" ? <Initials name={r.label} size={54} /> : null}
              <div><p><strong>{r.value > 0 ? <button type="button" className="rp-openname" onClick={() => setSeen(r)}>{r.label}</button> : r.label}</strong><b>{showValue(q.measure, r.value, money)}</b></p><i aria-hidden="true"><u style={{ width: `${r.width}%` }} /></i></div>
            </li>
          ))}</ol>
          {answer.rows.length > SHOWN && <SecondaryButton onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${answer.rows.length}`}</SecondaryButton>}
          <p className="rr-small">Orders on your website{q.measure === "sales" || q.measure === "average" ? ", before tax and delivery, less refunds" : ""}.</p>
        </> : <p className="rr-none">Nothing sold here yet. Try a longer time, or everyone.</p>}
      </section>

      <section className="rr-saved" data-phone="">
        <h2>{saved && !saved.length ? "Start from one of these" : "Your reports"}</h2>
        {failed ? <div className="rr-none"><p>Your saved reports couldn't be read.</p><SecondaryButton size="sm" onClick={load}>Try again</SecondaryButton></div>
          : !saved ? <LoadingState label="Opening…" />
            : list.map((r) => {
              const on = sameQuestion(r, q);
              return <button key={r.id} type="button" aria-pressed={on} onClick={() => openSaved(r)}>
                <Star size={19} fill={saved.length && !on ? "currentColor" : "none"} aria-hidden /><span><strong>{w(r.name)}</strong><em>{on ? "Open now" : lines.get(r.id)}</em></span></button>;
            })}
      </section>

      </div>
      {seen && <RowStory row={seen} q={q} orders={orders} books={books} onClose={() => setSeen(null)} />}
      {naming && <Dialog open size="sm" onClose={() => setNaming(null)} title={naming.id ? "Rename this report" : "Save this report"} mark={{ icon: <Star size={22} aria-hidden />, tone: "mint" }}
        footer={<><SecondaryButton onClick={() => setNaming(null)}>Cancel</SecondaryButton><PrimaryButton disabled={busy || !naming.name.trim()} onClick={save}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
        <form onSubmit={(e) => { e.preventDefault(); save(); }}><TextField label="Name" hint="It works out fresh figures each time you open it." maxLength={80} value={naming.name} onChange={(e) => setNaming({ ...naming, name: e.target.value })} /></form>
      </Dialog>}
      <ConfirmDialog open={!!removing} title="Delete this report?" message={`${removing?.name ?? ""} leaves your list. Your orders stay as they are.`} onCancel={() => setRemoving(null)}
        onConfirm={() => { const id = removing?.id; void keep((was) => was.filter((r) => r.id !== id), "Deleted"); }} />
    </>
  );
}

/** The orders behind one row of the answer. */
function RowStory({ row, q, orders, books, onClose }: { row: ReportRow; q: Question; orders: Order[]; books: Book[]; onClose: () => void }) {
  const w = useShopWords();
  const figures = useMemo(() => orderFigures(ordersBehind(q, row.key, orders, books), orders), [q, row.key, orders, books]);
  const [sold, ...rest] = orderFacts(figures);
  // The row's own figure leads; what the whole orders took can be more, when they held other things too.
  const own = { label: MEASURES.find((m) => m.id === q.measure)?.title ?? "", value: q.measure === "sales" || q.measure === "average" ? money(row.value) : row.value.toLocaleString("en-CA"), note: q.measure === "orders" ? undefined : sold?.note };
  return (
    <FigureStory title={row.label} description={w(`${reportTitle(q)}, ${wordsOf(PERIODS, q.period)}`)} onClose={onClose}
      facts={[own, ...(sold ? [{ ...sold, label: "Whole orders", note: "with tax and delivery" }] : []), ...(q.by === "customer" ? [] : rest.slice(1))]}
      steps={q.by === "product" && books.some((b) => String(b.id) === row.key) ? [{ key: "open", icon: <PenLine size={20} aria-hidden />, title: "Open it", note: "Photos, words and price", onClick: () => { window.location.hash = `#catalog/book/${encodeURIComponent(row.key)}`; } }]
        : q.by === "customer" && row.key ? [{ key: "person", icon: <UserRound size={20} aria-hidden />, title: "Open their page", note: "Everything they've bought", onClick: () => { window.location.hash = `#customers?q=${encodeURIComponent(row.key)}`; } }] : []}>
      <OrderParts figures={figures} bought={q.by !== "product"} />
    </FigureStory>
  );
}
