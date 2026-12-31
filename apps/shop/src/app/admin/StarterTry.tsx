// A website from the list, working right where it is (Online store page design, approved 27 December 2026): press a card
// and it opens in its own place as the sample shop, to scroll, press and recolour; Compare puts two side by side. On a
// phone it opens over the page, so a swipe on the page always moves the page. Only what is open is a real shop
// (WebsiteFrame.tsx), on a computer and a phone side by side; the cards around it wake as they are reached (StarterLive.tsx). Which websites, their words and
// colours come from websiteChoice.ts; putting one in the draft is the caller's (`onUse`).
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Monitor, Smartphone, X } from "lucide-react";
import { libraryLook, type StarterChoice } from "./lookGallery";
import { ColourDots } from "./StarterCards";
import { goodFor, strengthsOf } from "./studio/starterStrengths";
import { STARTER_BLURB, starterTheme, thumbUrl } from "./websiteChoice";
import { WebsiteFrame, type PreviewDevice } from "./WebsiteFrame";
import "./starterTry.css";

const nameOf = (id: string): string => starterTheme(id, null)?.name ?? id;
/** The sample shop's own name, for the address bar. */
const shopOf = (id: string): string => (libraryLook(id) as any)?.content?.sampleBrand || nameOf(id);

/** What a website was left on, so it comes back the way it was: its page and its screen. */
export type LeftOn = { path?: string; device?: PreviewDevice };

const SLOW = 900, GIVE_UP = 25_000;

/** The working sample shop in its window. Its picture stays under it until the shop is drawn, and if it never is. */
export function StarterWindow({ id, style, left, device, screens = true, expand = true, contain, onWindow }: {
  id: string; style: string | null; left?: LeftOn; device?: PreviewDevice; screens?: boolean; expand?: boolean; contain?: boolean; onWindow?: (win: Window) => void;
}) {
  const [shop, setShop] = useState<any>(null);
  const [drawn, setDrawn] = useState(false);
  const [wait, setWait] = useState<"" | "slow" | "failed">("");
  const [attempt, setAttempt] = useState(0);
  const [own, setOwn] = useState<PreviewDevice>(() => left?.device ?? (window.innerWidth < 768 ? "phone" : "desktop"));
  const on = device ?? own;
  useEffect(() => {
    let here = true;
    // The sample shop's own code is large, so it comes with the first website opened.
    import("./WebsitePage").then((m) => { if (here) setShop(m.sampleShopState(id, style)); }).catch(() => { if (here) setWait("failed"); });
    return () => { here = false; };
  }, [id, style, attempt]);
  useEffect(() => {
    if (drawn) return undefined;
    const slow = setTimeout(() => setWait((w) => w || "slow"), SLOW), stop = setTimeout(() => setWait("failed"), GIVE_UP);
    return () => { clearTimeout(slow); clearTimeout(stop); };
  }, [drawn, attempt]);
  const again = () => { setWait(""); setShop(null); setAttempt((n) => n + 1); };
  return (
    <WebsiteFrame key={attempt} title={`${nameOf(id)} sample shop`} address={shopOf(id)} state={wait === "failed" ? null : shop} device={on}
      onDeviceChange={(next) => { setOwn(next); if (left) left.device = next; }} showDeviceSwitch={screens} allowExpand={expand} containScroll={contain}
      poster={thumbUrl(id, style, undefined, on === "phone" ? "phone" : "computer")} openAt={left?.path} onWalk={(path) => { if (left) left.path = path; }}
      onWindow={onWindow} onDrawn={() => { setDrawn(true); setWait(""); }} className="rp-try-window"
      overlay={wait && !drawn ? (
        <div className="rp-try-note" role={wait === "failed" ? "alert" : "status"}>
          {wait === "failed" ? <>
            <strong>{nameOf(id)} didn't open</strong>
            <span>This is its picture. Nothing in your shop changed.</span>
            <button type="button" className="rp-try-btn" onClick={again}>Try again</button>
          </> : <><strong>Opening {nameOf(id)}</strong><span>You can already see its home page.</span><i aria-hidden="true" /></>}
        </div>
      ) : undefined} />
  );
}

/** The same shop on a phone, beside the window. When it can't open it stays its picture: the window says what went wrong. */
function PhoneBeside({ id, style }: { id: string; style: string | null }) {
  const [shop, setShop] = useState<any>(null);
  useEffect(() => {
    let here = true;
    import("./WebsitePage").then((m) => { if (here) setShop(m.sampleShopState(id, style)); }).catch(() => {});
    return () => { here = false; };
  }, [id, style]);
  return <div className="rp-try-phone"><WebsiteFrame bare walks title={`${nameOf(id)} on a phone`} state={shop} device="phone" poster={thumbUrl(id, style, undefined, "phone")} /></div>;
}

type OneProps = {
  id: string;
  style: string | null;
  onStyle: (style: string) => void;
  choice?: StarterChoice;
  left?: LeftOn;
  busy?: boolean;
  onUse: () => void;
  onClose: () => void;
  /** Left out when there is no other website to go to or to compare with. */
  onStep?: (by: 1 | -1) => void;
  onCompare?: () => void;
};

