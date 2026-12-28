import { useId, useRef } from "react";
import { Camera } from "lucide-react";

/** A first product's photo, or a drawing that holds its place (27 December 2026). */
export function StartPhoto({ url, drawing, disabled, onPick, onDraw }: { url: string; drawing: boolean; disabled?: boolean; onPick: (file: File) => void; /** Left out where drawings are off. */ onDraw?: () => void }) {
  const id = useId(), input = useRef<HTMLInputElement>(null);
  const own = !!url && !drawing;
  return (
    <div className="rp-start-photo">
      <label htmlFor={id}>{url ? <img src={url} alt={drawing ? "A drawing, for now" : "Your photo"} /> : <Camera size={26} strokeWidth={1.7} aria-hidden />}</label>
      <span>
        <button type="button" data-link="" disabled={disabled} onClick={() => input.current?.click()}>{own ? "Change photo" : "Choose a photo"}</button>
        {drawing ? <small>The drawing stays until you add a photo.</small> : !own && onDraw ? <small>No photo yet? <button type="button" disabled={disabled} onClick={onDraw}>Use a drawing for now</button></small> : null}
      </span>
      <input ref={input} id={id} type="file" accept="image/*" className="rp-sr-only" tabIndex={-1} aria-label="Photo" disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
    </div>
  );
}
