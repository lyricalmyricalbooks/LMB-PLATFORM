// Stockroom › Sheets, drawn by the admin itself as the mockup shows it: when the sheet was last sent and what it
// holds, the "Copy sales to sheet" switch, the newest sales as the sheet lists them, and Send now by the title. The sheet lives in the press's own Drive through the shop's
// one Google sign-in (Settings › Google with Drive on): Stock is read by the server, Sales and Expenses come from the
// stockroom's records (sheets.ts). With the switch on, opening the page sends the sheet again once it is six hours old.
import { useEffect, useRef, useState } from "react";

import { googleConnectApi, useGoogleConnect, type GoogleStatus } from "../googleConnect";
import { DataTable, EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SecondaryButton, Toggle, type Column } from "../riso/components";
import { Board, BoardTile, ListCard, Photo, PicName } from "../riso/board";
import { usePhotoFinder, type PhotoFinder } from "../productPhotos";
import { TileArt } from "../riso/tileArt";
import { friendlyError } from "../settingsLayout";
import { RecordsGate } from "./RecordsGate";
import { SaveNoteLine, type SaveNote } from "./SaleWriter";
import { latestSales, sheetDue, sheetFigures, sheetState, sheetTabs, type SheetSale } from "./sheets";
import { sheetsStore } from "./sheetsStore";
import type { StockroomRecords } from "./stockroomData";
import { sentWords } from "@stockroom/google-sheet.js";
import { fmt, fmtD } from "@stockroom/money.js";
import "../settingsBoards.css";
import "./stockroom.css";
import "./sales.css";

const GOOGLE_SETTINGS = "#settings/google";
const latestColumns = (photoOf: PhotoFinder): Column<SheetSale>[] => [
  { key: "title", header: "Product", lead: true, render: (l) => <PicName pic={<Photo src={photoOf({ title: l.title })} name={l.title} size={44} />}>{l.title}<small className="rp-sheet-when">{[fmtD(l.date), l.where, Number(l.qty) > 1 ? `${l.qty} sold` : ""].filter(Boolean).join(" · ")}</small></PicName> },
  { key: "date", header: "Date", render: (l) => fmtD(l.date) },
  { key: "where", header: "Sold", render: (l) => l.where || "—" },
  { key: "qty", header: "Quantity", numeric: true, render: (l) => l.qty },
  { key: "total", header: "Total", numeric: true, render: (l) => (l.total === "" ? "—" : fmt(Number(l.total), l.currency)) },
];

