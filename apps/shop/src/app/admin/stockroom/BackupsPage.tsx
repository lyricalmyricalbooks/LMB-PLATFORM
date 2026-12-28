// Settings › Backups, the backup itself on top ("Back up now", one mark per day) and one list of copies. It is the one place
// for backups, downloads and exports in the combined admin (Settings › General points here): the nightly copy of the
// whole shop, the stockroom's own daily copies (StockroomCopies.tsx), Download all your data (one zip), a second copy in a folder on this computer, and the spreadsheets.
// Each row opens a drawer with its details; the parts are the same ones Settings › General shows on a shop-only admin.
import { useState } from "react";

import { forExcel } from "../xlsxWriter";
import { ExportDownloads, NightlyBackupDays, NightlyBackupStatus, useNightlyBackup, type ExportRun } from "../BackupsExportCard";
import { useShopDownload } from "../DownloadShopCard";
import { DownloadChoices } from "../DownloadChoices";
import { LocalBackupCard } from "../LocalBackupCard";
import { readMeta, supported } from "../localBackup";
import { Boxes, Download, Sheet } from "lucide-react";
import { Board, BoardTile, ListCard } from "../riso/board";
import { Drawer, GhostButton, InkButton, SecondaryButton } from "../riso/components";
import { backupCadence, backupMarks, folderRow, nightlyRow } from "./backups";
import { weeklyOwnCopy } from "../../../lib/shopProfile";
import { StockroomCopiesList, copiesLine, useStockroomCopies } from "./StockroomCopies.tsx";
import { isTestBook, stockroomApi } from "./stockroomData";
import { stockLocationsCsv } from "@stockroom/stock-locations.js";
import "./stockroom.css";
import "./boards.css";

type Open = "" | "nightly" | "copies" | "folder" | "sheets";

/** The stock counts for another shop system, from the stockroom's own records (real books only). */
export async function stockCountsFile(load = stockroomApi.load): Promise<[string, string, string] | null> {
  const { books, states } = await load();
  const entries = books.filter((b) => !isTestBook(b) && states[b.id]).map((b) => ({ book: b, state: states[b.id] }));
  if (!entries.length) return null;
  return [`stock-counts-${new Date().toISOString().slice(0, 10)}.csv`, forExcel(stockLocationsCsv(entries)), "text/csv;charset=utf-8"];
}

