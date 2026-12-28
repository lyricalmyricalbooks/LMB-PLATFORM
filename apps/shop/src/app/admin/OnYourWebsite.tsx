// The foot of an admin page: where what is set here shows on the website, each line opening that exact setting in the
// designer. Which pages and which settings: connections.ts. Pages with their own website bar (WebsiteVisibilityBar) keep it.
import { ChevronRight, Palette } from "lucide-react";
import { shownOnWebsite } from "./connections";
import type { SettingAddress } from "../lib/studioLocation";
import { useShopWords } from "./shopWords";
import "./onYourWebsite.css";

export function OnYourWebsite({ page, onOpen }: { page: string; onOpen: (setting: SettingAddress) => void }) {
  const w = useShopWords(), shown = shownOnWebsite(page);
  if (!shown.length) return null;
  return (
    <section className="oyw" aria-labelledby="oyw-title" data-on-your-website={page}>
      <div className="oyw-head">
        <span className="oyw-icon" aria-hidden="true"><Palette size={18} strokeWidth={1.75} /></span>
        <div><h2 id="oyw-title">On your website</h2><p>{shown.length > 1 ? "Change how these look in the designer." : "Change how this looks in the designer."}</p></div>
      </div>
      <ul>{shown.map((s) => (
        <li key={s.at}><button type="button" onClick={() => onOpen(s.at)}><span>{w(s.label)}</span><ChevronRight size={16} aria-hidden /></button></li>
      ))}</ul>
    </section>
  );
}
