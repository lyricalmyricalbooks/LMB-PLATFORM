// Marketing › Search, the top of the page (one Search page, December 2026): Google's figures over time with the days words
// were changed marked on them, the one page worth fixing next, whether earlier fixes brought more people, and what people typed.
import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowDown, ArrowUp, CalendarClock, Check, Eye, FileText, House, LayoutGrid, Newspaper, Search, Tag, Ticket } from "lucide-react";
import type { SearchRow } from "./googleAnalytics";
import { TrendChart, type TrendPin, type TrendPoint } from "./analytics/charts";
import { Change, fmt } from "./analytics/parts";
import { BoardTile, Photo } from "./riso/board";
import { Dialog, InkButton, PrimaryButton, SecondaryButton } from "./riso/components";
import { GoogleSignInButton } from "../components/brand/BrandLogo";
import { placeText } from "./searchedWords";
import { GOOGLE_BUTTON_WORDS, RECONNECT_WORDS } from "./googleConnect";
import { TITLE_MAX, DESCRIPTION_MAX, type CheckKind } from "../../shared/searchCheck";
import type { SearchDay, SearchGrain } from "./searchOrder";
import { movedUp, type Climb } from "./searchClimb";
import type { Rival } from "./searchSales";
import "./search.css";
import "./searchFigures.css";

type Figure = "opened" | "seen" | "share";
const share = (clicks: number, seen: number) => (seen ? Math.round((clicks / seen) * 1000) / 10 : 0);
const FIGURES: { id: Figure; label: string }[] = [{ id: "opened", label: "Opened your shop" }, { id: "seen", label: "Seen on Google" }, { id: "share", label: "Opened, of 100 who saw it" }];

export function FiguresOverTime({ days, grain, now, before, period, compared, pins, quiet }: { days: SearchDay[]; grain: SearchGrain; /** Another period is being read. */ quiet?: boolean; now: { clicks: number; impressions: number }; before: { clicks: number; impressions: number }; period: string; compared: string; pins: TrendPin[] }) {
  const [figure, setFigure] = useState<Figure>("opened");
  const of = (f: Figure, clicks: number, seen: number) => (f === "opened" ? clicks : f === "seen" ? seen : share(clicks, seen));
  const points: TrendPoint[] = days.map((d) => ({ key: d.key, label: d.label, short: d.short, cur: of(figure, d.clicks, d.impressions), prev: of(figure, d.clicksBefore, d.impressionsBefore) }));
  return (
    <section className="an-main sf-figures" data-tone="mint" aria-label="From Google" aria-busy={quiet || undefined}>
      <div className="an-figures" role="tablist" aria-label="Pick a figure for the chart">
        {FIGURES.map((f) => {
          const pair = { cur: of(f.id, now.clicks, now.impressions), prev: of(f.id, before.clicks, before.impressions) };
          return <button key={f.id} type="button" role="tab" aria-selected={figure === f.id} className="an-figure" onClick={() => setFigure(f.id)}>
            <span className="an-figure-name">{f.label}</span><strong>{fmt(pair.cur)}</strong><Change pair={pair} /></button>;
        })}
      </div>
      {days.length > 1 && <div className="an-panel" data-first={figure === "opened" || undefined}>
        <TrendChart key={figure} label={`${FIGURES.find((f) => f.id === figure)!.label} per ${grain}`} whole={figure !== "share"} points={points} format={fmt} axis={fmt}
          now={period} before={before.impressions ? compared : null} pins={pins} />
      </div>}
    </section>
  );
}

/** What Google shows for a page now, small. */
export function GoogleCard({ site, title, words, photo, url }: { site: string; url: string; title: string; words: string; photo?: string }) {
  const cut = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t);
  return (
    <figure className="sf-google" aria-label="On Google now">
      <div className="sw-site"><i aria-hidden="true">{site.slice(0, 1).toUpperCase()}</i><span><b>{site}</b><small>{url}</small></span></div>
      <div className="sf-google-row"><div><p className="sw-title">{cut(title, TITLE_MAX)}</p><p className="sw-desc">{cut(words, DESCRIPTION_MAX) || "No description yet, so Google picks a line from the page."}</p></div>{photo && <Photo src={photo} name="" size={56} />}</div>
    </figure>
  );
}

