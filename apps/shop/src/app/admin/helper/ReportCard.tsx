import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { usePhotoFinder } from "../productPhotos";
import { Photo } from "../riso/board";
import type { Report, ReportDoes } from "./reports";
import { barsFor } from "./tileRules";
import { Lead, Spark } from "./tiles";

/** A ready-made report in the chat: short lines, the page each opens, and one or two next steps. */
export function ReportCard({ report, busy, onOpen, onDo, onAsk }: { report: Report; busy: boolean; onOpen: (place: string) => void; onDo: (does: ReportDoes) => void; onAsk: (words: string) => void }) {
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const photo = usePhotoFinder();
  const copy = () => navigator.clipboard.writeText(report.copy!).then(() => setCopied("yes"), () => setCopied("no"));
  // One line with a figure and no heading of its own is what the report is about: it stands large on top.
  const [top] = report.groups, main = top && !top.heading && top.rows.length === 1 && top.rows[0].figure && !top.rows[0].open ? top.rows[0] : null;
  const groups = main ? report.groups.slice(1) : report.groups;
  const tone = report.tone || "mint", side = main && report.spark ? <Spark bars={report.spark} /> : undefined;
  return (
    <div className="hp-card hp-report">
      {main ? <Lead tone={tone} title={report.title} figure={main.figure} note={[main.title, main.detail].filter(Boolean).join(". ")} side={side} />
        : <Lead tone={tone} kicker={report.headline ? report.title : undefined} title={report.headline || report.title} note={report.intro} />}
      {!!groups.length && <div className="hp-groups" data-one={groups.length === 1 || groups.some((g) => g.long) || undefined}>{groups.map((group, g) => {
        const bars = group.rows.length > 2 && group.rows.every((r) => r.figure && !r.detail) ? barsFor(group.rows.map((r) => r.figure!)) : null;
        const pics = group.rows.map((r) => photo({ title: r.title })), some = pics.some(Boolean);
        return (
        <section key={g} data-tone={tone}>
          {group.heading && <h4>{group.heading}</h4>}
          <ul>
            {group.rows.map((row, i) => {
              const words = <>{some && <Photo src={pics[i]} name={row.title} size={48} />}<span className="hp-report-what"><strong>{row.title}</strong>{row.detail && <span>{row.detail}</span>}{bars && <i className="hb-bar" aria-hidden><i style={{ width: `${bars[i]}%` }} /></i>}</span>{row.figure && <b>{row.figure}</b>}</>;
              return <li key={i}>{row.ask ? <div>{words}<button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy} aria-label={`${row.askLabel}: ${row.title}`} onClick={() => onAsk(row.ask!)}>{row.askLabel}</button></div> : row.open ? <button type="button" onClick={() => onOpen(row.open!)}>{words}<ChevronRight size={16} aria-hidden /></button> : <div>{words}</div>}</li>;
            })}
          </ul>
        </section>
        );
      })}</div>}
      {(report.copy || report.next) && (
        <div className="hp-acts">
          {report.copy && <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => void copy()}>{copied === "yes" ? "Copied" : "Copy the list"}</button>}
          {report.next?.map((n) => <button key={n.label} type="button" className={`rp-btn rp-btn-${"first" in n && n.first ? "primary" : "secondary"} rp-btn-sm`} disabled={busy && "does" in n} onClick={() => ("does" in n ? onDo(n.does) : onOpen(n.open))}>{n.label}</button>)}
          {copied === "no" && <span className="rp-hint" role="alert">Your browser didn't allow copying. Select the lines above instead.</span>}
        </div>
      )}
    </div>
  );
}
