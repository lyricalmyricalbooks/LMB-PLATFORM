import { useEffect, useState } from "react";

/**
 * Every page needs one main heading for search engines and screen readers. A home or product list designed without one
 * (its first section is a photo, or the shop's heading is left empty) gets the page's name here, unseen on the page.
 */
export function PageHeadingFallback({ text, watch }: { text: string; watch: string }) {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const look = () => setMissing(!document.querySelector("[data-fm-store] h1:not([data-heading-fallback])"));
    look();
    // Sections load in pieces: a heading that arrives later takes over.
    const store = document.querySelector("[data-fm-store]");
    if (!store || typeof MutationObserver === "undefined") return;
    const seen = new MutationObserver(look);
    seen.observe(store, { childList: true, subtree: true });
    return () => seen.disconnect();
  }, [watch]);
  return missing && text ? <h1 data-heading-fallback className="sr-only">{text}</h1> : null;
}
