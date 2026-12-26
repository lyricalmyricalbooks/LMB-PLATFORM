import { Sheet } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { doc, getDoc } from "firebase/firestore";
import toast from "react-hot-toast";
import { auth, db } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import { runsOnColophon, shopProfile, weeklyOwnCopy } from "../../lib/shopProfile";
import { backupCadence } from "./stockroom/backups";
import { adminApi } from "./api";
import { catalogToCsv } from "./bulkPricing";
import { buildCustomers, customersToCsv } from "./customerInsights";
import { forExcel } from "./xlsxWriter";
import { exportOrdersCsv } from "./orderCsv";
import { bookkeepingDaysCsv, bookkeepingMonths, bookkeepingOrdersCsv, bookkeepingPayoutsCsv } from "./bookkeepingCsv";
import { productsForAnotherShop } from "./shopExport";
import { customerFileFor } from "./takeoutRun";
import { shopNameFromSettings } from "../features/site/shopIdentity";
import { describeBackup, describeBackupDay, type BackupDay, type BackupRecord } from "./backupStatus";
import { friendlyError } from "./settingsLayout";
import { useShopWords } from "./shopWords";
import { ActionMenu, DataTable, GhostButton, PrimaryButton, SecondaryButton, SectionCard, SelectField, StatusBadge } from "./riso/components";
import { SHOP_CURRENCY } from "./moneySign";
import { RestoreDialog } from "./BackupRestoreDialog";

const IAM_URL = `https://console.cloud.google.com/iam-admin/iam?project=${encodeURIComponent(shopProfile.firebase.projectId)}`;

// Server calls for this card (createStripeCheckoutSession, admin only): "backupNow" runs the same backup as the
// nightly job; "backups" lists the daily backups (op "list") or signs a 15-minute download link (op "download").
async function callServer<T>(body: Record<string, unknown>, fallback: string): Promise<T> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || fallback);
  return result as T;
}
/** The nightly backup's server calls, in one object so the admin fixture and tests can stand in for them. */
export const nightlyBackupApi = {
  status: async (): Promise<BackupRecord | null> => { const snap = await getDoc(doc(db, "systemStatus", "backup")); return snap.exists() ? (snap.data() as BackupRecord) : null; },
  backupNow: () => callServer<{ ok: boolean; error?: string }>({ action: "backupNow" }, "The backup didn't finish. Try again in a minute."),
  list: () => callServer<{ backups: BackupDay[] }>({ action: "backups", op: "list" }, "Couldn't read the backups. Try again in a minute."),
  downloadLink: (day: string) => callServer<{ url: string }>({ action: "backups", op: "download", day }, "Couldn't prepare the download. Try again in a minute."),
  /** Bring back products, customers or orders from one day (functions/backupRestore.js): a preview, then apply. */
  restore: (body: { day: string; part: RestorePart; mode: RestoreMode; apply: boolean }) =>
    callServer<{ preview?: RestoreCounts; restored?: RestoreCounts }>({ action: "backups", op: "restore", ...body }, "Couldn't read that backup. Try again in a minute."),
};
export type RestorePart = "products" | "customers" | "orders";
export type RestoreMode = "missing" | "replace";
export type RestoreCounts = { inBackup: number; back: number; replace: number; same: number };

const today = () => new Date().toISOString().slice(0, 10);

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