const Walk = ({ onStep, children }: { onStep?: (by: 1 | -1) => void; children?: ReactNode }) => (
  <div className="rp-try-walk">
    {onStep && <>
      <button type="button" className="rp-try-icon" aria-label="Previous website" title="Previous website" onClick={() => onStep(-1)}><ChevronLeft size={20} aria-hidden /></button>
      <button type="button" className="rp-try-icon" aria-label="Next website" title="Next website" onClick={() => onStep(1)}><ChevronRight size={20} aria-hidden /></button>
    </>}
    {children}
  </div>
);
const Close = ({ onClose }: { onClose: () => void }) => <button type="button" className="rp-try-icon" aria-label="Close" title="Close" onClick={onClose}><X size={20} aria-hidden /></button>;
const Use = ({ busy, onUse, name }: { busy?: boolean; onUse: () => void; name?: string }) => (
  <button type="button" className="rp-try-btn rp-site-use" onClick={onUse} disabled={busy}>{busy ? "One moment…" : name ? `Use ${name}` : "Use this website"}</button>
);

/** Escape closes, and left and right walk through the websites. The larger preview and a list of colours keep their own keys. */
const keys = (onClose: () => void, onStep?: (by: 1 | -1) => void) => (e: KeyboardEvent<HTMLElement>) => {
  const from = e.target as HTMLElement;
  if (!e.currentTarget.contains(from)) return;
  if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
  if (!onStep || (e.key !== "ArrowLeft" && e.key !== "ArrowRight") || from.closest("select, input, [role=radiogroup]")) return;
  e.preventDefault();
  onStep(e.key === "ArrowLeft" ? -1 : 1);
};

/** One website open in the list. Escape puts it back to its picture. */
export function StarterTile({ id, style, onStyle, choice, left, busy, onUse, onClose, onStep, onCompare }: OneProps) {
  const name = nameOf(id);
  return (
    <li className="rp-try" data-starter-open={id} aria-label={`${name}, open`} onKeyDown={keys(onClose, onStep)}>
      <div className="rp-try-head">
        <div className="rp-try-name"><h3 tabIndex={-1}>{name}</h3><p>{goodFor(id)}</p></div>
        <ColourDots id={id} value={style} onPick={onStyle} choice={choice} name={name} />
        {onCompare && <button type="button" className="rp-try-btn" data-quiet="" onClick={onCompare}>Compare</button>}
        <Use busy={busy} onUse={onUse} />
        <Walk onStep={onStep}><Close onClose={onClose} /></Walk>
      </div>
      <div className="rp-try-view rp-try-both"><StarterWindow key={id} id={id} style={style} left={left} /><PhoneBeside key={`${id}-phone`} id={id} style={style} /></div>
      <div className="rp-try-foot">
        <p>{STARTER_BLURB[id]}</p>
        <ul>{strengthsOf(id).map((line) => <li key={line}>{line}</li>)}</ul>
      </div>
    </li>
  );
}

type PairProps = {
  ids: [string, string];
  /** Every website either side can be. */
  among: string[];
  onChange: (ids: [string, string]) => void;
  styleOf: (id: string) => string | null;
  onStyle: (id: string, style: string) => void;
  choice?: StarterChoice;
  busy?: string | null;
  onUse: (id: string) => void;
  onStop: () => void;
  /** On a phone one shows at a time, and a press flips to the other in the same spot. */
  flips?: boolean;
};

