import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Report, ReportDoes } from "./reports";
import { barsFor } from "./tileRules";
import { Lead } from "./tiles";

/** A ready-made report in the chat: short lines, the page each opens, and one or two next steps. */
export function ReportCard({ report, busy, onOpen, onDo, onAsk }: { report: Report; busy: boolean; onOpen: (place: string) => void; onDo: (does: ReportDoes) => void; onAsk: (words: string) => void }) {
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const copy = () => navigator.clipboard.writeText(report.copy!).then(() => setCopied("yes"), () => setCopied("no"));
  // One line with a figure and no heading of its own is what the report is about: it stands large in the coloured tile.
  const [top] = report.groups, main = top && !top.heading && top.rows.length === 1 && top.rows[0].figure && !top.rows[0].open ? top.rows[0] : null;
  const groups = main ? report.groups.slice(1) : report.groups;
  return (
    <div className="hp-card hp-report">
      <Lead tone={report.tone || "mint"} title={report.title} figure={main?.figure} note={main ? [main.title, main.detail].filter(Boolean).join(". ") : report.intro} />
      {!!groups.length && <div className="hb-tiles">{groups.map((group, g) => {
        const bars = group.rows.every((r) => r.figure && !r.detail) ? barsFor(group.rows.map((r) => r.figure!)) : null;
        return (
        <section key={g} data-size={groups.length === 1 || groups.some((g) => g.long) ? "long" : "wide"} data-tone={report.tone || "mint"}>
          {group.heading && <h4>{group.heading}</h4>}
          <ul>
            {group.rows.map((row, i) => {
              const words = <><span className="hp-report-what"><strong>{row.title}</strong>{row.detail && <span>{row.detail}</span>}</span>{row.figure && <b>{row.figure}</b>}</>;
              return <li key={i}>{row.ask ? <div>{words}<button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy} aria-label={`${row.askLabel}: ${row.title}`} onClick={() => onAsk(row.ask!)}>{row.askLabel}</button></div> : row.open ? <button type="button" onClick={() => onOpen(row.open!)}>{words}<ChevronRight size={16} aria-hidden /></button> : <div>{words}</div>}{bars && <i aria-hidden style={{ width: `${bars[i]}%` }} />}</li>;
            })}
          </ul>
        </section>
        );
      })}</div>}
      {(report.copy || report.next) && (
        <div className="hp-acts">
          {report.copy && <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => void copy()}>{copied === "yes" ? "Copied" : "Copy the list"}</button>}
          {report.next?.map((n) => <button key={n.label} type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy && "does" in n} onClick={() => ("does" in n ? onDo(n.does) : onOpen(n.open))}>{n.label}</button>)}
          {copied === "no" && <span className="rp-hint" role="alert">Your browser didn't allow copying. Select the lines above instead.</span>}
        </div>
      )}
    </div>
  );
}
