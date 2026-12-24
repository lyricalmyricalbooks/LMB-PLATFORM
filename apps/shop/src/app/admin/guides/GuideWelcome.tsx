// The first time an owner opens the admin: three things to be shown, or none (it replaced the 21-stop tour's welcome).
import { useId, useRef } from "react";
import { X } from "lucide-react";
import { useFocusTrap } from "../riso/components";
import { TileArt } from "../riso/tileArt";
import { useShopWords } from "../shopWords";
import type { Guide } from "./guides";
import "./guides.css";

export function GuideWelcome({ shopName, guides, appearance, onGuide, onClose }: { shopName: string; guides: Guide[]; appearance?: "light" | "dark"; onGuide: (guide: Guide) => void; onClose: () => void }) {
  const w = useShopWords();
  const ref = useRef<HTMLDivElement>(null);
  const title = useId();
  useFocusTrap(ref, true, onClose);
  return (
    <div className="rp gd-welcome" data-rp-appearance={appearance}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={title}>
        <button type="button" className="gd-x" aria-label="Close" onClick={onClose}><X size={20} aria-hidden /></button>
        <h2 id={title}>{shopName ? `Welcome to ${shopName}` : "Welcome to your shop"}</h2>
        <p>What would you like to do first? We'll point, you press.</p>
        <ul>
          {guides.map((g) => <li key={g.id}><button type="button" data-tone={g.tone} onClick={() => onGuide(g)}><TileArt name={g.art} /><b>{w(g.name)}</b><small>{g.stops.length} steps</small></button></li>)}
        </ul>
        <button type="button" className="gd-later" onClick={onClose}>I'll look around myself</button>
      </div>
    </div>
  );
}
