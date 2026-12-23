// On a product's page: "Part of “Any three for $60” · Pick your set", while the offer is on (item 41).
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { loadAutomaticOffers } from "./automaticOffersLoad";
import { setFor } from "./pickSets";
import { getCopy } from "./storeCopy";

export function PickSetLine({ book, design }: { book: any; design: any }) {
  const [offers, setOffers] = useState<any[] | null>(null);
  useEffect(() => {
    let live = true;
    loadAutomaticOffers().then((all) => { if (live) setOffers(all); });
    return () => { live = false; };
  }, []);
  const offer = setFor(offers, book);
  if (!offer) return null;
  return (
    <p data-studio-target="copy:Pick a set page" data-studio-label="Pick a set line" className="w-full flex flex-wrap items-center gap-x-4 gap-y-1"
      style={{ margin: 0, padding: "12px 14px", fontSize: 15, lineHeight: 1.45, border: "1px solid color-mix(in srgb, currentColor 18%, transparent)", borderRadius: "var(--radius, 8px)" }}>
      <span style={{ flex: "1 1 auto" }}>{getCopy(design, "setsProductLine", { title: offer.title })}</span>
      <Link to={`/sets?set=${encodeURIComponent(offer.id)}`} className="underline underline-offset-4 font-semibold">{getCopy(design, "setsProductLink")}</Link>
    </p>
  );
}
