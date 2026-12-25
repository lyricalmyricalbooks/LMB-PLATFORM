// The owner's link page in a phone, as they build it: the real storefront, handed the page before it is saved. It scrolls,
// and nothing in it leads anywhere (features/site/LinkPage.tsx stops the taps in a preview).
import { useEffect, useRef, useState } from "react";
import { storefrontFrame } from "./ShopPicture";
import { deliverPreviewState } from "./studio/studioWorkflow";

const WIDE = 390;

export function LinkPhone({ state, name, look }: { state: any; name: string; /** The card being changed: the picture scrolls to it. */ look?: string | null }) {
  const box = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [fit, setFit] = useState({ scale: 0, height: 0 });
  const again = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => { const scale = el.clientWidth / WIDE; if (scale > 0) setFit({ scale, height: Math.ceil(el.clientHeight / scale) }); };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && e.data?.type === "PREVIEW_READY") setReady(true); };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!ready || !win || !state) return;
    // Typing settles first, so the page isn't redrawn on every letter.
    const t = setTimeout(() => {
      deliverPreviewState(win, state, window.location.origin);
      // The shop opens on its front page; the link page follows once it knows there is one.
      const arrive = (tries: number) => {
        try {
          win.document.documentElement.style.scrollbarWidth = "none";
          const want = `${(import.meta.env.BASE_URL || "/").replace(/\/$/, "")}/links?preview=true`;
          if (win.location.pathname + win.location.search !== want) {
            win.history.replaceState(null, "", want);
            win.dispatchEvent(new PopStateEvent("popstate"));
            win.scrollTo(0, 0);
          }
          // On a slow computer the shop can still be starting, and its own first page wins: ask again until the link page is there.
          if (!win.document.querySelector(".fm-lp main") && tries < 12) { again.current = setTimeout(() => arrive(tries + 1), 250); return; }
        } catch { /* the frame is being replaced */ }
        setDrawn(true);
      };
      again.current = setTimeout(() => arrive(0), drawn ? 0 : 300);
    }, drawn ? 200 : 0);
    return () => { clearTimeout(t); clearTimeout(again.current); };
  }, [ready, state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!drawn || !look) return;
    const t = setTimeout(() => {
      const win = frame.current?.contentWindow, group = win?.document.querySelector(`[data-cards~="${look}"]`), card = group?.classList.length ? group : group?.firstElementChild;
      if (win && card) win.scrollTo({ top: card.getBoundingClientRect().top + win.scrollY - 24, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 350);
    return () => clearTimeout(t);
  }, [look, drawn]);
  return (
    <div className="lp-phone" data-ready={drawn || undefined}>
      <div ref={box} className="lp-screen">
        {fit.scale > 0 && <iframe ref={frame} src={storefrontFrame()} title={`${name}, your link page`} tabIndex={-1} style={{ width: WIDE, height: fit.height, transform: `scale(${fit.scale})` }} />}
      </div>
    </div>
  );
}
