// The accountant's desk › Reports (13 November 2026; the owner's own paper since 24 December): profit and loss, what the
// shop owns and owes, and the next 90 days, from the owner's last visit to Reports (bookkeeperReports.ts). Read only.
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Scale, TrendingUp } from "lucide-react";
import { fmt } from "@stockroom/money.js";
import { toCsv } from "@stockroom/csv.js";

import { EmptyState, LoadingState, SecondaryButton, SectionCard } from "../riso/components";
import { zipStored, saveFile } from "../xlsxWriter";
import { balanceSheetCsv, forecastCsv } from "./moneyStatements";
import { BOOKKEEPER_REPORTS_KEY, profitAndLossRows, readBookkeeperReports, type BookkeeperReports } from "./bookkeeperReports";
import { stockroomApi } from "./stockroomData";
import { BalanceBars } from "./MoneyBars";
import { ReportPaper, ReportsBoard } from "./ReportPaper";
import { cashSheet, savedProfitSheet, worthSheet } from "./reportSheets";
import { shortDay } from "./taxDateWords";
import "./money.css";
import "./moneyOverview.css";

const csv = (rows: unknown[][]) => toCsv(rows, { bom: true, eol: "\r\n" });
type Report = "pl" | "worth" | "yearend" | "cash";

/** The reports pack an accountant can download: the same reports as the owner's tax pack, without the ledger or receipts. */
export function bookkeeperPack(r: BookkeeperReports): [string, Uint8Array][] {
  const enc = new TextEncoder();
  const files: [string, string][] = [
    ["00 Read me.txt", [`${r.pressName}: reports from ${r.day}. Amounts are in ${r.currency}.`, "",
      "The general ledger and receipt files are in the owner's tax pack (Tax & Bookkeeping > Reports > Get the tax pack)."].join("\r\n")],
    ...r.pl.map((pl, i): [string, string] => [`0${i + 1} Profit and loss ${pl.year}.csv`, csv(profitAndLossRows(pl, r.pressName, r.currency))]),
    [`03 Balance sheet ${r.balance.asOf}.csv`, balanceSheetCsv(r.balance, r.pressName)],
    ...(r.yearEnd ? [[`04 Balance sheet ${r.yearEnd.asOf}.csv`, balanceSheetCsv(r.yearEnd, r.pressName)] as [string, string]] : []),
    [`05 Cash flow forecast ${r.forecast.start}.csv`, forecastCsv(r.forecast, r.pressName)],
  ];
  return files.map(([p, t]) => [p, enc.encode(t)]);
}

export function BookkeeperReportsCard({ load = () => stockroomApi.bookkeeperSetting(BOOKKEEPER_REPORTS_KEY) }: { load?: () => Promise<unknown> }) {
  const [state, setState] = useState<BookkeeperReports | null | "loading" | "none">("loading"), [picked, setPicked] = useState<Report>("pl");
  useEffect(() => {
    let alive = true;
    load().then((raw) => { if (alive) setState(readBookkeeperReports(raw) || "none"); }, () => { if (alive) setState("none"); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const r = state && typeof state === "object" ? state : null;
  const sheet = useMemo(() => {
    if (!r) return null;
    const money = (n: number) => fmt(n, r.currency);
    if (picked === "cash") return cashSheet(r.forecast, money, forecastCsv(r.forecast, r.pressName));
    const s = picked === "worth" ? r.balance : picked === "yearend" ? r.yearEnd : null;
    return s ? worthSheet(s, money, balanceSheetCsv(s, r.pressName)) : savedProfitSheet(r.pl, r.day, money);
  }, [r, picked]);

  if (state === "loading") return <SectionCard title="Reports"><LoadingState label="Reading the reports…" /></SectionCard>;
  if (!r || !sheet) return <SectionCard title="Reports"><EmptyState inline title="No reports yet" description="They appear here after the owner opens Tax & Bookkeeping › Reports." /></SectionCard>;
  const stem = r.pressName.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "Shop";
  return (
    <ReportsBoard picked={picked} onPick={setPicked} groups={[{ title: `As of ${shortDay(r.day)}`, reports: [
      { id: "pl", label: "Profit and loss", icon: TrendingUp }, { id: "worth", label: "What the shop owns and owes", icon: Scale },
      ...(r.yearEnd ? [{ id: "yearend" as const, label: `The same on ${shortDay(r.yearEnd.asOf)}, ${r.yearEnd.asOf.slice(0, 4)}`, icon: Scale }] : []), { id: "cash", label: "Cash, next 90 days", icon: CalendarDays }] }]}>
      <ReportPaper key={picked} sheet={sheet} press={r.pressName} stem={stem} above={picked === "cash" ? <div className="rp-rep-view"><BalanceBars forecast={r.forecast} money={(n) => fmt(n, r.currency)} /></div> : undefined}
        foot={<SecondaryButton size="sm" onClick={() => saveFile(`${stem}_Reports_${r.day}.zip`, zipStored(bookkeeperPack(r)), "application/zip")}>Download all of them</SecondaryButton>} />
    </ReportsBoard>
  );
}
