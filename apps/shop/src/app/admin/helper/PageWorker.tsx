import { useEffect } from "react";
import { Check, Hand, X } from "lucide-react";
import { HelperLogo } from "./HelperLogo";
import { closeWork, putBack, stopWork, useWork, workNow, workPage } from "./pageWork";
import { readable } from "./pageBoxes";
import "./pageWorker.css";

const clip = (s: string) => (s.length > 60 ? `${s.slice(0, 58)}…` : s);

/** Beside the page while the helper fills it in: what it typed, what is still the owner's, and the way back. */
export function PageWorker({ tab, appearance }: { tab: string; appearance: "light" | "dark" }) {
  const work = useWork();
  // Leaving the page ends it: the boxes are gone.
  useEffect(() => () => { if (workNow()?.step !== "opening") closeWork(); }, [tab]);
  if (!work) return null;
  const { step, filled, missing, save } = work, busy = step === "opening" || step === "reading" || step === "filling";
  const typed = filled.filter((f) => !f.yours).length, yours = filled.filter((f) => f.yours);
  const title = step === "opening" ? `Opening ${work.page}` : step === "reading" ? "Finding the boxes" : step === "filling" ? "Filling it in" : step === "back" ? "Put back as it was"
    : step === "done" ? (typed ? `Check it, then press ${save}` : "This one is yours to press") : step === "none" ? "I couldn’t find where that goes" : "I had to stop";
  return (
    <section className="hp-worker rp" data-rp-appearance={appearance} data-step={busy ? "busy" : step} data-beside={work.beside || undefined} aria-label="The helper is filling in this page">
      <header>
        <HelperLogo size={34} />
        <div role="status"><strong>{title}</strong>{busy && <i aria-hidden />}</div>
        <button type="button" className="hp-round" aria-label={busy ? "Stop" : "Close"} onClick={busy ? stopWork : closeWork}><X size={18} aria-hidden /></button>
      </header>
      {!!filled.length && step !== "back" && (
        <ul>
          {filled.map((f, i) => <li key={i} data-yours={f.yours || undefined}>
            {f.yours ? <Hand size={15} aria-hidden /> : <Check size={15} aria-hidden />}
            <span>{f.label}</span>
            <strong>{f.yours ? `Turn this ${f.now.toLowerCase()}` : clip(readable(f.type, f.now))}</strong>
            {!f.yours && f.was && <s><span className="rp-sr-only">was </span>{clip(readable(f.type, f.was))}</s>}
          </li>)}
        </ul>
      )}
      {step === "done" && (missing || !!yours.length) && <p>{missing ? `Still needed: ${missing.charAt(0).toLowerCase()}${missing.slice(1)}` : "It may work the moment you press it, so I left it to you."}</p>}
      {step === "none" && <p>{missing ? `It needs ${missing.charAt(0).toLowerCase()}${missing.slice(1)}. ` : ""}Nothing was changed. You can fill it in here yourself.</p>}
      {step === "failed" && <p role="alert">{work.problem} Nothing was saved.</p>}
      {step === "back" && <p>Nothing was saved.</p>}
      {step === "done" && !!typed && <footer><span>Not saved yet</span><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={putBack}>Put it back</button></footer>}
      {step === "failed" && <footer><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => void workPage(work)}>Try again</button></footer>}
    </section>
  );
}