/** The one page that would win the most visitors. */
export function NextFix({ name, why, card, action, onFix }: { name: string; why: string; card: ReactNode; action: string; onFix: () => void }) {
  return (
    <BoardTile title="Worth fixing next" tone="apricot" className="sf-next">
      <p className="rp-btile-big" data-size="name">{name}</p>
      <p className="rp-btile-line">{why}</p>
      {card}
      <div className="rp-btile-foot"><InkButton onClick={onFix}>{action}</InkButton></div>
    </BoardTile>
  );
}

const ICONS = { home: [House, "mint"], collection: [LayoutGrid, "lilac"], service: [CalendarClock, "apricot"], event: [Ticket, "apricot"], page: [FileText, "sky"], post: [Newspaper, "sky"], product: [Tag, "sky"] } as const;
/** A page's picture where it has no photo of its own. */
export function KindIcon({ kind }: { kind: CheckKind }) {
  const [Icon, tone] = ICONS[kind] || ICONS.page;
  return <span className="sp-icon" data-tone={tone} aria-hidden="true"><Icon size={20} /></span>;
}

export type FixResult = { key: string; name: string; kind: CheckKind; photo?: string; when: string; before: number; after: number | null; /** Days until there is something to compare. */ wait?: string };
/** Each page whose words were changed: how often it was opened in the four weeks before, and since. */
export function FixResults({ results }: { results: FixResult[] }) {
  const max = Math.max(1, ...results.map((r) => Math.max(r.before, r.after || 0)));
  const more = results.reduce((n, r) => n + (r.after === null ? 0 : r.after - r.before), 0);
  return (
    <BoardTile title="Did your fixes help?" aside={results.length ? "Four weeks before and after" : undefined} art={results.length ? undefined : "sheet"} chart="mint" className="sf-results">
      {!results.length ? <p className="rp-btile-empty">Change a page’s words and this shows if more people opened it.</p> : <>
        {more > 0 && <p className="rp-btile-big" data-size="words">{fmt(more)} more visits from the pages you fixed</p>}
        <ul className="sf-res">
          {results.map((r) => (
            <li key={r.key}>
              {r.kind === "product" ? <Photo src={r.photo} name={r.name} size={44} /> : <KindIcon kind={r.kind} />}
              <span className="sf-res-name"><b>{r.name}</b><small>Changed {r.when}</small></span>
              {r.after === null ? <span className="sf-res-wait">{r.wait}</span> : (
                <span className="sf-res-bars" role="img" aria-label={`Opened ${r.before} times before, ${r.after} times after`}>
                  <span data-was=""><i style={{ width: `${(r.before / max) * 100}%` }} /><em>{r.before}</em></span>
                  <span><i style={{ width: `${(r.after / max) * 100}%` }} /><em>{r.after}</em></span>
                </span>)}
            </li>
          ))}
        </ul>
      </>}
    </BoardTile>
  );
}

/** Places climbed or lost since the days before. */
function Moved({ by }: { by: number }) {
  if (!by) return null;
  const Arrow = by > 0 ? ArrowUp : ArrowDown;
  return <span className="sf-moved" data-down={by < 0 || undefined}><Arrow size={13} strokeWidth={2.6} aria-hidden="true" /><span className="rp-sr-only">{by > 0 ? "up" : "down"} </span>{Math.abs(by)}</span>;
}

