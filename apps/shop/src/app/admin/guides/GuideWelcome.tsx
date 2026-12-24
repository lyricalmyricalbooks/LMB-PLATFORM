// The first time an owner is in the admin: a short tour, and the how-to guides most useful to a new shop. After the tour it
// comes back once with the guides alone. Take the tour in the account menu opens it again.
import { useId, useRef } from "react";
import { X } from "lucide-react";
import { useFocusTrap } from "../riso/components";
import { TileArt } from "../riso/tileArt";
import { useShopWords } from "../shopWords";
import type { Guide } from "./guides";
import "./guides.css";

export function GuideWelcome({ shopName, tour, guides, appearance, onGuide, onClose }: {
  shopName: string; /** The tour; left out once it has been taken. */ tour?: Guide; guides: Guide[];
  appearance?: "light" | "dark"; onGuide: (guide: Guide) => void; onClose: () => void;
}) {
  const w = useShopWords();
  const ref = useRef<HTMLDivElement>(null);
  const title = useId();
  useFocusTrap(ref, true, onClose);
  return (
    <div className="rp gd-welcome" data-rp-appearance={appearance}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={title}>
        <h2 id={title}>{!tour ? "Now you know your way around" : shopName ? `Welcome to ${shopName}` : "Welcome to your shop"}</h2>
        {tour && (
          <button type="button" className="gd-tour" onClick={() => onGuide(tour)}>
            <span><b>See where everything is</b><small>A quick tour, {tour.stops.length} stops</small><span className="gd-go">Take the tour</span></span>
            <TileArt name={tour.art} />
          </button>
        )}
        <p>{tour ? "Or be shown how. We point, you press." : "Want to be shown how to do something? We point, you press."}</p>
        <ul>
          {guides.map((g) => <li key={g.id}><button type="button" data-tone={g.tone} onClick={() => onGuide(g)}><TileArt name={g.art} /><b>{w(g.name)}</b><small>{g.stops.length} steps</small></button></li>)}
        </ul>
        <div className="gd-bottom"><span>All of this stays under Help.</span><button type="button" className="gd-later" onClick={onClose}>{tour ? "I'll look around myself" : "Not now"}</button></div>
        <button type="button" className="gd-x" aria-label="Close" onClick={onClose}><X size={20} aria-hidden /></button>
      </div>
    </div>
  );
}
