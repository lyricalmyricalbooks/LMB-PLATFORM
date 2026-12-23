import { useEffect, useId, useRef, type ReactNode } from "react";
import { ImagePlus } from "lucide-react";

/** A row in a white card with a switch at its end. */
export function StageSwitch({ title, note, checked, onChange, disabled, action }: {
  title: string; note?: ReactNode; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean;
  /** A link in the row that isn't the switch itself, such as Change. */
  action?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="rp-stage-row">
      <span className="rp-stage-row-words"><strong id={id}>{title}</strong>{(note || action) && <small>{note}{action && <>{" "}{action}</>}</small>}</span>
      <button type="button" role="switch" className="rp-stage-switch" aria-checked={checked} aria-labelledby={id} disabled={disabled} onClick={() => onChange(!checked)} />
    </div>
  );
}

/** The photo box: the picture chosen, its name and Change photo. */
export function StagePhoto({ file, url, onPick, disabled, empty, note, change = "Change photo" }: {
  file: File | null; url: string; onPick: (file: File) => void; disabled?: boolean;
  /** The words before a photo is chosen. */
  empty: string; note?: string; change?: string;
}) {
  return (
    <label className="rp-stage-photo">
      {url ? <img src={url} alt="" /> : <i aria-hidden="true"><ImagePlus size={26} strokeWidth={1.75} /></i>}
      <span><strong>{file ? file.name : empty}</strong>{file ? <u>{change}</u> : note}</span>
      <input type="file" accept="image/*" className="rp-sr-only" disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
    </label>
  );
}

/** A button that opens the computer's file window. */
export function FileButton({ children, accept, multiple, disabled, className, onFiles, label }: {
  children: ReactNode; accept: string; multiple?: boolean; disabled?: boolean; className: string; onFiles: (files: File[]) => void; label: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => input.current?.click()}>{children}</button>
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} aria-label={label}
        onChange={(e) => { const files = [...(e.target.files || [])]; e.target.value = ""; if (files.length) onFiles(files); }} />
    </>
  );
}

/** Something a button just opened, brought into view when the page is short. */
export function ScrollReveal({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, []);
  return <div ref={box}>{children}</div>;
}

/** What went wrong, brought into view: on a short page it would otherwise sit below the fold, unseen. Each new message is shown again. */
export function StageError({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <ScrollReveal key={children}>
      <div role="alert" className="rp-stage-fields">
        <p className="rp-stage-error">{children}</p>
        {action && <div>{action}</div>}
      </div>
    </ScrollReveal>
  );
}