const CARDS = 3, LAST = 20;
/** Where a search stands between the 20th place and the top, with the first page marked. */
function Ladder({ place, was }: { place: number; was?: number }) {
  const at = (n: number) => `${((LAST - Math.min(LAST, Math.max(1, n))) / (LAST - 1)) * 100}%`, up = movedUp(place, was) > 0;
  return (
    <div className="sf-ladder" aria-hidden="true" style={{ "--at": at(place), "--was": at(up ? was! : place), "--page": at(10) } as CSSProperties}>
      <span className="sf-ladder-line"><i />{up && <i data-was="" />}<b /></span>
      <span className="sf-ladder-ends"><span>20th</span><span>First page</span><span>1st</span></span>
    </div>
  );
}
/** The searches the shop nearly wins: its place, the page Google shows, and what still helps that page move up. */
export function ClimbHigher({ list, photoOf, actionOf }: { list: Climb[]; photoOf: (c: Climb) => string | undefined; actionOf: (c: Climb) => { label: string; does: () => void } | null }) {
  const [all, setAll] = useState(false);
  const cards = (some: Climb[]) => (
    <ul className="sf-climbs">{some.map((c) => {
      const does = actionOf(c);
      return (
        <li key={c.words}>
          <div className="sf-climb-top"><h3>{c.words}</h3><span className="sf-climb-place"><strong>{placeText(c.place)}</strong><Moved by={movedUp(c.place, c.was)} /></span></div>
          <Ladder place={c.place} was={c.was} />
          <p className="sf-climb-page">{c.row.item.kind === "product" ? <Photo src={photoOf(c)} name={c.row.item.title} size={36} /> : <KindIcon kind={c.row.item.kind} />}<span><b>{c.row.item.title}</b><small>Shown {fmt(c.seen)} times</small></span></p>
          <ul className="sf-climb-steps">{c.steps.map((s) => <li key={s.id} data-done={s.done || undefined}><span aria-hidden="true">{s.done && <Check size={12} strokeWidth={3.2} />}</span><span>{s.text}<span className="rp-sr-only">{s.done ? " (done)" : " (to do)"}</span></span></li>)}</ul>
          {does ? <SecondaryButton size="sm" onClick={() => { setAll(false); does.does(); }} aria-label={`${does.label}: ${c.row.item.title}`}>{does.label}</SecondaryButton>
            : <p className="sf-climb-done">All done here. A link from another website helps most now.</p>}
        </li>
      );
    })}</ul>
  );
  return (
    <BoardTile title="Climb higher on Google" aside="Searches where you’re nearly at the top" className={list.length > CARDS ? "sf-climb sf-climb-more" : "sf-climb"}>
      {cards(list.slice(0, CARDS))}
      {list.length > CARDS && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>See all {list.length}</SecondaryButton></div>}
      {all && <Dialog open onClose={() => setAll(false)} title="Climb higher on Google" mark={null} size="lg">{cards(list)}</Dialog>}
    </BoardTile>
  );
}

const FIRST = 6;
export function WordsPeopleTyped({ rows, moved, rivals, rivalAction, photoOf }: { rows: SearchRow[]; /** Places each search climbed since the days before. */ moved: (row: SearchRow) => number;
  /** Searches where two of the shop's pages compete. */ rivals?: Map<string, Rival[]>; rivalAction?: (row: Rival["row"]) => { label: string; does: () => void }; photoOf?: (p: { id: string; title: string }) => string | undefined }) {
  const [all, setAll] = useState(false);
  const [clash, setClash] = useState<string | null>(null);
  const pages = clash ? rivals?.get(clash) : undefined;
  const table = (list: SearchRow[]) => (
    <table className="sf-words">
      <thead><tr><th scope="col">Search</th><th scope="col">Your place</th><th scope="col">Seen</th><th scope="col">Opened</th></tr></thead>
      <tbody>{list.map((r) => <tr key={r.key}><td>{r.key}{rivals?.has(r.key) && <button type="button" className="sf-clash" onClick={() => { setAll(false); setClash(r.key); }}>{rivals.get(r.key)!.length} pages compete</button>}</td><td><span className="sf-place" data-top={r.position <= 5.4 || undefined}>{placeText(r.position)}</span><span className="sf-moved-cell"><Moved by={moved(r)} /></span></td><td>{fmt(r.impressions)}</td><td>{fmt(r.clicks)}</td></tr>)}</tbody>
    </table>
  );
  return (
    <BoardTile title="What people typed" className="sf-typed">
      {rows.length ? table(rows.slice(0, FIRST)) : <p className="rp-btile-empty">Google keeps very rare searches to itself. Words show here once a few people have used them.</p>}
      {rows.length > FIRST && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>See all {rows.length}</SecondaryButton></div>}
      {all && <Dialog open onClose={() => setAll(false)} title="What people typed" mark={null}>{table(rows)}</Dialog>}
      {pages && <Dialog open onClose={() => setClash(null)} title={`${pages.length} pages compete`} mark={null} size="lg" description={`When people type “${clash}”, Google can’t decide which of these to show`} footerStart={<span className="sf-foot-note">Pick the page you want people to land on. Then take those words out of the others’ titles and descriptions.</span>} footer={<PrimaryButton onClick={() => setClash(null)}>Done</PrimaryButton>}>
        <ul className="sf-lines">{pages.map(({ row, seen }) => { const does = rivalAction?.(row); return (
          <li key={row.key}>{row.item.kind === "product" ? <Photo src={photoOf?.({ id: row.item.id, title: row.item.title })} name={row.item.title} size={44} /> : <KindIcon kind={row.item.kind} />}
            <span><b>{row.item.title}</b><small>Shown {fmt(seen)} times for this search</small></span>
            {does && <SecondaryButton size="sm" onClick={() => { setClash(null); does.does(); }} aria-label={`${does.label}: ${row.item.title}`}>{does.label}</SecondaryButton>}</li>); })}</ul>
      </Dialog>}
    </BoardTile>
  );
}

