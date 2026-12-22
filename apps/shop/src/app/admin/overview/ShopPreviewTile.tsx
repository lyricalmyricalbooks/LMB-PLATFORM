import { useState } from "react";
import { StatusBadge } from "../riso/components";
import type { WelcomeDone } from "../firstWeek";
import { starterTheme, thumbUrl } from "../websiteChoice";
import "./home.css";

/**
 * The owner's own shop beside the setup guide until it opens (Home redesign, 22 December 2026): a picture of the website
 * they chose with their name on it, its address, and a way to look at it or change it. A design with no picture of its own
 * shows the shop's name.
 */
export function ShopPreviewTile({ name, address, look, onOpen }: {
  name: string;
  address: string;
  /** The website chosen in Get started (`firstWeek/start` › `welcome`). */
  look?: (WelcomeDone & { style?: string }) | null;
  onOpen?: (tab: string) => void;
}) {
  const [broken, setBroken] = useState(false);
  const known = !!look?.theme && !!starterTheme(look.theme, look.style ?? null);
  return (
    <section className="rp-home-card rp-home-shop" aria-labelledby="home-shop">
      <div className="rp-home-card-head">
        <h2 className="rp-home-h2" id="home-shop">Your shop</h2>
        <StatusBadge tone="neutral" glyph={false}>Private</StatusBadge>
      </div>
      <div className="rp-home-shop-shot" data-blank={!known || broken || undefined}>
        {known && !broken
          ? <img src={thumbUrl(look!.theme, look!.style ?? null)} alt="The website design you chose" decoding="async" onError={() => setBroken(true)} />
          : <span>{name || "Your shop"}</span>}
      </div>
      <span className="rp-home-line rp-home-muted rp-home-address">{address.replace(/^https?:\/\//, "")}</span>
      <div className="rp-home-chips">
        {address && <a className="rp-home-go" href={address} target="_blank" rel="noopener noreferrer">Preview</a>}
        {onOpen && <button type="button" className="rp-home-go" onClick={() => onOpen("designer")}>Change the look</button>}
      </div>
    </section>
  );
}
