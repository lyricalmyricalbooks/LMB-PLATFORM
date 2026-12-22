import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Report } from "./reports";

/** A ready-made report in the chat: short lines, the page each opens, and one or two next steps. */
export function ReportCard({ report, busy, onOpen, onDo }: { report: Report; busy: boolean; onOpen: (place: string) => void; onDo: (does: "restock" | "sale" | "orders" | "seo") => void }) {
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const copy = () => navigator.clipboard.writeText(report.copy!).then(() => setCopied("yes"), () => setCopied("no"));
  return (
    <div className="hp-card hp-report">
      <p className="hp-title">{report.title}</p>
      {report.intro && <p className="hp-report-intro">{report.intro}</p>}
      {report.groups.map((group, g) => (
        <section key={g}>
          {group.heading && <h4>{group.heading}</h4>}
          <ul>
            {group.rows.map((row, i) => {
              const words = <><span className="hp-report-what"><strong>{row.title}</strong>{row.detail && <span>{row.detail}</span>}</span>{row.figure && <b>{row.figure}</b>}</>;
              return <li key={i}>{row.open ? <button type="button" onClick={() => onOpen(row.open!)}>{words}<ChevronRight size={16} aria-hidden /></button> : <div>{words}</div>}</li>;
            })}
          </ul>
        </section>
      ))}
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
