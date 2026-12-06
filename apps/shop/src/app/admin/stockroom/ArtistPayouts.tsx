// Bookkeeping › Artist payouts (mockup, 12 November 2026; book shops only): what the press owes each book's artist,
// or is owed, from the stockroom's own settle-up rules (authorMoney.ts). Each book is settled on its own page (Stock ›
// the book › Author money), so a row opens that book; there is no one-click run for every artist.
import { useMemo } from "react";
import { fmt, fmtD } from "@stockroom/money.js";

import { DataTable, EmptyState, PrimaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import { authorMoneyPlan, pastSettlements } from "./authorMoney";
import type { StockroomRecords } from "./stockroomData";
import { SHOP_CURRENCY } from "../moneySign";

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

export function ArtistPayouts({ records, year, profit, onOpenBook }: { records: StockroomRecords; year?: number | string; profit?: number; onOpenBook?: (bookId: string) => void }) {
  const w = useShopWords();
  const rows = useMemo(() => artistRows(records), [records]);
  const y = String(year || new Date().getFullYear());
  const cur = rows[0]?.currency || SHOP_CURRENCY;
  const owing = rows.filter((r) => r.direction === "to-artist");
  const currencies = [...new Set(owing.map((r) => r.currency))];
  const owedText = currencies.length ? currencies.map((c) => fmt(owing.filter((r) => r.currency === c).reduce((s, r) => s + r.owed, 0), c)).join(" + ") : fmt(0, cur);
  const artists = new Set(owing.map((r) => r.artist || r.title)).size;
  const paidOf = (r: ArtistRow) => r.paid.filter((p) => p.date.startsWith(y));
  const paidAll = rows.flatMap(paidOf);
  const paidTotal = paidAll.reduce((s, p) => s + p.amount, 0);
  return (
    <div className="rp-money">
      <div className="rp-bk-tiles" data-count="3">
        <div className="rp-tax-tile" data-tone="apricot">
          <p className="rp-tax-tile-label">Owed now</p>
          <p className="rp-tax-tile-value">{owedText}</p>
          <p className="rp-tax-tile-foot">{artists ? `${artists} ${artists === 1 ? "artist" : "artists"} to pay` : "Everyone is paid"}</p>
        </div>
        <div className="rp-tax-tile">
          <p className="rp-tax-tile-label">Paid in {y}</p>
          <p className="rp-tax-tile-value">{fmt(paidTotal, cur)}</p>
          <p className="rp-tax-tile-foot">{paidAll.length ? `${paidAll.length} ${paidAll.length === 1 ? "payout" : "payouts"}` : "No payouts yet"}</p>
        </div>
        <div className="rp-tax-tile">
          <p className="rp-tax-tile-label">Net after payouts</p>
          <p className="rp-tax-tile-value">{typeof profit === "number" ? fmt(profit, cur) : "-"}</p>
          <p className="rp-tax-tile-foot">Profit, {y}</p>
        </div>
      </div>
      <div className="rp-card rp-reorder-card">
        <DataTable stackOnPhone caption="Shares and royalties" rowKey={(r) => r.bookId} rows={rows}
          empty={<EmptyState inline title="No artist shares yet" description={w("Set an artist's share in a book's details and what you owe them shows here.")} />}
          columns={[
            { key: "a", header: "Artist", lead: true, render: (r) => <>{r.artist || "No name"}<div className="rp-hint">{r.title}</div></> },
            { key: "s", header: "Copies sold", numeric: true, render: (r) => String(r.sold) },
            { key: "p", header: "Share", render: (r) => r.split || "-" },
            { key: "e", header: "Earned", numeric: true, render: (r) => fmt((r.direction === "to-artist" ? r.owed : 0) + paidOf(r).reduce((s, p) => s + p.amount, 0), r.currency) },
            { key: "d", header: "Paid", numeric: true, render: (r) => fmt(paidOf(r).reduce((s, p) => s + p.amount, 0), r.currency) },
            { key: "o", header: "Owed", numeric: true, render: (r) => <strong>{r.direction === "to-publisher" ? `They owe ${fmt(r.owed, r.currency)}` : fmt(r.direction === "to-artist" ? r.owed : 0, r.currency)}</strong> },
            ...(onOpenBook ? [{ key: "x", header: "", render: (r: ArtistRow) => r.direction === "to-artist"
              ? <PrimaryButton size="sm" onClick={() => onOpenBook(r.bookId)}>Pay</PrimaryButton>
              : <button type="button" className="rp-rc-tag" data-tone="mint" onClick={() => onOpenBook(r.bookId)} title={r.lastSettled ? `Paid ${fmtD(r.lastSettled)}` : undefined}>{r.direction === "to-publisher" ? "Open" : "Paid"}</button> }] : []),
          ]} />
      </div>
    </div>
  );
}
