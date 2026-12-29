// Small parts the redesigned Shipping pages share: an amount box, a pile of photos, how many, and a line to press.
import { useId, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight, Package } from "lucide-react";
import { MONEY_SIGN } from "../moneySign";
import { productPhoto } from "../productPhoto";
import { Photo } from "../riso/board";
import { isBlank, num, type Goods } from "./shipWork";

/** Moves to something the page may not have drawn yet: looks for a few frames, then lets it be. */
export function whenDrawn(id: string, then: (el: HTMLElement) => void, tries = 12) {
  requestAnimationFrame(() => { const el = document.getElementById(id); if (el) then(el); else if (tries > 1) whenDrawn(id, then, tries - 1); });
}
const quietly = (el: HTMLElement) => el.focus({ preventScroll: true });
export const focusOn = (id: string) => whenDrawn(id, quietly);
/** Moves to a box and brings it into view, its price ready to type over. A page that has just opened is put at its top once
    its address settles (riso/pageScroll.ts), which can come after this, so for half a second the box is brought back. */
export const goTo = (id: string) => whenDrawn(id, (el) => {
  quietly(el);
  if (el instanceof HTMLInputElement) el.select();
  const until = performance.now() + 500;
  let moved = false;
  const own = () => { moved = true; }, acts = ["wheel", "touchstart", "keydown", "pointerdown"];
  acts.forEach((a) => addEventListener(a, own, { once: true, passive: true }));
  const hold = () => {
    const r = el.getBoundingClientRect(), out = r.top < 80 || r.bottom > innerHeight - 100;
    if (!moved && document.activeElement === el && out) el.scrollIntoView?.({ block: "center" });
    if (!moved && el.isConnected && performance.now() < until) requestAnimationFrame(hold); else acts.forEach((a) => removeEventListener(a, own));
  };
  el.scrollIntoView?.({ block: "center" }); hold();
});
/** Enter in a box does what the main button does. Not in a search box or a longer text, where Enter has its own job. */
export const onEnter = (then: () => void) => (e: KeyboardEvent) => {
  const box = e.target;
  if (e.key !== "Enter" || e.nativeEvent.isComposing || e.defaultPrevented || !(box instanceof HTMLInputElement) || ["checkbox", "radio", "search"].includes(box.type)) return;
  e.preventDefault(); then();
};
/** A box for an amount, a weight or a few words. An amount tidies itself when you leave it: "12" reads 12.00. */
export function Amount({ id, label, value, onChange, unit = "money", note, placeholder, error, wide, invalid }: {
  id?: string; label: string; value: unknown; onChange: (v: string) => void; unit?: "money" | "g" | "%" | "words" | "count"; note?: ReactNode; placeholder?: string; error?: string; wide?: boolean; invalid?: boolean;
}) {
  const own = useId(), box = id || own, said = error || note;
  return (
    <div className="shn-field" data-wide={wide || undefined}>
      <label htmlFor={box}>{label}</label>
      <span className="shn-in">
        {unit === "money" && <em aria-hidden="true">{MONEY_SIGN}</em>}
        <input id={box} type="text" inputMode={unit === "words" ? undefined : "decimal"} autoComplete="off" value={String(value ?? "")} placeholder={placeholder}
          aria-invalid={invalid || !!error || undefined} aria-describedby={said ? `${box}-note` : undefined} onChange={(e) => onChange(e.target.value)}
          onBlur={() => { if (unit === "money" && !isBlank(value)) { const tidy = num(value).toFixed(2); if (tidy !== String(value)) onChange(tidy); } }} />
        {(unit === "g" || unit === "%") && <em aria-hidden="true">{unit}</em>}
      </span>
      {said && <small id={`${box}-note`} role={error ? "alert" : undefined} data-bad={error ? "" : undefined}>{said}</small>}
    </div>
  );
}

export const GoodsPhoto = ({ goods, size }: { goods: Goods; size: number }) => <Photo src={productPhoto(goods.book)} name={goods.name} size={size} />;
/** Up to three photos of what is on a profile. */
export function Pile({ goods, size }: { goods: Goods[]; size: number }) {
  if (!goods.length) return <span className="shn-pile" data-none style={{ width: size, height: size }} aria-hidden="true"><Package size={Math.round(size * 0.45)} strokeWidth={1.8} /></span>;
  return <span className="shn-pile" aria-hidden="true">{goods.slice(0, 3).map((g) => <GoodsPhoto key={g.id} goods={g} size={size} />)}</span>;
}
/** A row that opens something, with its answer on the right. */
export function OpenRow({ media, name, note, value, onOpen, label }: { media: ReactNode; name: ReactNode; note?: ReactNode; value?: ReactNode; onOpen: () => void; label?: string }) {
  return <button type="button" className="shn-openrow" onClick={onOpen} aria-label={label}>{media}<span><b>{name}</b>{note && <small>{note}</small>}</span>{value !== undefined && <em>{value}</em>}<ChevronRight size={18} aria-hidden /></button>;
}
/** The product a price is tried with. */
export const goodsOptions = (goods: Goods[]) => goods.map((g) => <option key={g.id} value={g.id}>{g.name}</option>);
