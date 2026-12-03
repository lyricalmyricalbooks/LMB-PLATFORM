// Colour dots (sizes and colours plan step 4): the owner picks each colour's dot, either a colour or one of the
// product's photos (a close-up of the fabric or glaze). Unset values keep the colour guessed from their name
// (shared/productSwatches.ts `swatchFor`), and a value no guess knows shows a plain ring until one is picked.
import { RotateCcw } from "lucide-react";
import { ownSwatch, swatchColorFor, swatchOptionOf, withSwatch, type Swatch } from "../../shared/productSwatches";
import { usesOptionPicker } from "../../shared/productOptions";
import { smallPhotoUrl } from "../features/site/photoSources";
import { isVideoItem } from "../features/site/bookVideo";

/** The dot a value shows today, for the preview: own pick, else the guess, else nothing. */
export function dotPreview(form: any, optionName: string, value: string): Swatch | null {
  return ownSwatch(form, optionName, value) || (swatchColorFor(value) ? { color: swatchColorFor(value)! } : null);
}

export function ChoiceDots({ form, onChange }: { form: any; onChange: (swatches: Record<string, Record<string, Swatch>>) => void }) {
  const option = usesOptionPicker(form) ? swatchOptionOf(form) : null;
  if (!option || option.values.length < 1) return null;
  const photos = (Array.isArray(form.photos) ? form.photos : []).filter((p: any) => p?.url && !isVideoItem(p));
  const set = (value: string, swatch: Swatch | null) => onChange(withSwatch(form.swatches, option.name, value, swatch));
  const unguessed = option.values.filter((v) => !dotPreview(form, option.name, v)).length;
  return (
    <div className="be-dots" aria-labelledby="be-dots-title">
      <div className="be-dots-head">
        <h4 id="be-dots-title">{option.name} dots</h4>
        <p className="rp-hint">
          The dot shoppers tap for each {option.name.toLowerCase()}. Pick a colour, or use one of this product's photos for a fabric or pattern.
          {unguessed > 0 && ` ${unguessed === 1 ? "One needs" : `${unguessed} need`} a dot.`}
        </p>
      </div>
      <ul className="be-dots-list">
        {option.values.map((value) => {
          const own = ownSwatch(form, option.name, value);
          const dot = dotPreview(form, option.name, value);
          const colour = own?.color || dot?.color || "#cccccc";
          const id = `be-dot-${option.name}-${value}`.replace(/\W+/g, "-");
          return (
            <li key={value} className="be-dots-row">
              <span className={`be-dot${dot ? "" : " is-empty"}`} aria-hidden="true"
                style={dot?.image ? { backgroundImage: `url("${dot.image.replace(/"/g, "%22")}")` } : dot?.color ? { backgroundColor: dot.color } : undefined} />
              <span className="be-dots-name">
                {value}
                <small>{own?.image ? "Photo" : own?.color ? "Your colour" : dot ? "Guessed from the name" : "No dot yet"}</small>
              </span>
              <label className="be-dots-colour" htmlFor={`${id}-c`}>
                <span className="sr-only">Colour for {value}</span>
                <input id={`${id}-c`} type="color" value={colour} onChange={(e) => set(value, { color: e.target.value })} />
              </label>
              {photos.length > 0 && (
                <select className="rp-input be-dots-photo" aria-label={`Photo for ${value}`} value={own?.image || ""}
                  onChange={(e) => set(value, e.target.value ? { image: e.target.value } : own?.color ? { color: own.color } : null)}>
                  <option value="">No photo</option>
                  {photos.map((p: any, i: number) => <option key={p.url} value={smallPhotoUrl(p, 96) || p.url}>{i === 0 ? "Cover photo" : `Image ${i + 1}`}{p.choice ? ` (${p.choice})` : ""}</option>)}
                </select>
              )}
              {own && (
                <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm be-dots-reset" onClick={() => set(value, null)} aria-label={`Use the guessed dot for ${value}`}>
                  <RotateCcw size={13} aria-hidden /> Reset
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
