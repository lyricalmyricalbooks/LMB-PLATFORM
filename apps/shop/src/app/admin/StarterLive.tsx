// A website in the list as a computer and a phone on the website's own colour, both the working sample shop (design
// "Live starter websites", approved 31 December 2026). A picture shows at once and stays under the shop; the shop wakes as
// its card is reached (liveQueue.ts). Rest the pointer on a card and the wheel moves the shop, both screens together;
// passing over it, or at its end, the wheel moves the page. A press is the caller's. Without a mouse the wheel has
// nothing to move, so a phone keeps the pictures and a press opens the shop over the page.
import { useCallback, useEffect, useRef, useState } from "react";
import { makeLiveQueue, NEED, type Need, type Turn } from "./liveQueue";
import { coloursOf, sampleShopUrl, thumbUrl } from "./websiteChoice";
import { WebsiteFrame, type PreviewDevice } from "./WebsiteFrame";
import "./starterLive.css";

const queue = makeLiveQueue();
/** How long a card is in view before it wakes, and how long the pointer rests before the wheel is the card's. */
const SEEN = 250, REST = 180;

const says = (q: string) => typeof window !== "undefined" && !!window.matchMedia?.(q).matches;
/** Shops run only where they can be scrolled (a mouse or a trackpad), and never when the owner asked to save data. */
export const canLive = () => typeof IntersectionObserver !== "undefined" && says("(hover: hover) and (pointer: fine)") && !(navigator as any).connection?.saveData;

type Screen = { win: Window | null };
const roomIn = (w: Window) => Math.max(0, w.document.documentElement.scrollHeight - w.innerHeight);

function LiveWindow({ id, style, name, screen, need, setup, onWindow, onDrawn }: {
  id: string; style: string | null; name: string; screen: PreviewDevice; need: Need; setup?: boolean; onWindow: (w: Window | null) => void; onDrawn: () => void;
}) {
  const [on, setOn] = useState(false);
  const [shop, setShop] = useState<any>(null);
  const [broken, setBroken] = useState("");
  const hears = useRef({ onWindow, onDrawn });
  hears.current = { onWindow, onDrawn };
  const turn = useRef<Turn>({ need: NEED.gone, wake: () => setOn(true), sleep: () => { setOn(false); setShop(null); hears.current.onWindow(null); } });
  useEffect(() => { queue.want(turn.current, need); }, [need]);
  useEffect(() => { const mine = turn.current; return () => queue.leave(mine); }, []);
  useEffect(() => {
    if (!on || setup) return undefined;
    let here = true;
    // The sample shop's own code is large, so it comes with the first card reached. If it doesn't, the picture stays.
    import("./WebsitePage").then((m) => { if (here) setShop(m.sampleShopState(id, style)); }).catch(() => queue.done(turn.current));
    return () => { here = false; };
  }, [on, setup, id, style]);
  const picture = thumbUrl(id, style, undefined, screen === "phone" ? "phone" : "computer");
  return (
    <div className="rp-live-window" data-screen={screen} data-awake={on || undefined}>
      {broken === picture ? screen === "desktop" && <span className="rp-site-missing">{name}</span>
        : <img src={picture} alt="" loading="lazy" decoding="async" onError={() => setBroken(picture)} />}
      {on && <WebsiteFrame bare title={`${name} sample shop${screen === "phone" ? " on a phone" : ""}`} state={shop} device={screen}
        src={setup ? sampleShopUrl(id, style, window.location.origin) : undefined}
        onWindow={onWindow} onDrawn={() => { queue.done(turn.current); hears.current.onDrawn(); }} />}
    </div>
  );
}

