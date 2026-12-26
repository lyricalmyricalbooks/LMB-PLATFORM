// Studio actions › Studio Health (3.3): checks the page shown in the preview (healthAudit.ts) plus the whole draft's
// data checks (studioChecks.ts). Each finding can be shown on the page and its part opened for editing. Read-only:
// nothing is changed until the owner edits the part.
import { useShopWords } from "../shopWords";
import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronDown, TriangleAlert } from "lucide-react";
import { Dialog, SecondaryButton, StatusBadge } from "../riso/components";
import { CATEGORY_LABELS, summarise, type HealthFinding } from "./healthAudit";

type BodyProps = {
  /** Runs the page audit; null when the preview isn't ready. */
  run: () => HealthFinding[] | null;
  pageLabel: string;
  deviceLabel: string;
  /** Data checks over the whole draft (every page). */
  designResults: { tone: "ok" | "warn"; text: string }[];
  onShow: (finding: HealthFinding) => void;
  onFix: (finding: HealthFinding) => void;
  /** Checks again whenever this changes (each time the dialog or the Workbench tab opens, after a publish…). */
  runKey?: unknown;
  /** Told how many things need fixing after each check (null = the preview wasn't ready). */
  onResult?: (issues: number | null) => void;
  /** "Check every page" (StudioSiteHealth), shown under this page's results. */
  site?: ReactNode;
};
type Props = BodyProps & { open: boolean; onClose: () => void };

/** The Health list itself: shown in the Workbench (desktop) and inside the Studio Health dialog (phones). */
export function HealthFindings(p: BodyProps) {
  const w = useShopWords();
  const [findings, setFindings] = useState<HealthFinding[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const check = () => {
    const found = p.run();
    setFindings(found); setCheckedAt(Date.now());
    p.onResult?.(found ? summarise(found).issues : null);
  };
  // Each time it opens, check the page as it is now.
  useEffect(() => { if (p.runKey) check(); }, [p.runKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const summary = findings ? summarise(findings) : null;
  const issues = (findings || []).filter(f => f.severity === "issue");
  const tips = (findings || []).filter(f => f.severity === "tip");
  const warned = p.designResults.filter(r => r.tone === "warn"), fine = p.designResults.filter(r => r.tone === "ok");
  const row = (f: HealthFinding) => (
    <li key={f.id} className="studio-health-item" data-health-id={f.id}>
      <div>
        <strong>{w(f.title)}{f.count > 1 ? ` (${f.count} places)` : ""}</strong>
        <small>{/[“"]/.test(f.detail) ? f.detail : w(f.detail)}</small>
        <small className="studio-health-where"><span className="studio-health-cat">{CATEGORY_LABELS[f.category]}</span>{f.owner?.label && <span>In: {f.owner.label}</span>}</small>
      </div>
      <div className="studio-health-actions">
        {f.element && <SecondaryButton size="sm" onClick={() => p.onShow(f)}>Show me</SecondaryButton>}
        {f.owner && <SecondaryButton size="sm" onClick={() => p.onFix(f)}>Edit this part</SecondaryButton>}
      </div>
    </li>
  );
  return (
      <div className="studio-health" data-studio-panel="health">
        <div className="studio-health-bar">
          <span>Checking <strong>{p.pageLabel}</strong> at <strong>{p.deviceLabel}</strong> size{checkedAt ? ` · ${new Date(checkedAt).toLocaleTimeString()}` : ""}.</span>
          <SecondaryButton size="sm" onClick={check}>Check again</SecondaryButton>
        </div>
        {findings === null && <p className="studio-empty">The preview isn't ready yet. Wait for it to load, then choose Check again.</p>}
        {summary && <p className="studio-health-summary" role="status">
          {summary.issues ? <StatusBadge tone="warning">{summary.issues} to fix</StatusBadge> : <StatusBadge tone="success">Nothing to fix</StatusBadge>}
          {summary.tips > 0 && <StatusBadge tone="info">{summary.tips} suggestion{summary.tips === 1 ? "" : "s"}</StatusBadge>}
        </p>}
        {issues.length > 0 && <section><h3>Fix before publishing</h3><ul className="studio-health-list">{issues.map(row)}</ul></section>}
        {tips.length > 0 && <section><h3>Worth a look</h3><ul className="studio-health-list">{tips.map(row)}</ul></section>}
        {p.site}
        {p.designResults.length > 0 && <section>
          <h3>Your settings</h3>
          {warned.length > 0 && <ul className="studio-health-list">
            {warned.map(r => <li key={r.text} className="studio-health-item"><div><strong className="studio-health-warn"><TriangleAlert size={16} aria-hidden="true" /><span>{r.text}</span></strong></div></li>)}
          </ul>}
          {fine.length > 0 && <details className="studio-health-fine" data-health-fine>
            <summary><Check size={16} aria-hidden="true" /><span>{fine.length} {fine.length === 1 ? "thing is" : "things are"} already right</span><ChevronDown size={16} aria-hidden="true" /></summary>
            <ul>{fine.map(r => <li key={r.text}>{r.text}</li>)}</ul>
          </details>}
        </section>}
        <p className="studio-hint">This looks at the page and size you have open. Check every page covers the rest; for phones, switch to the phone size in the top bar first.</p>
      </div>
  );
}

export function StudioHealth({ open, onClose, ...body }: Props) {
  return (
    <Dialog open={open} onClose={onClose} size="lg" title="Website check"
      description="Checks the page in the preview for things shoppers notice: text that's hard to read, pictures without descriptions, small buttons, broken links, heavy pictures and search basics.">
      <HealthFindings {...body} runKey={open ? (body.runKey ?? true) : 0} />
    </Dialog>
  );
}
