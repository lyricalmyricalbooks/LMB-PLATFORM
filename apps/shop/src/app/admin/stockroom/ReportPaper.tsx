// Tax & Bookkeeping › Reports, the two parts it is made of: the list of reports on the left and the picked one on white
// paper on the right (Julian's approved drawing, 24 December 2026). The accountant's desk uses the same two.
import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { downloadCsv } from "@stockroom/download.js";

import { EmptyState, GhostButton, SecondaryButton } from "../riso/components";
import { printPage } from "./printPage";
import { sheetPage, wordsColumn, type Sheet } from "./reportSheets";
import "./taxCentre.css";
import "./reports.css";

export type ReportGroup<T extends string> = { title: string; reports: Array<{ id: T; label: string; icon: LucideIcon }> };

export function ReportsBoard<T extends string>({ groups, picked, onPick, children }: { groups: ReportGroup<T>[]; picked: T; onPick: (id: T) => void; children: ReactNode }) {
  return (
    <section className="rp-board rp-rep" aria-label="Your reports">
      <nav className="rp-btile rp-rep-list" aria-label="Reports" data-phone="">
        <select className="rp-select" aria-label="Report" value={picked} onChange={(e) => onPick(e.target.value as T)}>
          {groups.map((g) => <optgroup key={g.title} label={g.title}>{g.reports.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</optgroup>)}
        </select>
        {groups.map((g) => (
          <div key={g.title} role="group" aria-label={g.title}>
            <p>{g.title}</p>
            {g.reports.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-current={picked === id ? "page" : undefined} onClick={() => onPick(id)}><i aria-hidden="true"><Icon size={18} strokeWidth={1.8} /></i>{label}</button>
            ))}
          </div>
        ))}
      </nav>
      {children}
    </section>
  );
}

/** Rows drawn before "Show all": a full ledger can hold thousands. */
const MANY = 60;

export function ReportPaper({ sheet, press, stem, view, above, foot, emptyAction, onRow }: {
  sheet: Sheet; press: string; /** The start of the spreadsheet's name. */ stem: string;
  /** A choice of how to see it, under the title. */ view?: ReactNode; /** Drawn between the title and the table. */ above?: ReactNode; foot?: ReactNode; emptyAction?: ReactNode;
  /** Makes each row's words a button. */ onRow?: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  const rows = all ? sheet.rows : sheet.rows.slice(0, MANY), words = wordsColumn(sheet);
  return (
    <article className="rp-btile rp-tc-paper rp-rep-paper" data-phone="" aria-label={sheet.title}><div className="rp-btile-body">
      <div className="rp-tc-paperhead">
        <div><h2>{sheet.title}</h2><p className="rp-money-note">{sheet.when}</p></div>
        {!sheet.empty && <div className="rp-rep-take">
          <SecondaryButton size="sm" onClick={() => downloadCsv(sheet.csv, `${stem}_${sheet.file}`)}>Spreadsheet</SecondaryButton>
          <SecondaryButton size="sm" onClick={() => printPage(sheetPage(sheet, press), sheet.title)}>Print</SecondaryButton>
        </div>}
      </div>
      {view && <div className="rp-rep-view">{view}</div>}
      {above}
      {sheet.empty ? <EmptyState inline title={sheet.empty} description={emptyAction ? undefined : "Pick another year at the top of the page."} action={emptyAction} /> : sheet.rows.length > 0 && (
        <table className="rp-tc-form rp-rep-table">
          <caption className="rp-sr-only">{sheet.title}</caption>
          <thead><tr>{sheet.cols.map((c, i) => <th key={i} scope="col" data-num={c.num || undefined} data-wide={c.wide || undefined} data-slim={c.slim || undefined}>{c.label || <span className="rp-sr-only">What</span>}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => r.head ? <tr key={r.id} data-head=""><th scope="colgroup" colSpan={sheet.cols.length}>{r.cells[0]}</th></tr> : (
              <tr key={r.id} data-sum={r.sum}>
                {r.cells.map((c, i) => {
                  const col = sheet.cols[i], last = i === r.cells.length - 1;
                  return <td key={i} data-num={col?.num || undefined} data-short={col?.short || undefined} data-wide={col?.wide || undefined} data-slim={col?.slim || undefined} data-tone={last ? r.tone : undefined}>
                    {i === words && onRow && r.sum === undefined ? <button type="button" className="rp-tc-link" onClick={() => onRow(r.id)}>{c}</button> : c}
                    {i === words && sheet.cols.map((x, k) => x.under && r.cells[k] && <small key={k} data-slim-line="">{x.under} {r.cells[k]}</small>)}
                    {i === words && r.note && <small>{r.note}</small>}
                  </td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!sheet.empty && !all && sheet.rows.length > MANY && <GhostButton size="sm" onClick={() => setAll(true)}>Show all {sheet.rows.length - 1}</GhostButton>}
      {sheet.notes.map((n) => <p key={n} className="rp-money-note rp-rep-note">{n}</p>)}
      {foot && <div className="rp-rep-foot">{foot}</div>}
    </div></article>
  );
}