// The nightly backup's last result, its daily copies and Back up now: one hook, used by Settings › Backups (the one
// place for backups in the combined admin) and by Settings › General › Backups & export on a shop-only admin.
export function useNightlyBackup() {
  const [record, setRecord] = useState<BackupRecord | undefined>(undefined);
  const [busy, setBusy] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const load = () => nightlyBackupApi.status()
    .then((r) => { setRecord(r); setLoadFailed(false); })
    .catch(() => { setLoadFailed(true); setRecord(null); });
  const [days, setDays] = useState<BackupDay[] | null>(null);
  const [daysError, setDaysError] = useState("");
  const loadDays = () => nightlyBackupApi.list()
    .then((r) => { setDays(r.backups || []); setDaysError(""); })
    .catch((err: any) => setDaysError(friendlyError(err, "read the daily backups")));
  useEffect(() => { load(); loadDays(); }, []);

  const downloadDay = async (day: string) => {
    setBusy(`day:${day}`);
    try {
      const { url } = await nightlyBackupApi.downloadLink(day);
      // The link saves the file (Content-Disposition: attachment), so opening it never leaves this page.
      const a = document.createElement("a");
      a.href = url; a.rel = "noopener"; a.click();
    } catch (err: any) {
      toast.error(friendlyError(err, "prepare the download"));
    } finally { setBusy(""); }
  };

  const runBackup = async () => {
    setBusy("backup");
    try {
      const result = await nightlyBackupApi.backupNow();
      if (result.ok) toast.success("Backup finished.");
      else toast.error(result.error || "The backup didn't finish.");
    } catch (err: any) {
      toast.error(friendlyError(err, "finish the backup"));
    } finally {
      await Promise.all([load(), loadDays()]);
      setBusy("");
    }
  };
  const view = record === undefined ? null : describeBackup(record);
  return { record, loadFailed, view, days, daysError, loadDays, busy, runBackup, downloadDay };
}
export type NightlyBackup = ReturnType<typeof useNightlyBackup>;

