// Bookkeeping › Artist payouts (mockup, 12 November 2026; book shops only): what the press owes each book's artist,
// or is owed, from the stockroom's own settle-up rules (authorMoney.ts). Each book is settled on its own page (Stock ›
// the book › Author money), so a row opens that book; there is no one-click run for every artist.
import { useMemo } from "react";
import { fmt, fmtD } from "@stockroom/money.js";

import { usePhotoFinder } from "../productPhotos";
import { Bars, Board, BoardTile, Initials, ListCard, Photo, RowBar, TileList, TileRow, type Bar } from "../riso/board";
import { EmptyState, SecondaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { MakerPagesCard } from "./MakerPagesCard";
import { authorMoneyPlan, pastSettlements } from "./authorMoney";
import type { StockroomRecords } from "./stockroomData";
import { SHOP_CURRENCY } from "../moneySign";
import "./boards.css";

type Row = Record<string, any>;

export type ArtistRow = { bookId: string; artist: string; title: string; currency: string; sold: number; split: string; owed: number; direction: string; lastSettled: string; paid: { date: string; amount: number }[] };

/** One row per book with an artist share set. Pure. */
export function artistRows(records: StockroomRecords): ArtistRow[] {
  const rows: ArtistRow[] = [];
  for (const book of records.books as Row[]) {
    const state = (records.states[book.id] || {}) as Row;
    const plan = authorMoneyPlan(book, state);
    if (!plan) continue;
    const tiers = Array.isArray(book.profitTiers) ? book.profitTiers : [];
    const pct = tiers.length === 1 ? Number(tiers[0]?.artistPct) : NaN;
    const past = pastSettlements(state);
    const last = past[0];
    rows.push({
      bookId: book.id, artist: String(book.author || ""), title: String(book.title || book.id), currency: String(book.currency || SHOP_CURRENCY),
      // Copies sold since the last settle-up (the sales the plan holds), by the stockroom's own test.
      sold: ((state.hist || []) as Row[]).filter((h) => !h.voided && !h.gratuity && h.artistPending && h.qty > 0 && h.price > 0)
        .reduce((n, h) => n + Number(h.qty), 0),
      // Press / artist, as the mockup writes it; a book with several tiers says so.
      split: Number.isFinite(pct) && pct > 0 && pct < 100 ? `${100 - pct} / ${pct}` : tiers.length > 1 ? "Tiered" : "",
      owed: plan.error ? 0 : plan.balance.amount, direction: plan.error ? "settled" : plan.balance.direction,
      lastSettled: String(last?.date || ""),
      paid: past.filter((p) => p.settlement?.balance?.direction === "to-artist").map((p) => ({ date: String(p.date || ""), amount: Number(p.settlement.balance.amount) || 0 })),
    });
  }
  return rows.sort((a, b) => (a.direction === "to-artist" ? 0 : 1) - (b.direction === "to-artist" ? 0 : 1) || b.owed - a.owed);
}

/** What was paid to artists in the picked year and the four before it, in one currency. */
export function payYears(rows: ArtistRow[], currency: string, year: number): Bar[] {
  return Array.from({ length: 5 }, (_, i) => year - 4 + i).map((n) => {
    const value = rows.filter((r) => r.currency === currency).flatMap((r) => r.paid).filter((p) => p.date.startsWith(String(n))).reduce((s, p) => s + p.amount, 0);
    return { key: String(n), value, axis: String(n), tip: `${n}: ${fmt(value, currency)}`, strong: n === year };
  });
}

export function ArtistPayouts({ records, year, profit, onOpenBook }: { records: StockroomRecords; year?: number | string; profit?: number; onOpenBook?: (bookId: string) => void }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const rows = useMemo(() => artistRows(records), [records]);
  const y = String(year || new Date().getFullYear());
  const cur = rows[0]?.currency || SHOP_CURRENCY;
  const owing = rows.filter((r) => r.direction === "to-artist");
  const currencies = [...new Set(owing.map((r) => r.currency))];
  const owedText = currencies.length ? currencies.map((c) => fmt(owing.filter((r) => r.currency === c).reduce((s, r) => s + r.owed, 0), c)).join(" + ") : fmt(0, cur);
  const paidOf = (r: ArtistRow) => r.paid.filter((p) => p.date.startsWith(y));
  const paidAll = rows.flatMap(paidOf);
  const paidTotal = paidAll.reduce((s, p) => s + p.amount, 0);
  const owedToYou = rows.filter((r) => r.direction === "to-publisher").length;
  const byYear = payYears(rows, cur, Number(y));
  const most = Math.max(...rows.map((r) => r.sold), 0);
  return (
    <div className="rp-money">
      <Board label="Shares and royalties at a glance">
        <BoardTile title="Owed now" tone={owing.length ? "apricot" : "mint"}>
          <p className="rp-btile-big" data-size={owing.length ? undefined : "words"}>{owing.length ? owedText : owedToYou ? "Nothing to pay out" : "Everyone is paid"}</p>
          {owing.length ? <TileList label="Who to pay">{owing.slice(0, 3).map((r) => <TileRow key={r.bookId} media={<Initials name={r.artist || r.title} plain />} name={r.artist || r.title} note={`${fmt(r.owed, r.currency)} for ${r.title}`} onOpen={onOpenBook ? () => onOpenBook(r.bookId) : undefined} />)}</TileList>
            : <p className="rp-btile-note">{owedToYou ? `${owedToYou === 1 ? "One artist owes" : `${owedToYou} artists owe`} you from sales they made.` : "New sales add to what each artist earns."}</p>}
        </BoardTile>
        <BoardTile title={`Paid in ${y}`}>
          <p className="rp-btile-big" data-size="money">{fmt(paidTotal, cur)}</p>
          {byYear.some((b) => b.value > 0) ? <Bars label="Paid to artists, year by year" bars={byYear} /> : <p className="rp-btile-note">No payouts yet</p>}
        </BoardTile>
        <BoardTile title="Net after payouts" chart="sky" art="bank">
          <p className="rp-btile-big" data-size="money">{typeof profit === "number" ? fmt(profit, cur) : "-"}</p>
          <p className="rp-btile-note">Your profit in {y}</p>
        </BoardTile>
      </Board>
      <ListCard label="Shares and royalties">
        {rows.length ? (
          <table className="rp-listtable">
            <caption className="rp-sr-only">Shares and royalties</caption>
            <thead><tr>
              <th scope="col" colSpan={2}>Artist</th>
              <th scope="col" className="rp-wide">{w("Copies sold")}</th>
              <th scope="col" className="rp-wide">Share</th>
              <th scope="col" className="rp-wide rp-num">Earned</th>
              <th scope="col" className="rp-wide rp-num">Paid</th>
              <th scope="col" className="rp-num">Owed</th>
              {onOpenBook && <th scope="col" className="rp-wide"><span className="rp-sr-only">What to do</span></th>}
            </tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.bookId} data-open={onOpenBook ? "" : undefined} onClick={onOpenBook ? () => onOpenBook(r.bookId) : undefined}>
                <td className="sb-pic"><Photo src={photoOf({ id: r.bookId, title: r.title })} name={r.title} size={44} /></td>
                <td>{onOpenBook ? <button type="button" className="rp-row-name" onClick={(e) => { e.stopPropagation(); onOpenBook(r.bookId); }} aria-label={`${r.direction === "to-artist" ? "Pay" : "Open"} ${r.artist || r.title}`}>{r.artist || "No name"}</button> : <span className="rp-row-name">{r.artist || "No name"}</span>}<span className="rp-row-sub">{r.title}</span></td>
                <td className="rp-wide sb-sold"><span>{r.sold}</span>{most > 0 && <RowBar value={r.sold} max={most} tone="mint" />}</td>
                <td className="rp-wide">{r.split || "-"}</td>
                <td className="rp-wide rp-num">{fmt((r.direction === "to-artist" ? r.owed : 0) + paidOf(r).reduce((s, p) => s + p.amount, 0), r.currency)}</td>
                <td className="rp-wide rp-num">{fmt(paidOf(r).reduce((s, p) => s + p.amount, 0), r.currency)}</td>
                <td className="rp-num">{fmt(r.direction === "settled" ? 0 : r.owed, r.currency)}{r.direction === "to-publisher" && <span className="rp-row-sub">They owe you</span>}</td>
                {onOpenBook && <td className="rp-wide sb-acts" onClick={(e) => e.stopPropagation()}>{r.direction === "to-artist"
                  ? <SecondaryButton size="sm" onClick={() => onOpenBook(r.bookId)} aria-label={`Pay ${r.artist || r.title}`}>Pay</SecondaryButton>
                  : <SecondaryButton size="sm" onClick={() => onOpenBook(r.bookId)} title={r.lastSettled ? `Paid ${fmtD(r.lastSettled)}` : undefined} aria-label={`Open ${r.title}`}>Open</SecondaryButton>}</td>}
              </tr>
            ))}</tbody>
          </table>
        ) : <EmptyState inline title="No artist shares yet" description={w("Set an artist's share in a book's details and what you owe them shows here.")} />}
      </ListCard>
      <MakerPagesCard books={records.books as Row[]} />
    </div>
  );
}