/** One website in the list. `setup`: there is no shop yet, so the windows show Colophon's own sample shop. */
export function LiveStage({ id, style, name, tries, setup, pick, onOpen }: {
  id: string; style: string | null; name: string; tries?: boolean; setup?: boolean; onOpen?: () => void;
  /** One of a set of choices (setup's Choose your website): a press picks it, and the caller's tile hears the press. */
  pick?: { on: boolean; disabled?: boolean };
}) {
  const box = useRef<HTMLDivElement>(null);
  const desk = useRef<Screen>({ win: null }), phone = useRef<Screen>({ win: null });
  /** How far down the shop is, 0 to 1, so a phone that wakes later, or a shop that slept, opens at the same place. */
  const down = useRef(0);
  const [seen, setSeen] = useState(false);
  const [pointed, setPointed] = useState(false);
  const [can] = useState(canLive);
  const colour = coloursOf(id).find((c) => c.id === style)?.swatches;

  const place = useCallback(() => {
    for (const { win } of [desk.current, phone.current]) {
      try { win?.scrollTo({ top: down.current * roomIn(win), behavior: "instant" }); } catch { /* the frame is loading */ }
    }
  }, []);
  // The sample shop's pictures come in after it is drawn and make it longer, so its place is found once more.
  const drawn = useCallback(() => { if (down.current) { place(); setTimeout(place, 600); } }, [place]);

  useEffect(() => {
    if (!can || !box.current) return undefined;
    let t: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(([e]) => { clearTimeout(t); if (e.isIntersecting) t = setTimeout(() => setSeen(true), SEEN); else setSeen(false); }, { threshold: 0.3 });
    io.observe(box.current);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [can]);

  useEffect(() => {
    const el = box.current;
    if (!can || !el) return undefined;
    const calm = says("(prefers-reduced-motion: reduce)");
    let t: ReturnType<typeof setTimeout>, rested = false, going = 0, to = 0;
    const settle = () => { clearTimeout(t); t = setTimeout(() => { rested = true; }, REST); };
    const over = () => { setPointed(true); if (!rested) settle(); };
    const out = () => { clearTimeout(t); rested = false; setPointed(false); };
    const step = () => {
      const left = to - down.current;
      down.current = calm || Math.abs(left) < 0.0005 ? to : down.current + left * 0.28;
      place();
      going = down.current === to ? 0 : requestAnimationFrame(step);
    };
    const onWheel = (e: WheelEvent) => {
      const { win } = desk.current;
      if (!win || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (!rested) { settle(); return; }
      let room = 0;
      try { room = roomIn(win); } catch { return; }
      if (!room) return;
      const by = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1);
      const from = going ? to : down.current;
      // The shop is drawn small, so a turn of the wheel goes further down it than it would down the page.
      const at = Math.min(1, Math.max(0, from + (by * 2.2) / room));
      if (at === from) { if (going) e.preventDefault(); return; }
      e.preventDefault();
      to = at;
      if (!going) going = requestAnimationFrame(step);
    };
    el.addEventListener("pointermove", over);
    el.addEventListener("pointerleave", out);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { clearTimeout(t); cancelAnimationFrame(going); el.removeEventListener("pointermove", over); el.removeEventListener("pointerleave", out); el.removeEventListener("wheel", onWheel); };
  }, [can, place]);

  const need = (own: Need): Need => (!can || !(seen || pointed) ? NEED.gone : pointed ? NEED.pointed : own);
  return (
    <div ref={box} className="rp-live" style={colour ? { ["--tint" as any]: colour[2] ?? colour[1] } : undefined}>
      <LiveWindow id={id} style={style} name={name} setup={setup} screen="desktop" need={need(NEED.computer)} onWindow={(w) => { desk.current.win = w; }} onDrawn={drawn} />
      <LiveWindow id={id} style={style} name={name} setup={setup} screen="phone" need={need(NEED.phone)} onWindow={(w) => { phone.current.win = w; }} onDrawn={drawn} />
      <button type="button" className="rp-live-hit" onClick={onOpen} onFocus={() => setPointed(true)} onBlur={() => setPointed(false)} data-open-website={id}
        {...(pick ? { role: "radio", "aria-checked": pick.on, disabled: pick.disabled, "aria-label": name } : { "aria-label": `${tries ? "Try" : "Open"} ${name}` })}>
        {!pick && <span aria-hidden="true">Look around</span>}
      </button>
    </div>
  );
}
