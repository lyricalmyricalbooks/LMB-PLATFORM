// "On your website": where what is on this admin page shows on the website, each line opening that exact place in the
// designer. At the foot of a page (`OnYourWebsite`), beside a product or an order (`compact`), or inside a card that already
// has that name (`inside`, a collection). Which lines: connections.ts.
import { ChevronRight, Palette } from "lucide-react";
import { shownOnWebsite, type WebsiteLink } from "./connections";
import type { StudioLocation } from "../lib/studioLocation";
import { useShopWords } from "./shopWords";
import "./onYourWebsite.css";

export function WebsiteLinks({ name, says, links, onOpen, compact, inside }: { name: string; says: string; links: WebsiteLink[]; onOpen: (to: StudioLocation) => void; compact?: boolean; inside?: boolean }) {
  const w = useShopWords();
  if (!links.length) return null;
  const list = (
    <ul>{links.map((s) => (
      <li key={s.label}><button type="button" onClick={() => onOpen(s.to)}><span>{w(s.label)}</span><ChevronRight size={16} aria-hidden /></button></li>
    ))}</ul>
  );
  if (inside) return <div className="oyw" data-inside data-on-your-website={name}><p>{w(says)}</p>{list}</div>;
  return (
    <section className="oyw" data-compact={compact || undefined} aria-labelledby="oyw-title" data-on-your-website={name}>
      <div className="oyw-head">
        <span className="oyw-icon" aria-hidden="true"><Palette size={18} strokeWidth={1.75} /></span>
        <div><h2 id="oyw-title">On your website</h2><p>{w(says)}</p></div>
      </div>
      {list}
    </section>
  );
}

export function OnYourWebsite({ page, onOpen }: { page: string; onOpen: (to: StudioLocation) => void }) {
  const links = shownOnWebsite(page).map(({ at, label }) => ({ label, to: { setting: at } }));
  return <WebsiteLinks name={page} links={links} onOpen={onOpen} says={links.length > 1 ? "Change how these look in the designer." : "Change how this looks in the designer."} />;
}
