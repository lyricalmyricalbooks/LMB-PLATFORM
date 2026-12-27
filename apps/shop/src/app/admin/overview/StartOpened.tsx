import { useState } from "react";
import { ShopFront } from "./ShopFront";
import { useFocusOnce, useShareShop } from "./shareShop";
import "./startHome.css";

/** The shop just opened (27 December 2026): its door open, its link, and one small thing to do with it. */
export function StartOpened({ name, address, services, onHome }: { name: string; address: string; services: boolean; onHome: () => void }) {
  const heading = useFocusOnce();
  const share = useShareShop(address, name);
  const [phone] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 768px)").matches);
  return (
    <section className="rp-start-opened" aria-labelledby="start-opened">
      <div><ShopFront name={name} services={services} open wide={!phone} /></div>
      <div>
        <h1 id="start-opened" className="rp-setup-h1" tabIndex={-1} ref={heading}>{name || "Your shop"} is open</h1>
        <p>Send your link to one person first. It's the quickest way to know it all works.</p>
        {share.url && <div className="rp-start-link"><strong>{share.shown}</strong><button type="button" className="rp-setup-pill" data-big="" onClick={() => void share.copy()}>{share.said || "Copy link"}</button></div>}
        <span role="status" className="rp-sr-only">{share.said}</span>
        <p className="rp-start-links">
          {share.canShare && <button type="button" onClick={() => void share.share()}>Share it</button>}
          {share.url && <button type="button" disabled={share.busy} onClick={() => void share.poster()}>Print a poster</button>}
          {share.url && <a href={share.url} target="_blank" rel="noopener noreferrer">Visit your shop</a>}
          <button type="button" onClick={onHome}>Go to Home</button>
        </p>
      </div>
    </section>
  );
}