export function SheetsCard({ records, status, send = googleConnectApi.sendStockSheet, loadCopy = sheetsStore.load, saveCopy = sheetsStore.save, now = Date.now }: {
  records: StockroomRecords; status: GoogleStatus;
  send?: typeof googleConnectApi.sendStockSheet; loadCopy?: () => Promise<boolean>; saveCopy?: (copy: boolean) => Promise<void>; now?: () => number;
}) {
  const photoOf = usePhotoFinder();
  const [sheet, setSheet] = useState(status.sheet ?? null);
  const [copy, setCopy] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<SaveNote | null>(null);
  const tried = useRef(false);
  const state = sheetState(status);

  const sendNow = async (quiet = false) => {
    setBusy(true);
    if (!quiet) setNote({ tone: "busy", text: "Sending to your sheet…" });
    try {
      const next = await send(sheetTabs(records));
      if (!next.available) setNote({ tone: "warn", text: "Google didn't allow your Drive. Switch on Your Google Drive in Settings › Google." });
      else if (next.gone) setNote({ tone: "warn", text: "Your sheet was deleted in Google Drive. Send again to make a new one.", retry: () => void sendNow() });
      else {
        setSheet({ url: next.url, writtenAt: next.writtenAt, rows: next.rows, sales: next.sales ?? null, expenses: next.expenses ?? null });
        setNote(quiet ? null : { tone: "ok", text: "Your Google Sheet is up to date." });
      }
    } catch (err) {
      setNote({ tone: "error", text: friendlyError(err, "send your sheet"), retry: () => void sendNow() });
    } finally { setBusy(false); }
  };

  useEffect(() => {
    let alive = true;
    loadCopy().then((on) => { if (alive) setCopy(on); }, () => { if (alive) setCopy(true); });
    return () => { alive = false; };
  }, []);
  // The stockroom's old habit: with the switch on, a sheet over six hours old is sent again when the page opens.
  useEffect(() => {
    if (copy === null || tried.current) return;
    tried.current = true;
    if (sheetDue({ ...status, sheet }, copy, now())) void sendNow(true);
  }, [copy]);

  const flip = async (on: boolean) => {
    const was = copy;
    setCopy(on);
    try { await saveCopy(on); } catch (err) {
      setCopy(was);
      setNote({ tone: "error", text: friendlyError(err, "save that switch") });
    }
  };

  if (state !== "ready") {
    return (
      <EmptyState sketch="rows" tone="mint" icon="📄" title={state === "off" ? "Connect Google to get your sheet" : "Switch on Google Drive"}
        description={state === "off"
          ? "Connect Google once and your stock, sales and costs go into a sheet in your own Drive."
          : "Your shop is linked to Google. Switch on Your Google Drive in Settings › Google to get your sheet."}
        action={<SecondaryButton onClick={() => { window.location.hash = GOOGLE_SETTINGS; }}>Open Google settings</SecondaryButton>} />
    );
  }
  const sent = sentWords(sheet?.writtenAt, now());
  const latest = latestSales(sheetTabs(records).sales);
  return (
    <div className="rp-sr">
      <PageActions>
        {sheet?.url ? <a className="rp-btn rp-btn-secondary" href={sheet.url} target="_blank" rel="noreferrer noopener">Open sheet</a> : null}
        <PrimaryButton onClick={() => void sendNow()} busy={busy}>{busy ? "Sending…" : sheet?.url ? "Send now" : "Make my sheet"}</PrimaryButton>
      </PageActions>
      <SaveNoteLine note={note} />
      <Board label="Your sheet at a glance" wide>
        <BoardTile title="Your Google Sheet" tone="mint" media={<TileArt name="sheet" />}>
          <p className="rp-btile-big" data-size="words">{sheet?.url ? sent || "In your Drive" : "Not made yet"}</p>
          {sheet?.url ? (
            <div className="st-figures rp-sheet-figures">
              {sheetFigures(sheet).map((f) => <div key={f.label}><strong>{f.n.toLocaleString("en")}</strong>{f.label}</div>)}
            </div>
          ) : <p className="rp-btile-line">Made in your own Drive the first time you send.</p>}
        </BoardTile>
        <BoardTile title="Copy sales to sheet" chart="sky" art="returns" phone>
          <p className="rp-btile-line">Sent again by itself when you open this page, at most every six hours.</p>
          <p className="rp-btile-note">One way only: typing in the sheet never changes your stock.</p>
          <div className="rp-btile-foot">
            <Toggle label={copy === false ? "Off" : "On"} aria-label="Copy sales to sheet" checked={copy !== false} disabled={copy === null} onChange={(on) => void flip(on)} />
          </div>
        </BoardTile>
      </Board>
      {latest.length > 0 && (
        <ListCard label="Latest sales">
          <h2 className="rp-sheet-title">Latest sales</h2>
          <div className="rp-sheet-latest"><DataTable caption="Latest sales in the sheet" columns={latestColumns(photoOf)} rows={latest} rowKey={(l) => l.key} stackOnPhone={false} /></div>
        </ListCard>
      )}
    </div>
  );
}

export function SheetsPage() {
  const google = useGoogleConnect();
  if (google.mode === "loading") return <LoadingState label="Checking your Google link…" />;
  if (google.mode === "error") return <ErrorState title="Your Google link didn't load" description={google.error ?? "Check your connection, then try again."} onRetry={google.reload} />;
  const status: GoogleStatus = google.status ?? { enabled: false };
  return <RecordsGate what="your sheet">{(records) => <SheetsCard records={records} status={status} />}</RecordsGate>;
}