/** Two websites side by side. They scroll together, so openings sit beside openings. */
function Pair({ ids, among, onChange, styleOf, onStyle, choice, busy, onUse, onStop, flips }: PairProps) {
  const [device, setDevice] = useState<PreviewDevice>("phone");
  const [together, setTogether] = useState(true);
  const [shown, setShown] = useState(0);
  const wins = useRef<[Window | null, Window | null]>([null, null]);
  const lead = useRef<{ side: number | null; timer?: ReturnType<typeof setTimeout> }>({ side: null });
  const linked = useRef(together);
  linked.current = together;
  const at = (win: Window | null): number => { try { return win?.scrollY ?? 0; } catch { return 0; } };
  const move = (win: Window | null, y: number) => { try { win?.scrollTo(0, y); } catch { /* the frame is loading */ } };
  const follow = (side: number) => (win: Window) => {
    wins.current[side] = win;
    win.addEventListener("scroll", () => {
      if (!linked.current || lead.current.side === 1 - side) return;
      lead.current.side = side;
      clearTimeout(lead.current.timer);
      lead.current.timer = setTimeout(() => { lead.current.side = null; }, 140);
      move(wins.current[1 - side], at(win));
    }, { passive: true });
  };
  return <>
    <div className="rp-try-head" data-pair="">
      <div className="rp-try-name"><h3 tabIndex={-1}>Compare</h3></div>
      {!flips && <>
        <label className="rp-try-tick"><input type="checkbox" checked={together} onChange={(e) => setTogether(e.target.checked)} /> Scroll together</label>
        <div className="rp-try-seg" role="group" aria-label="Compare on">
          <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}><Smartphone size={16} aria-hidden /> Phone</button>
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Monitor size={16} aria-hidden /> Computer</button>
        </div>
      </>}
      <button type="button" className="rp-try-btn" data-quiet="" onClick={onStop}>Stop comparing</button>
    </div>
    {flips && (
      <div className="rp-try-seg" data-wide="" role="group" aria-label="Which website to look at">
        {ids.map((id, i) => <button key={i} type="button" aria-pressed={shown === i} onClick={() => { move(wins.current[i], at(wins.current[1 - i])); setShown(i); }}>{nameOf(id)}</button>)}
      </div>
    )}
    <div className="rp-try-pair" data-flips={flips || undefined}>
      {ids.map((id, i) => (
        <div key={i} className="rp-try-side" data-hidden={flips && shown !== i || undefined} inert={flips && shown !== i || undefined}>
          <div className="rp-try-side-top">
            <select className="rp-try-select" aria-label={i ? "Second website" : "First website"} value={id} onChange={(e) => { const next: [string, string] = [...ids]; next[i] = e.target.value; onChange(next); }}>
              {among.filter((x) => x !== ids[1 - i]).map((x) => <option key={x} value={x}>{nameOf(x)}</option>)}
            </select>
            <ColourDots id={id} value={styleOf(id)} onPick={(s) => onStyle(id, s)} choice={choice} name={nameOf(id)} />
          </div>
          <div className="rp-try-view"><StarterWindow key={id} id={id} style={styleOf(id)} device={flips ? "phone" : device} screens={false} expand={false} contain={flips} onWindow={follow(i)} /></div>
          <Use busy={busy === id} onUse={() => onUse(id)} name={nameOf(id)} />
        </div>
      ))}
    </div>
  </>;
}

/** Two websites compared in the list. */
export const StarterPairTile = ({ at, ...pair }: PairProps & { at: string }) => (
  <li className="rp-try" data-starter-open={at} aria-label="Compare two websites" onKeyDown={keys(pair.onStop)}><Pair {...pair} /></li>
);

/** Over the whole page on a phone: the browser keeps the focus in it, and Escape or Back closes it. */
export function TrySheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const [night] = useState(() => document.querySelector(".rp[data-rp-appearance]")?.getAttribute("data-rp-appearance") || "light");
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    if (typeof el.showModal === "function") { if (!el.open) el.showModal(); } else el.setAttribute("open", "");
    el.querySelector<HTMLElement>("h3")?.focus({ preventScroll: true });
    const onCancel = (e: Event) => { e.preventDefault(); close.current(); };
    el.addEventListener("cancel", onCancel);
    return () => el.removeEventListener("cancel", onCancel);
  }, []);
  return createPortal(<dialog ref={box} className="rp rp-try-sheet" data-rp-appearance={night} aria-label={label}>{children}</dialog>, document.body);
}

/** One website, or two to flip between, over the page on a phone. */
export function StarterSheet({ pair, ...one }: OneProps & { pair?: PairProps | null }) {
  const { id, style, onStyle, choice, left, busy, onUse, onClose, onStep, onCompare } = one;
  const name = nameOf(id);
  return (
    <TrySheet label={pair ? "Compare two websites" : name} onClose={pair ? pair.onStop : onClose}>
      {pair ? <Pair {...pair} flips /> : <>
        <div className="rp-try-head">
          <div className="rp-try-name"><h3 tabIndex={-1}>{name}</h3><p>{goodFor(id)}</p></div>
          <Walk onStep={onStep}><Close onClose={onClose} /></Walk>
        </div>
        <div className="rp-try-view"><StarterWindow key={id} id={id} style={style} left={left} expand={false} contain /></div>
        <div className="rp-try-dock">
          <ColourDots id={id} value={style} onPick={onStyle} choice={choice} name={name} />
          {onCompare && <button type="button" className="rp-try-btn" data-quiet="" onClick={onCompare}>Compare</button>}
          <Use busy={busy} onUse={onUse} />
        </div>
      </>}
    </TrySheet>
  );
}

/** The owner's own shop over the page on a phone. The browser's Back closes it too. */
export function ShopSheet({ title, state, address, onClose }: { title: string; state: any; address: string; onClose: () => void }) {
  const gone = useRef(onClose);
  gone.current = onClose;
  useEffect(() => {
    history.pushState({ ...history.state, looking: true }, "");
    const onPop = () => gone.current();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const close = () => { onClose(); if (history.state?.looking) history.back(); };
  return (
    <TrySheet label={title} onClose={close}>
      <div className="rp-try-head"><div className="rp-try-name"><h3 tabIndex={-1}>{title}</h3></div><Walk><Close onClose={close} /></Walk></div>
      <div className="rp-try-view"><WebsiteFrame title={title} state={state} address={address} allowExpand={false} containScroll className="rp-try-window" /></div>
    </TrySheet>
  );
}