/** The last result in words, and what to do when the full export isn't switched on. */
export function NightlyBackupStatus({ nightly }: { nightly: NightlyBackup }) {
  const { view, loadFailed } = nightly;
  return (
    <>
      <p style={{ margin: "0 0 8px" }}>
        {loadFailed ? <><StatusBadge tone="warning">Couldn't read the backup status</StatusBadge> <span className="rp-hint">Check your connection and reload this page.</span></>
          : view ? <><StatusBadge tone={view.tone}>{view.running ? "Backing up…" : view.label}</StatusBadge> <span className="rp-hint">{view.detail}</span></>
          : <span className="rp-hint">Checking the last backup…</span>}
      </p>
      {view?.notes.map((note) => <p key={note} className="rp-hint" style={{ margin: "0 0 8px" }}>{note}</p>)}
      {/* A shop run by Colophon never sees the permission steps: Colophon looks after the full copy (code plan 6.16). */}
      {view?.exportNeedsRole && runsOnColophon() && (
        <p className="rp-hint" style={{ margin: "0 0 12px" }}>The full copy of your shop isn't switched on yet. Colophon is looking after this for you, so there is nothing to do.</p>
      )}
      {view?.exportNeedsRole && !runsOnColophon() && (
        <details style={{ margin: "0 0 12px" }}>
          <summary className="rp-label" style={{ cursor: "pointer" }}>How to switch on the full Firestore export</summary>
          <ol className="rp-hint" style={{ margin: "8px 0 0", paddingLeft: 20 }}>
            <li>Open <a href={IAM_URL} target="_blank" rel="noreferrer">Google Cloud › IAM</a> for this project (sign in as the shop's Google account).</li>
            <li>Find {view.serviceAccount ? <><code>{view.serviceAccount}</code> <GhostButton size="sm" onClick={() => navigator.clipboard?.writeText(view.serviceAccount).then(() => toast.success("Address copied."), () => toast.error("Couldn't copy. Select the address instead."))}>Copy</GhostButton></> : <>the <strong>Default compute service account</strong> (ends in <code>-compute@developer.gserviceaccount.com</code>)</>} and press its pencil (Edit).</li>
            <li>Press <strong>Add another role</strong>, choose <strong>Cloud Datastore Import Export Admin</strong>, then <strong>Save</strong>.</li>
            <li>Come back here and press <strong>Back up now</strong>.</li>
          </ol>
        </details>
      )}
    </>
  );
}

/** The daily copies, each with Download (that day's whole shop, one .json file). */
export function NightlyBackupDays({ nightly }: { nightly: NightlyBackup }) {
  const { days, daysError, loadDays, busy, downloadDay } = nightly;
  const [restoring, setRestoring] = useState("");
  if (daysError) return <p style={{ margin: "0 0 16px" }}><StatusBadge tone="warning">List unavailable</StatusBadge> <span className="rp-hint">{daysError}</span> <GhostButton size="sm" onClick={loadDays}>Try again</GhostButton></p>;
  if (days === null) return <p className="rp-hint" style={{ margin: "0 0 16px" }}>Loading the daily backups…</p>;
  return (
    <>
    <DataTable<BackupDay>
      caption="Daily backups"
      rows={days}
      rowKey={(r) => r.day}
      empty={<p className="rp-hint" style={{ margin: 0 }}>No backups yet. First one tonight, or back up now.</p>}
      columns={[
        { key: "day", header: "Day", lead: true, render: (r) => <span style={{ whiteSpace: "nowrap" }}>{new Date(`${r.day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span> },
        { key: "status", header: "Status", render: (r) => { const v = describeBackupDay(r); return <><StatusBadge tone={v.tone}>{v.label}</StatusBadge>{v.detail ? <span className="rp-hint"> {v.detail}</span> : null}</>; } },
        { key: "download", header: "", render: (r) => r.downloadable
          ? busy === `day:${r.day}` ? <span className="rp-hint">Preparing…</span>
          : <ActionMenu size="sm" label={`Use the backup from ${r.day}`} actions={[
              { label: "Bring back…", onSelect: () => setRestoring(r.day) },
              { label: "Download", onSelect: () => downloadDay(r.day) },
            ]} />
          : <span className="rp-hint">—</span> },
      ]}
    />
    <RestoreDialog day={restoring} onClose={() => setRestoring("")} />
    </>
  );
}

/**
 * One-click downloads built in the browser from admin reads: the catalog, customers and orders, the month's bookkeeping
 * sheets (plan 7.12, bookkeepingCsv.ts) and the files for another shop system. `extra` adds buttons of the page's own.
 */
export function ExportDownloads({ extra }: { extra?: (run: ExportRun, busy: string) => ReactNode }) {
  const w = useShopWords();
  const [busy, setBusy] = useState("");
  const months = bookkeepingMonths(new Date());
  // Last month by default: the one a bookkeeper usually asks for.
  const [month, setMonth] = useState(months[1].value);
  const run: ExportRun = async (kind, make) => {
    setBusy(kind);
    try {
      const file = await make();
      if (!file) { toast.error("Nothing to export yet."); return; }
      download(...file);
      toast.success("Download ready.");
    } catch (err: any) {
      toast.error(friendlyError(err, "make the export"));
    } finally { setBusy(""); }
  };
  const realOrders = async () => (await adminApi.getAllOrders()).filter((o: any) => o.isTest !== true);
  // Days are the press's own days (this browser's time zone); a sheet with only its heading has nothing to give.
  const bookkeeping = (kind: string, make: typeof bookkeepingDaysCsv) => run(`book-${kind}`, async () => {
    const text = make(await adminApi.getAllOrders(), { month, currency: SHOP_CURRENCY, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" });
    return text.trim().includes("\n") ? [`bookkeeping-${month}-${kind}.csv`, forExcel(text), "text/csv;charset=utf-8"] : null;
  });
  const customersElsewhere = async () => customerFileFor(await realOrders());
  return (
    <>
      <div className="xp-files">
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => run("books-csv", async () => {
          const books = await adminApi.getAllBooks();
          return books.length ? [`catalog-${today()}.csv`, forExcel(catalogToCsv(books)), "text/csv;charset=utf-8"] : null;
        })}>{busy === "books-csv" ? "Preparing…" : "Catalog (CSV)"}</SecondaryButton>
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => run("books-json", async () => {
          const books = await adminApi.getAllBooks();
          return books.length ? [`catalog-${today()}.json`, JSON.stringify(books.map(({ _lastDoc, ...b }: any) => b), null, 2), "application/json"] : null;
        })}>{busy === "books-json" ? "Preparing…" : "Catalog (JSON)"}</SecondaryButton>
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => run("customers", async () => {
          const rows = buildCustomers(await realOrders());
          return rows.length ? [`customers-${today()}.csv`, forExcel(customersToCsv(rows)), "text/csv;charset=utf-8"] : null;
        })}>{busy === "customers" ? "Preparing…" : "Customers (CSV)"}</SecondaryButton>
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => run("orders", async () => {
          const orders = await realOrders();
          return orders.length ? [`orders-${today()}.csv`, forExcel(exportOrdersCsv(orders, { paidOnly: false })), "text/csv;charset=utf-8"] : null;
        })}>{busy === "orders" ? "Preparing…" : "Orders (CSV)"}</SecondaryButton>
        {extra?.(run, busy)}
      </div>
      <p className="rp-hint" style={{ margin: "12px 0 0" }}>No test orders. Unpaid and cancelled included.</p>
      <h3 className="xp-head">Download for your bookkeeper</h3>
      <p className="rp-hint" style={{ margin: "0 0 8px" }}>One month of paid orders: a sheet per day, per order and per payout.</p>
      <div className="xp-files">
        <SelectField label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>
          {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </SelectField>
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => bookkeeping("days", bookkeepingDaysCsv)}>{busy === "book-days" ? "Preparing…" : "Days sheet"}</SecondaryButton>
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => bookkeeping("orders", bookkeepingOrdersCsv)}>{busy === "book-orders" ? "Preparing…" : "Orders sheet"}</SecondaryButton>
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => bookkeeping("payouts", bookkeepingPayoutsCsv)}>{busy === "book-payouts" ? "Preparing…" : "Payouts sheet"}</SecondaryButton>
      </div>
      <h3 className="xp-head">Download for another shop system</h3>
      <p className="rp-hint" style={{ margin: "0 0 8px" }}>In the layouts most shop systems read.</p>
      <div className="xp-files">
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => run("books-elsewhere", async () => {
          const books = await adminApi.getAllBooks();
          const settings = await adminApi.getPublicSettings().catch(() => null);
          return books.length ? [`books-for-another-shop-${today()}.csv`, productsForAnotherShop(books, { vendor: shopNameFromSettings(settings) }), "text/csv;charset=utf-8"] : null;
        })}>{busy === "books-elsewhere" ? "Preparing…" : w("Books for another shop system (CSV)")}</SecondaryButton>
        <SecondaryButton icon={<Sheet size={16} aria-hidden />} disabled={!!busy} onClick={() => run("customers-elsewhere", async () => {
          const csv = await customersElsewhere();
          return csv.split("\n").length > 2 ? [`customers-for-another-shop-${today()}.csv`, csv, "text/csv;charset=utf-8"] : null;
        })}>{busy === "customers-elsewhere" ? "Preparing…" : "Customers for another shop system (CSV)"}</SecondaryButton>
      </div>
    </>
  );
}
export type ExportRun = (kind: string, make: () => Promise<[string, string, string] | null>) => Promise<void>;

// Settings › General › Backups & export on a shop-only admin (the combined admin keeps all of it in Settings › Backups).
export function BackupsExportCard() {
  const nightly = useNightlyBackup();
  return (
    <SectionCard title="Backups & export" description={backupCadence(weeklyOwnCopy()).card}>
      <NightlyBackupStatus nightly={nightly} />
      <div style={{ margin: "0 0 16px" }}>
        <PrimaryButton size="sm" disabled={!!nightly.busy || nightly.view?.running} onClick={nightly.runBackup}>{nightly.busy === "backup" ? "Backing up…" : "Back up now"}</PrimaryButton>
      </div>
      <h3 className="rp-label" style={{ margin: "0 0 8px" }}>Daily backups</h3>
      <p className="rp-hint" style={{ margin: "0 0 8px" }}>Download = that day's whole shop, one .json file.</p>
      <div style={{ margin: "0 0 16px" }}><NightlyBackupDays nightly={nightly} /></div>
      <ExportDownloads />
    </SectionCard>
  );
}