/** Before Google is connected (or when it wants a new sign-in): the button is here, on the page it fills. */
export function ConnectGoogle({ again, busy, onConnect }: { again?: boolean; busy?: boolean; onConnect: () => void }) {
  return (
    <BoardTile title={again ? "Google" : "From Google"} tone={again ? "apricot" : "mint"} className="sf-connect"
      media={<div className="sf-demo" aria-hidden="true">
        <span className="sf-demo-ask"><Search size={18} strokeWidth={2.2} /><i /></span>
        <span className="sf-demo-row" data-you=""><b /><i /><i /></span><span className="sf-demo-row"><b /><i /></span>
        <span className="sf-demo-bars">{[26, 38, 34, 52, 60, 84].map((h, i) => <i key={i} style={{ height: `${h}%` }} data-on={i > 3 || undefined} />)}</span>
      </div>}>
      <p className="rp-btile-big" data-size="words">{again ? RECONNECT_WORDS.title : "See what people type before they find you"}</p>
      {again ? <p className="rp-btile-line">Your figures stopped until you do. Nothing is lost, and your shop keeps working.</p> : (
        <ul className="sf-points"><li><Search size={16} />The words that bring people in</li><li><Eye size={16} />Pages people see and skip</li><li><Check size={16} />Whether each fix brought more visits</li></ul>)}
      <div className="rp-btile-foot"><GoogleSignInButton onClick={onConnect} disabled={busy} aria-busy={busy || undefined}>{GOOGLE_BUTTON_WORDS}</GoogleSignInButton><span className="rp-btile-note">Free. Only you see your figures.</span></div>
    </BoardTile>
  );
}

/** Connected, and nobody has searched yet (or Google is still taking the shop in: `listed` is not yet true). */
export function GettingToKnow({ pages, listed, before }: { pages: number; listed?: boolean; /** People saw the shop earlier, just not in this period. */ before?: boolean }) {
  if (before) return <BoardTile title="From Google" tone="sky" art="globe" className="sf-new"><p className="rp-btile-big" data-size="words">Nobody saw your shop on Google in this time</p><p className="rp-btile-line">Pages with clear words are shown more often. Start with the ones below.</p></BoardTile>;
  const steps = [{ t: "Google is connected", done: true }, { t: pages === 1 ? "Google has your page" : `Google has your list of ${pages} pages`, done: !!listed, note: listed ? "" : "Usually within a day" }, { t: "First searches", note: "Often a few weeks for a new shop", done: false }];
  return (
    <BoardTile title="From Google" tone="sky" art="globe" className="sf-new">
      <p className="rp-btile-big" data-size="words">Google is getting to know your shop</p>
      <ol className="sf-steps">{steps.map((s) => <li key={s.t} data-done={s.done || undefined}><span aria-hidden="true">{s.done && <Check size={13} strokeWidth={3} />}</span><b>{s.t}</b>{s.note && <small>{s.note}</small>}</li>)}</ol>
    </BoardTile>
  );
}
export const GoogleSoon = () => (
  <BoardTile title="From Google" tone="sky" art="globe" className="sf-new">
    <p className="rp-btile-big" data-size="words">Figures from Google are coming soon</p>
    <p className="rp-btile-line">Everything else here already works, and helps Google show your shop.</p>
  </BoardTile>
);

export function GoogleBusy({ onRetry }: { onRetry: () => void }) {
  return (
    <BoardTile title="From Google" art="clock" chart="sky" className="sf-new">
      <p className="rp-btile-big" data-size="words">Google can’t answer just now</p>
      <p className="rp-btile-line">Your figures are safe. Everything below still works.</p>
      <div className="rp-btile-foot"><SecondaryButton onClick={onRetry}>Try again</SecondaryButton></div>
    </BoardTile>
  );
}
export const GoogleLoading = ({ small }: { small?: boolean }) => small ? <div className="rp-btile sf-loading" aria-hidden="true"><i /><i /><i /></div> : <div className="rp-btile sf-new sf-loading" role="status" aria-label="Asking Google what people searched"><i /><i /><i /></div>;
