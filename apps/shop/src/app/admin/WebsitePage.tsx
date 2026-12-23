// A website's own page (plan "Choose a website, the way a theme store does it", approved 23 December 2026): the working
// sample shop on top, which you walk around as a shopper would, with Computer / Phone and Use this website; its words and
// its colours below. It replaced the full-screen Preview, its page buttons and its menus. The sample shop is the one the
// card's picture is taken of (demoSnapshot, scripts/starter-thumbs.mjs), so picture, page and sample shop always agree.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Monitor, Smartphone } from "lucide-react";
import { demoChoice, demoDesign, demoSnapshot } from "../../demoShop/demoShop";
import { DEFAULT_SETTINGS } from "../features/site/constants";
import type { StarterChoice } from "./lookGallery";
import { DESK, PHONE, storefrontFrame, useFit } from "./ShopPicture";
import { WebsitePicture } from "./StarterCards";
import { goodFor, strengthsOf } from "./studio/starterStrengths";
import { buildPreviewState, deliverPreviewState } from "./studio/studioWorkflow";
import { coloursOf, sampleShopUrl, STARTER_BLURB, starterTheme } from "./websiteChoice";
import "./websites.css";

type Props = {
  id: string;
  style: string | null;
  onStyle?: (style: string) => void;
  choice?: StarterChoice;
  /** A website that isn't in the library (Mix your own): its name, and the owner's own shop in it. */
  mix?: { name: string; state: any };
  /** Setup runs on Colophon's own site, with no shop yet: the sample shop's own address goes in the frame. */
  setup?: boolean;
  /** A page over everything (setup, Mix your own); without it, it takes Online store's place. */
  overlay?: boolean;
  backLabel?: string;
  busy?: boolean;
  /** What to say when Use this website didn't work. */
  problem?: string;
  /** Left out when it is already the shop's website in these colours. */
  onUse?: () => void;
  onClose: () => void;
};

/** What the storefront is handed to be this starter's finished sample shop, exactly as /demo/ shows it. */
export function sampleShopState(id: string, style: string | null) {
  const choice = demoChoice({ starter: id, style });
  const { settings, books, pages, ...more } = demoSnapshot(choice, demoDesign(choice, import.meta.env.BASE_URL || "/"));
  const design = { ...settings.design, showUnderConstruction: false };
  // What a sample leaves out is said out loud, or the shop's own answer would stay in the frame.
  return { ...buildPreviewState({ ...DEFAULT_SETTINGS, bookingsLive: false, shopKind: null, shopLead: null, servicePages: [], ...settings }, design, pages, books), ...more };
}

/**
 * Keeps a walk around the sample shop inside the frame: every page keeps ?preview=true (or the shop would read its own
 * products again), and no page adds a step to the browser's Back button, so Back always leaves the website's page.
 */
export function keepWalkInFrame(win: any) {
  try {
    if (!win || win.__websitePageWalk) return;
    win.__websitePageWalk = true;
    const replace = win.history.replaceState.bind(win.history);
    const go = (data: any, unused: string, url?: string | URL | null) => {
      let next = url;
      if (url != null) {
        const to = new URL(String(url), win.location.href);
        if (to.origin === win.location.origin) { to.searchParams.set("preview", "true"); next = to.pathname + to.search + to.hash; }
      }
      return replace(data, unused, next);
    };
    win.history.pushState = go;
    win.history.replaceState = go;
  } catch { /* the frame moved on: the shop still works */ }
}

export function WebsitePage({ id, style, onStyle, choice, mix, setup, overlay, backLabel = "All websites", busy, problem, onUse, onClose }: Props) {
  const top = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const [ready, setReady] = useState(false);
  const size = useFit(view, phone ? PHONE : DESK);
  const name = mix?.name ?? starterTheme(id, null)?.name ?? "";
  const colours = mix ? [] : coloursOf(id, choice);
  const colour = colours.find((c) => c.id === style)?.name;
  const state = useMemo(() => (setup ? null : mix ? mix.state : sampleShopState(id, style)), [setup, mix, id, style]);

  useEffect(() => {
    top.current?.scrollIntoView?.({ block: "start" });
    back.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!overlay) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay, onClose]);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "PREVIEW_READY") return;
      keepWalkInFrame(frame.current?.contentWindow);
      // A page that loads afresh inside the frame asks again, so the sample shop is handed over again.
      if (state) deliverPreviewState(frame.current?.contentWindow, state, window.location.origin);
      setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [state]);
  useEffect(() => { if (ready && state) deliverPreviewState(frame.current?.contentWindow, state, window.location.origin); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const src = setup ? sampleShopUrl(id, style, window.location.origin) : storefrontFrame();
  return (
    <div ref={top} className={`rp-site-page${overlay ? " rp rp-site-over" : ""}`} data-testid="website-page" {...(overlay ? { role: "dialog", "aria-modal": true, "aria-label": name } : {})}>
      <div className="rp-site-show">
        <div className="rp-site-bar">
          <button ref={back} type="button" className="rp-site-back" onClick={onClose} aria-label={backLabel}><ArrowLeft size={18} aria-hidden /> <span>{backLabel}</span></button>
          <div className="rp-site-screens" role="group" aria-label="Screen size">
            <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}><Monitor size={17} aria-hidden /> Computer</button>
            <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}><Smartphone size={17} aria-hidden /> Phone</button>
          </div>
          {onUse ? <button type="button" className="rp-site-use" onClick={onUse} disabled={busy} aria-label={busy ? undefined : "Use this website"}>{busy ? "One moment…" : <span>Use this<b> website</b></span>}</button>
            : <span className="rp-site-yours">Your website</span>}
        </div>
        {problem && <p className="rp-site-problem" role="alert">{problem}</p>}
        <div ref={view} className="rp-site-view" data-screen={phone ? "phone" : "computer"}>
          {!ready && <p role="status">Opening {name}…</p>}
          {size.scale > 0 && <iframe key={setup ? src : "shop"} ref={frame} src={src} title={mix ? `Your shop in ${name}` : `${name} sample shop`} onLoad={() => { if (setup) { keepWalkInFrame(frame.current?.contentWindow); setReady(true); } }}
            style={{ width: size.width, height: size.height, transform: `scale(${size.scale})`, opacity: ready ? 1 : 0 }} />}
        </div>
      </div>
      {!mix && (
        <div className="rp-site-about">
          <div>
            <h2>{name}</h2>
            <p>{STARTER_BLURB[id]}</p>
            <a className="rp-btn rp-btn-primary" href={sampleShopUrl(id, style, setup ? window.location.origin : undefined)} target="_blank" rel="noopener">Open the sample shop <ArrowUpRight size={16} aria-hidden /></a>
            <ul aria-label={`What ${name} does well`}>
              {goodFor(id) && <li>{goodFor(id)}</li>}
              {strengthsOf(id).map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
          {colours.length > 1 && (
            <div>
              <h3>Colours</h3>
              <div className="rp-site-colours" role="radiogroup" aria-label={`Colours of ${name}`}>
                {colours.map((c) => (
                  <button key={c.id} type="button" role="radio" aria-checked={c.id === style} onClick={() => onStyle?.(c.id)}>
                    <span className="rp-site-pic"><WebsitePicture id={id} style={c.id} name={c.name} phone={false} /></span>{c.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <span className="rp-sr-only" role="status">{colour ? `Shown in ${colour}` : ""}</span>
    </div>
  );
}
