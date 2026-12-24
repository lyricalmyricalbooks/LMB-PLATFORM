import { sellerPlace } from "../../features/site/sellerLine";
import { useEffect, useMemo, useRef, useState } from "react";
import { sampleShopBooks } from "../../../designFirst/beforeShop";
import { shopNameFromSettings } from "../../../shared/shopIdentity";
import { wordsFor } from "../../../shared/shopSells";
import { withOwnBanner, withStarterWords } from "../sells";
import { menuFromShop } from "../studio/shopMenu";
import { starterSampleBooks, starterSampleCollections } from "../studio/presetContent";
import { applyStarter, starterForShop, type LeadSide, type StarterKind } from "../studio/starterDesign";
import { starterPhotos } from "../studio/starterPhotos";
import { sampleShipping, starterBookingSamples, starterSamplePages, starterShelves } from "../studio/starterWalkthrough";
import { buildPreviewState, deliverPreviewState } from "../studio/studioWorkflow";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { starterTheme, thumbUrl } from "../websiteChoice";
import type { OpenerShop } from "./openerShop";

export type LiveShopView = {
  shop: OpenerShop;
  starter: string | null;
  style: string | null;
  path: string;
  /** What the shop is shown as; its own kind when left out. */
  kind?: StarterKind;
  lead?: LeadSide;
  sells?: string | null;
  /** The owner's products to show; the starter's samples when left out. */
  books?: any[];
  /** The owner's services to show; the starter's samples when left out. */
  services?: any[];
  /** The design to draw as it is (Make it yours), with the starter's samples standing in for products. */
  design?: any;
  /** Draws the phone's or the computer's layout whatever the room; the room decides when left out. */
  device?: "phone" | "desktop";
  /** Something on the page to open the picture at, such as its first product; its top when left out. */
  lookAt?: string;
};

/**
 * What the shop's own pages are handed to draw this design with the owner's name (pure). With no products of the owner's
 * it is the starter's finished sample shop; with them it is what Use this would make.
 */
export function liveShopState({ shop, starter, style, kind = shop.kind, lead = shop.lead, sells = shop.sells, books, services, design: asIs }: Omit<LiveShopView, "path" | "device">) {
  const theme = starter ? starterTheme(starter, style) : null;
  const settings = shop.settings || {};
  const name = shop.name || shopNameFromSettings(settings);
  const info = { ...(settings.info || {}), name };
  const sellsProducts = kind !== "services", bookingsLive = kind !== "products";
  const w = wordsFor(sells);
  const shaped = theme ? starterForShop(theme, kind, lead) : null;
  const own = !!books;
  const samples = theme && sellsProducts ? starterSampleBooks(theme) : [];
  const shown = !sellsProducts ? [] : books ?? (samples.length ? samples : sampleShopBooks("other"));
  let design: any = asIs ? asIs : shaped ? applyStarter(settings.design || {}, shaped, getSectionMeta, w, starterPhotos(sells), own ? { place: sellerPlace(settings) } : { sample: true }) : settings.design || {};
  if (shaped && !asIs) design = withStarterWords(design, sells);
  if (shaped && own && !asIs) design = menuFromShop(withOwnBanner(design, shaped, sells), shown);
  design = { ...design, copy: { ...(design.copy || {}), siteName: name }, showUnderConstruction: false, ...(own ? {} : { categories: starterShelves(shown) }) };
  const bookings = !bookingsLive ? { starterServices: [], starterTeam: [] } : theme ? starterBookingSamples(theme) : {};
  return {
    ...buildPreviewState({ ...settings, info, sellsProducts, bookingsLive, ...(own ? {} : { collections: starterSampleCollections(shown) }) }, design, shaped ? starterSamplePages(shaped) : [], shown),
    ...bookings,
    ...(services ? { starterServices: services, starterTeam: [] } : {}),
    shippingProfiles: own ? [] : sampleShipping(shown),
  };
}

const DESK = 1280, PHONE = 390;

/** The shop itself, in a frame scaled to fit. A picture only: nothing in it can be pressed, saved or published. */
export function LiveShop({ path, device, lookAt, ...view }: LiveShopView) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const key = JSON.stringify([view.starter, view.style, view.kind, view.lead, view.sells, view.books, view.services, view.design, view.shop.name]);
  const [settled, setSettled] = useState(key);
  // Typing settles first, so the shop isn't redrawn on every letter.
  useEffect(() => { const t = setTimeout(() => setSettled(key), 250); return () => clearTimeout(t); }, [key]);
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const state = useMemo(() => liveShopState(view), [settled, view.shop.settings]);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && e.data?.type === "PREVIEW_READY") setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!ready || !win) return;
    deliverPreviewState(win, state, window.location.origin);
    const t = setTimeout(() => {
      try {
        // A picture of the shop has no scrollbar.
        win.document.documentElement.style.scrollbarWidth = "none";
        const want = `${path}?preview=true`;
        if (win.location.pathname + win.location.search !== want) {
          win.history.replaceState(null, "", want);
          win.dispatchEvent(new PopStateEvent("popstate"));
          win.scrollTo(0, 0);
        }
      } catch { /* the frame is being replaced */ }
      setDrawn(true);
    }, drawn ? 0 : 350);
    return () => clearTimeout(t);
  }, [ready, state, path]);

  useEffect(() => {
    if (!drawn || !lookAt) return;
    let tries = 0;
    // The page's own code can arrive after it is asked for.
    const t = setInterval(() => {
      try {
        const win = frame.current?.contentWindow;
        const at = win?.document.querySelector("main")?.querySelector(lookAt) ?? win?.document.querySelector(lookAt);
        if (win && at) { win.scrollTo(0, Math.max(0, win.scrollY + at.getBoundingClientRect().top - 150)); tries += 5; }
      } catch { /* the frame is being replaced */ }
      if (++tries > 20) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [drawn, lookAt, state, path]);

  const width = device ? (device === "phone" ? PHONE : DESK) : size.w && size.w < 500 ? PHONE : DESK;
  const scale = size.w ? size.w / width : 0;
  const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return (
    <div ref={box} className="rp-live-shop" data-drawn={drawn || undefined}>
      {view.starter && path === "/" && device !== "phone" && <img src={thumbUrl(view.starter, view.style)} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
      {scale > 0 && (
        <iframe ref={frame} src={`${window.location.origin}${base}/?preview=true`} title={`${view.shop.name}, as shoppers will see it`} tabIndex={-1} inert
          style={{ width, height: Math.ceil(size.h / scale), transform: `scale(${scale})` }} />
      )}
    </div>
  );
}
