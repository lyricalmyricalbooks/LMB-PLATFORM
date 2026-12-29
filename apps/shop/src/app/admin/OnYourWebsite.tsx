// "On your website": where what is on this admin page shows on the website, each line opening that exact place in the
// designer. At the foot of a page, an order (`OnYourWebsite`), or beside a product (`compact`). Which lines: connections.ts.
import { ChevronRight, Palette } from "lucide-react";
import { shownOnWebsite, type WebsiteLink } from "./connections";
import type { StudioLocation } from "../lib/studioLocation";
import { useShopWords } from "./shopWords";
import "./onYourWebsite.css";

export function WebsiteLinks({ name, says, links, onOpen, compact }: { name: string; says: string; links: WebsiteLink[]; onOpen: (to: StudioLocation) => void; compact?: boolean }) {
  const w = useShopWords();
  if (!links.length) return null;
  return (
    <section className="oyw" data-compact={compact || undefined} aria-labelledby="oyw-title" data-on-your-website={name}>
      <div className="oyw-head">
        <span className="oyw-icon" aria-hidden="true"><Palette size={18} strokeWidth={1.75} /></span>
        <div><h2 id="oyw-title">On your website</h2><p>{w(says)}</p></div>
      </div>
      <ul>{links.map((s) => (
        <li key={s.label}><button type="button" onClick={() => onOpen(s.to)}><span>{w(s.label)}</span><ChevronRight size={16} aria-hidden /></button></li>
      ))}</ul>
    </section>
  );
}

export function OnYourWebsite({ page, onOpen }: { page: string; onOpen: (to: StudioLocation) => void }) {
  const links = shownOnWebsite(page).map(({ at, label }) => ({ label, to: { setting: at } }));
  return <WebsiteLinks name={page} links={links} onOpen={onOpen} says={links.length > 1 ? "Change how these look in the designer." : "Change how this looks in the designer."} />;
}