export function BackupsPage() {
  const nightly = useNightlyBackup();
  const shop = useShopDownload();
  const copies = useStockroomCopies();
  const [open, setOpen] = useState<Open>("");
  const [choosing, setChoosing] = useState(false);
  const [, setSeen] = useState(0);
  const close = () => { setOpen(""); setSeen((n) => n + 1); };
  const weekly = weeklyOwnCopy();
  const row = nightlyRow(nightly.record, Date.now(), weekly);
  const folder = folderRow(readMeta(), supported());
  const view = nightly.view;
  const strip = backupMarks(nightly.days, weekly);
  const docs = nightly.days?.find((d) => d.documents)?.documents || nightly.record?.copy?.documents || 0;
  const stockCounts = (run: ExportRun, busy: string) => (
    <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => run("stock-counts", () => stockCountsFile())}>{busy === "stock-counts" ? "Preparing…" : "Stock counts for another shop system (CSV)"}</SecondaryButton>
  );

  return (
    <div className="rp-stack">
      {/* Restyle, 23 December 2026: is the shop safe, and every night's copy, before the list of copies. */}
      <Board stack label="Backups at a glance">
        <BoardTile title={view?.tone === "danger" || view?.tone === "warning" || nightly.loadFailed ? "Needs you" : "Your shop is backed up"} tone={view?.tone === "danger" || view?.tone === "warning" || nightly.loadFailed ? "apricot" : "mint"}
          aside={strip.length ? weekly ? "The last 5 weeks" : "The last 14 days" : undefined}>
          <p className="rp-btile-big" data-size="words">{nightly.loadFailed ? "Couldn't read the backup status" : !view ? "Checking…" : view.tone === "success" || view.tone === "neutral" ? row.name : view.label}</p>
          <p className="rp-btile-note">{nightly.loadFailed ? "Check your connection and reload this page." : row.sub}</p>
          {strip.length > 0 && <ul className="bk-nights" data-weekly={weekly || undefined} aria-label="Backups day by day">{strip.map((n) => <li key={n.key} data-state={n.state} title={n.tip}><span className="rp-sr-only">{n.tip}</span><i aria-hidden="true" /><b aria-hidden="true">{n.axis}</b></li>)}</ul>}
          <div className="rp-btile-foot">
            <InkButton busy={nightly.busy === "backup"} disabled={!!nightly.busy || view?.running} onClick={() => void nightly.runBackup()}>{nightly.busy === "backup" ? "Backing up…" : "Back up now"}</InkButton>
            <SecondaryButton onClick={() => setOpen("nightly")}>See every backup</SecondaryButton>
          </div>
        </BoardTile>
        <BoardTile title="Records kept safe" chart="sky" art="shield">
          <p className="rp-btile-big">{docs ? docs.toLocaleString("en-CA") : "—"}</p>
          <p className="rp-btile-note">{docs ? "In the newest backup" : "Counted after the first backup"}</p>
        </BoardTile>
        <BoardTile title="On this computer" chart="lilac" art="sheet" tone={folder.label === "On" ? "sky" : undefined}>
          <p className="rp-btile-big" data-size="name">{folder.label === "On" ? "On" : folder.label === "Off" ? "Not set up" : "Not here"}</p>
          <p className="rp-btile-note">{folder.sub}</p>
          {folder.label !== "Not here" && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setOpen("folder")}>{folder.label === "Off" ? "Set up a folder" : "Change"}</SecondaryButton></div>}
        </BoardTile>
      </Board>

      <ListCard label="Your copies">
        <div className="sb-listhead"><h2>Your copies</h2></div>
        <ul className="bkup-list">
          <li>
            <span className="sb-jobpic" data-tone="sky" aria-hidden="true"><Boxes size={21} /></span>
            <button type="button" className="bk-main" onClick={() => setOpen("copies")} aria-label="Show the stockroom copies"><b>Stockroom copies</b><span>{copiesLine(copies.list, copies.failed)}</span></button>
            <SecondaryButton size="sm" onClick={() => setOpen("copies")}>See copies</SecondaryButton>
          </li>
          <li>
            <span className="sb-jobpic" data-tone="mint" aria-hidden="true"><Download size={21} /></span>
            <div className="bk-main"><b>Download all your data</b><span>{shop.summary ? `Saved: ${shop.summary}` : "Everything in one zip, or choose the parts"}</span></div>
            <span className="bk-two">
              <GhostButton size="sm" disabled={shop.busy} onClick={() => setChoosing(true)}>Choose parts</GhostButton>
              <SecondaryButton size="sm" busy={shop.busy} onClick={() => void shop.run()}>{shop.busy ? shop.label : "Download"}</SecondaryButton>
            </span>
          </li>
          <li>
            <span className="sb-jobpic" data-tone="lilac" aria-hidden="true"><Sheet size={21} /></span>
            <button type="button" className="bk-main" onClick={() => setOpen("sheets")} aria-label="Show the spreadsheet downloads"><b>Spreadsheets</b><span>Catalog, customers, orders, bookkeeping</span></button>
            <SecondaryButton size="sm" onClick={() => setOpen("sheets")}>See files</SecondaryButton>
          </li>
        </ul>
      </ListCard>

      <Drawer open={open === "nightly"} onClose={close} title={weekly ? "Weekly backups" : "Nightly backups"} description={backupCadence(weekly).drawer}>
        <NightlyBackupStatus nightly={nightly} />
        <NightlyBackupDays nightly={nightly} />
      </Drawer>
      <Drawer open={open === "copies"} onClose={close} title="Stockroom copies" description="Bring back one item, or everything.">
        <StockroomCopiesList copies={copies} />
      </Drawer>
      <Drawer open={open === "folder"} onClose={close} title="Back up to a folder" description="A second copy on this computer.">
        <LocalBackupCard bare />
      </Drawer>
      <Drawer open={open === "sheets"} onClose={close} title="Spreadsheets" description="Made in this browser. Nothing is sent anywhere.">
        <ExportDownloads extra={stockCounts} />
      </Drawer>
      <DownloadChoices open={choosing} onClose={() => setChoosing(false)} onDownload={(c) => { setChoosing(false); void shop.run(c); }} />
    </div>
  );
}
