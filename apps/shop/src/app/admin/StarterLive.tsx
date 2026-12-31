// prototype
import { useEffect, useRef, useState } from "react";
import { coloursOf, thumbUrl } from "./websiteChoice";
import { WebsiteFrame, type PreviewDevice } from "./WebsiteFrame";
import "./starterLive.css";

/** Shops that are awake, oldest first, and the ones waiting: one starts at a time, and only the last few stay. */
const MOST = 6;
type Turn = { wake: () => void; sleep: () => void };
const awake: Turn[] = [], waiting: Turn[] = [];
let starting: Turn | null = null;
const next = () => {
  if (starting || !waiting.length) return;
  const turn = waiting.shift()!;
  while (awake.length >= MOST) awake.shift()!.sleep();
  starting = turn; awake.push(turn); turn.wake();
  setTimeout(() => done(turn), 6000);
};
const done = (turn: Turn) => { if (starting === turn) { starting = null; next(); } };
const leave = (turn: Turn) => {
  for (const list of [awake, waiting]) { const i = list.indexOf(turn); if (i >= 0) list.splice(i, 1); }
  done(turn);
};

function LiveShop({ id, style, screen, onWindow }: { id: string; style: string | null; screen: PreviewDevice; onWindow: (w: Window | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [shop, setShop] = useState<any>(null);
  const turn = useRef<Turn>({ wake: () => setOn(true), sleep: () => { setOn(false); onWindow(null); } });
  useEffect(() => {
    const el = box.current, mine = turn.current;
    if (!el) return undefined;
    let t: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(t);
      if (e.isIntersecting) t = setTimeout(() => { if (!awake.includes(mine) && !waiting.includes(mine)) { waiting.push(mine); next(); } }, 250);
      else { const i = waiting.indexOf(mine); if (i >= 0) waiting.splice(i, 1); }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => { clearTimeout(t); io.disconnect(); leave(mine); };
  }, []);
  useEffect(() => {
    if (!on) return undefined;
    let here = true;
    import("./WebsitePage").then((m) => { if (here) setShop(m.sampleShopState(id, style)); });
    return () => { here = false; };
  }, [on, id, style]);
  const poster = thumbUrl(id, style, undefined, screen === "phone" ? "phone" : "computer");
  return (
    <div ref={box} className="rp-live-window" data-screen={screen} data-awake={on || undefined}>
      {on ? <WebsiteFrame bare title={`${id} ${screen}`} state={shop} device={screen} poster={poster} onWindow={onWindow} onDrawn={() => done(turn.current)} />
        : <img src={poster} alt="" loading="lazy" decoding="async" />}
    </div>
  );
}

/** One website on its own colour: the computer and the phone, both the working shop, scrolled together by the wheel. */
export function LiveStage({ id, style, name, onOpen }: { id: string; style: string | null; name: string; tries?: boolean; onOpen: () => void }) {
  const wins = useRef<{ desk: Window | null; phone: Window | null }>({ desk: null, phone: null });
  const hit = useRef<HTMLButtonElement>(null);
  const rested = useRef(false);
  const colour = coloursOf(id).find((c) => c.id === style)?.swatches;
  useEffect(() => {
    const el = hit.current;
    if (!el) return undefined;
    let t: ReturnType<typeof setTimeout>;
    const settle = () => { clearTimeout(t); t = setTimeout(() => { rested.current = true; }, 180); };
    const out = () => { clearTimeout(t); rested.current = false; };
    const room = (w: Window) => w.document.documentElement.scrollHeight - w.innerHeight;
    const onWheel = (e: WheelEvent) => {
      const { desk, phone } = wins.current;
      // Moving down the page past a card moves the page. Rest on a card and the wheel is the card's.
      if (!rested.current || !desk) { if (!desk) return; settle(); return; }
      const y = desk.scrollY, most = room(desk), to = Math.max(0, Math.min(most, y + e.deltaY * 1.6));
      if (to === y) return;
      e.preventDefault();
      desk.scrollTo({ top: to, behavior: "instant" });
      if (phone) phone.scrollTo({ top: (to / Math.max(1, most)) * room(phone), behavior: "instant" });
    };
    el.addEventListener("pointermove", settle); el.addEventListener("pointerleave", out);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { clearTimeout(t); el.removeEventListener("pointermove", settle); el.removeEventListener("pointerleave", out); el.removeEventListener("wheel", onWheel); };
  }, []);
  return (
    <div className="rp-live" style={colour ? { ["--tint" as any]: colour[2] ?? colour[1] } : undefined}>
      <LiveShop id={id} style={style} screen="desktop" onWindow={(w) => { wins.current.desk = w; }} />
      <LiveShop id={id} style={style} screen="phone" onWindow={(w) => { wins.current.phone = w; }} />
      <button ref={hit} type="button" className="rp-live-hit" onClick={onOpen} aria-label={`Open ${name}`} data-open-website={id}><span aria-hidden="true">Look around</span></button>
    </div>
  );
}
