// "See it on your wall" in the product editor: mark which part of the photo is the picture itself, check the sizes, and see
// what shoppers see. Saved with the product as `wallView` (rules in features/site/extras/pdp-wall-view/wall.ts).
import { useEffect, useRef, useState } from "react";
import { SectionCard, SelectField } from "./riso/components";
import { SIZE_UNIT } from "./parcelUnits";
import { smallPhotoUrl } from "../features/site/photoSources";
import { isVideoItem } from "../features/site/bookVideo";
import { PAINTS, Room } from "../features/site/extras/pdp-wall-view/rooms";
import { cleanCrop, frameOf, fromUnit, inUnit, lengthText, sizeOption, startSizes, wallGap, type Crop } from "../features/site/extras/pdp-wall-view/wall";
import { productOptions, usesOptionPicker } from "../../shared/productOptions";
import "../features/site/extras/pdp-wall-view/wall.css";
import "./wallset.css";

/** Where the corners start: a little inside the photo, so all four can be seen and held. */
const START: Crop = { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
const LEAST = 0.08;
type Corner = "tl" | "tr" | "bl" | "br";
const CORNERS: [Corner, string][] = [["tl", "Top left corner"], ["tr", "Top right corner"], ["bl", "Bottom left corner"], ["br", "Bottom right corner"]];

/** The marked part after one corner moves to (x, y), never smaller than LEAST and never off the photo. */
export function moveCorner(crop: Crop, corner: Corner, x: number, y: number): Crop {
  const right = crop.x + crop.w, bottom = crop.y + crop.h, hold = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const L = corner[1] === "l" ? hold(x, 0, right - LEAST) : crop.x, R = corner[1] === "r" ? hold(x, crop.x + LEAST, 1) : right;
  const T = corner[0] === "t" ? hold(y, 0, bottom - LEAST) : crop.y, B = corner[0] === "b" ? hold(y, crop.y + LEAST, 1) : bottom;
  const at = (v: number) => Math.round(v * 10000) / 10000;
  return { x: at(L), y: at(T), w: at(R - L), h: at(B - T) };
}

export function WallSetting({ form, onChange }: { form: any; onChange: (wallView: any) => void }) {
  const raw = form.wallView || {}, on = raw.on === true, photos: any[] = (form.photos || []).filter((p: any) => p?.url && !isVideoItem(p));
  const photo = photos.find((p) => p.url === raw.photo) || photos[0], ratio = photo && photo.url === raw.photo ? Number(raw.ratio) || 0 : 0;
  const crop = cleanCrop(raw.crop) || START, [at, setAt] = useState("");
  const options = usesOptionPicker(form) ? productOptions(form) : [], option = sizeOption(form, raw.option);
  const rows = startSizes(form, crop, ratio || 1, SIZE_UNIT, raw.option), shown = rows.find((r) => r.key === at && r.w && r.h) || rows.find((r) => r.w && r.h);
  const set = (next: any) => onChange({ ...raw, ...next });
  const frame = useRef<HTMLDivElement>(null), held = useRef<Corner | null>(null);

  // The photo's own shape is read as it opens here, so a photo saved without its size still draws true.
  const measured = (img: HTMLImageElement) => {
    const r = img.naturalWidth / img.naturalHeight;
    if (Number.isFinite(r) && r > 0 && (raw.photo !== photo.url || Math.abs(ratio - r) > 0.01)) set({ photo: photo.url, ratio: Math.round(r * 10000) / 10000, crop });
  };
  // A photo that was taken away: start again on the first one.
  useEffect(() => { if (on && raw.photo && photo && raw.photo !== photo.url) set({ photo: photo.url, ratio: 0, crop: START }); });
  const drag = (e: React.PointerEvent) => {
    const box = frame.current?.getBoundingClientRect();
    if (held.current && box) set({ crop: moveCorner(crop, held.current, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height) });
  };
  const nudge = (corner: Corner, e: React.KeyboardEvent) => {
    const by = e.shiftKey ? 0.03 : 0.005, step = ({ ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] } as Record<string, [number, number]>)[e.key];
    if (!step) return;
    e.preventDefault();
    set({ crop: moveCorner(crop, corner, (corner[1] === "l" ? crop.x : crop.x + crop.w) + step[0], (corner[0] === "t" ? crop.y : crop.y + crop.h) + step[1]) });
  };
  const size = (key: string, side: "w" | "h", typed: string) => {
    const n = fromUnit(Number(typed.replace(",", ".")), SIZE_UNIT);
    set({ sizes: rows.map((r) => ({ key: r.key, w: r.w, h: r.h, ...(r.key === key ? { [side]: n } : {}) })) });
    setAt(key);
  };
  const spot = { left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` };
  const gap = on && photo && ratio ? wallGap(form, SIZE_UNIT) : "";
  const frames = shown ? frameOf(option ? { [option]: shown.key } : {}, shown.name) : "";

  return <SectionCard title="See it on your wall" description="Shoppers see it at its real size, in a room or on their own wall."
    actions={<button type="button" role="switch" aria-checked={on} aria-label="See it on your wall" className="rp-fk-switch" onClick={() => set({ on: !on })} />}>
    {!on ? null : !photo ? <p className="rp-hint" role="status">Add a photo of it first, taken straight on.</p> : <div className="ws">
      <figure>
        <div ref={frame} className="ws-mark" onPointerMove={drag} onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }}>
          <img src={smallPhotoUrl(photo, 900)} alt="" draggable={false} onLoad={(e) => measured(e.currentTarget)} />
          <i aria-hidden="true"><i style={spot} /></i>
          <span style={spot}>
            {CORNERS.map(([k, name]) => <button key={k} type="button" data-at={k} aria-label={`${name}. Move with the arrow keys.`} onKeyDown={(e) => nudge(k, e)}
              onPointerDown={(e) => { e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture?.(e.pointerId); held.current = k; }} />)}
          </span>
        </div>
        <figcaption><b>1. Mark the picture</b>Drag the corners to its edges.</figcaption>
        {photos.length > 1 && <div className="ws-photos" role="group" aria-label="Which photo">{photos.slice(0, 8).map((p, i) => <button key={p.url} type="button" aria-pressed={p.url === photo.url} aria-label={`Photo ${i + 1}`}
          onClick={() => { if (p.url !== photo.url) set({ photo: p.url, ratio: 0, crop: START }); }}><img src={smallPhotoUrl(p, 160)} alt="" /></button>)}</div>}
      </figure>
      <figure>
        <div className="ws-room">{ratio > 0 && <Room room="sofa" paint={PAINTS[0]} words={shown && [lengthText(shown.w, SIZE_UNIT), lengthText(shown.h, SIZE_UNIT)]} art={shown && { src: smallPhotoUrl(photo, 900), crop, ratio, w: shown.w, h: shown.h, frame: frames }} />}</div>
        <figcaption><b>What shoppers see</b>{shown ? `${shown.name ? `${shown.name}, over` : "Over"} a ${lengthText(200, SIZE_UNIT, true)} sofa.` : "Fill in a size to see it here."}</figcaption>
      </figure>
      <div className="ws-sizes">
        <p><b>2. Check the sizes</b>{rows.length > 1 ? "Width, then height. A choice left empty doesn't show the button." : "Width, then height, without a frame."}</p>
        {options.length > 1 && <SelectField label="What changes its size" value={option} onChange={(e) => set({ option: e.target.value, sizes: [] })}>
          {options.map((o) => <option key={o.name} value={o.name}>{o.name}</option>)}<option value="">Nothing, it comes in one size</option></SelectField>}
        <ul>{rows.map((r) => <li key={r.key} data-on={r.key === shown?.key || undefined}>
          <strong>{r.name || "This product"}</strong>
          <SizeBox label={`${r.name || "Its"} width in ${SIZE_UNIT}`} cm={r.w} onType={(v) => size(r.key, "w", v)} onFocus={() => setAt(r.key)} /><span aria-hidden="true">×</span>
          <SizeBox label={`${r.name || "Its"} height in ${SIZE_UNIT}`} cm={r.h} onType={(v) => size(r.key, "h", v)} onFocus={() => setAt(r.key)} /><span>{SIZE_UNIT}</span>
        </li>)}</ul>
        {gap && <p className="ws-gap" role="status">Shoppers see it once a size is filled in.</p>}
      </div>
    </div>}
  </SectionCard>;
}

/** Keeps what is being typed ("50." or an empty box) while the number behind it follows. */
function SizeBox({ label, cm, onType, onFocus }: { label: string; cm: number; onType: (v: string) => void; onFocus: () => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return <input aria-label={label} inputMode="decimal" value={typed ?? (cm ? String(inUnit(cm, SIZE_UNIT)) : "")} onFocus={onFocus}
    onChange={(e) => { const v = e.target.value.replace(/[^\d.,]/g, "").slice(0, 7); setTyped(v); onType(v); }} onBlur={() => setTyped(null)} />;
}
