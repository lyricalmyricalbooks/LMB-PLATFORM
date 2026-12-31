// A guide on screen (guides.ts): the page stays usable, one thing is ringed, and a small card beside it says what to do.
// The owner presses the real button and the guide follows. It never presses, types or saves anything itself.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { GhostButton, PrimaryButton } from "../riso/components";
import { useShopWords } from "../shopWords";
import type { Guide, GuideStop } from "./guides";
import "./guides.css";

type Rect = { left: number; top: number; right: number; bottom: number };
const PAD = 6;
const GAP = 18;

function visible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && !el.closest("[hidden], [inert], .gd-root");
}
/** The thing a stop points at, or null when it isn't on screen. */
export function findStop(stop: GuideStop): HTMLElement | null {
  if (stop.find) return stop.find();
  for (const at of stop.at ?? []) {
    if (at.startsWith("~")) {
      const head = [...document.querySelectorAll<HTMLElement>(":is(main, [role=dialog]) :is(h2, h3)")].find((h) => (h.textContent || "").trim().startsWith(at.slice(1)) && visible(h));
      if (head) return head.closest<HTMLElement>(".rp-btile, fieldset") || head.parentElement;
      continue;
    }
    if (at.startsWith("@")) {
      const name = [...document.querySelectorAll<HTMLLabelElement>("main label")].find((l) => (l.textContent || "").trim().startsWith(at.slice(1)) && visible(l)), control = name?.control;
      // The box with its name over it: the first thing that holds both, unless that is most of the page.
      let both: HTMLElement | null = name || null;
      while (both && control && !both.contains(control)) both = both.parentElement;
      if (name) return both && both.offsetHeight < 260 ? both : (control as HTMLElement | null) || name;
      continue;
    }
    const all = at.startsWith("=")
      ? [...document.querySelectorAll<HTMLElement>("main button, main a, [role=dialog] button, .rp-page button")].filter((b) => (b.textContent || "").trim().startsWith(at.slice(1)))
      : [...document.querySelectorAll<HTMLElement>(at)];
    const el = all.find(visible);
    if (el) return (stop.around && el.parentElement?.closest<HTMLElement>(stop.around)) || el;
  }
  return null;
}

/** Beside the thing: right, left, below or above, whichever has room, and never over it. */
export function placeBeside(spot: Rect | null, card: { width: number; height: number }, view: { width: number; height: number }): { left: number; top: number; side: "left" | "right" | "top" | "bottom" | null } {
  const m = 12;
  const x = (v: number) => Math.max(m, Math.min(v, view.width - card.width - m));
  const y = (v: number) => Math.max(m, Math.min(v, view.height - card.height - m));
  if (!spot) return { left: x((view.width - card.width) / 2), top: y(view.height - card.height - 32), side: null };
  const mid = (spot.left + spot.right) / 2;
  // Something tall is something to fill in: the card goes beside it, so it never covers the rest of it.
  const tall = spot.bottom - spot.top > view.height * 0.35;
  const cy = y((spot.top + spot.bottom) / 2 - card.height / 2);
  if (tall && spot.right + GAP + card.width + m <= view.width) return { left: spot.right + GAP, top: cy, side: "left" };
  if (spot.bottom + GAP + card.height + m <= view.height) return { left: x(mid - card.width / 2), top: spot.bottom + GAP, side: "top" };
  if (spot.top - GAP - card.height >= m) return { left: x(mid - card.width / 2), top: spot.top - GAP - card.height, side: "bottom" };
  if (spot.right + GAP + card.width + m <= view.width) return { left: spot.right + GAP, top: cy, side: "left" };
  if (spot.left - GAP - card.width >= m) return { left: spot.left - GAP - card.width, top: cy, side: "right" };
  return { left: x(view.width), top: y(view.height), side: null };
}

export function GuideRunner({ guide, appearance, onGo, onDone, onClose }: {
  guide: Guide; appearance?: "light" | "dark"; onGo: (page: string) => void; onDone: () => void; onClose: () => void;
}) {
  const w = useShopWords();
  const [at, setAt] = useState(0);
  const [spot, setSpot] = useState<Rect | null>(null);
  // A website open over the page on a phone (StarterTry.tsx) is above everything and takes every press: the card goes in it.
  const [over, setOver] = useState<Element | null>(null);
  const [place, setPlace] = useState<ReturnType<typeof placeBeside> | null>(null);
  // Pages load after they open, so a stop waits a moment for its button before it says it can't see it.
  const [lost, setLost] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const stop = guide.stops[at];
  const last = at === guide.stops.length - 1;
  const next = () => { if (last) onDone(); else setAt(at + 1); };

  useEffect(() => { if (guide.page) onGo(guide.page); }, [guide.id]);
  useEffect(() => {
    setLost(false); const wait = setTimeout(() => setLost(true), 6000);
    let frame = 0; let el: HTMLElement | null = null; let was = ""; let seen = false;
    // Pictures and lists that load late push the page around: for a few seconds the best match is looked for again and
    // kept in view, until the owner scrolls for themselves.
    let hold = true; const letGo = () => { hold = false; }; let found = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      const settling = hold && (!found || performance.now() - found < 5000);
      const best = settling || !el?.isConnected || !visible(el) ? findStop(stop) : el;
      if (best !== el) {
        el = best;
        // Something taller than half the screen shows its top, below the top bar; the rest goes in the middle.
        const tall = !!el && el.offsetHeight > innerHeight / 2;
        if (el && tall) el.style.scrollMarginTop = "96px";
        el?.scrollIntoView({ block: tall ? "start" : "center", behavior: calm ? "auto" : "smooth" });
      }
      // The owner got there another way (picked a type and the window closed): follow them.
      if (!el && seen && !last && findStop(guide.stops[at + 1])) { setAt(at + 1); return; }
      if (el) { seen = true; found ||= performance.now(); }
      const r = el?.getBoundingClientRect();
      setOver(el?.closest("dialog[open]") ?? null);
      if (el && r && settling && performance.now() - found > 700) {
        const foot = innerWidth < 760 ? 80 : 0;
        if (r.top < 60 && r.height < innerHeight / 2 || r.top > innerHeight - foot - Math.min(r.height, innerHeight * 0.45)) el.scrollIntoView({ block: el.offsetHeight > innerHeight / 2 ? "start" : "center" });
      }
      const rect = r ? { left: r.left - PAD, top: r.top - PAD, right: r.right + PAD, bottom: Math.min(r.bottom, r.top + Math.max(120, innerHeight * (innerWidth < 760 ? 0.42 : 0.86))) + PAD } : null;
      const key = JSON.stringify(rect);
      if (key !== was) { was = key; setSpot(rect); }
      frame = requestAnimationFrame(tick);
    };
    tick();
    // A ring around several choices moves on only when one of them is pressed, not the gap between them.
    const pressed = (e: Event) => {
      if (!stop.press || !el || !(e.target instanceof Element) || !el.contains(e.target)) return;
      if (el.matches("button, a, tr") || el.contains(e.target.closest("button, a"))) setTimeout(next, 0);
    };
    const keys = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog]")) onClose(); };
    document.addEventListener("click", pressed, true); document.addEventListener("keydown", keys);
    addEventListener("wheel", letGo, { passive: true }); addEventListener("touchmove", letGo, { passive: true });
    return () => { removeEventListener("wheel", letGo); removeEventListener("touchmove", letGo); clearTimeout(wait); cancelAnimationFrame(frame); document.removeEventListener("click", pressed, true); document.removeEventListener("keydown", keys); };
  }, [at, guide.id]);
  useLayoutEffect(() => {
    if (card.current) setPlace(placeBeside(spot, { width: card.current.offsetWidth, height: card.current.offsetHeight }, { width: innerWidth, height: innerHeight }));
  }, [spot, at, lost]);

  const point = place?.side && spot && card.current
    ? place.side === "top" || place.side === "bottom"
      ? { left: Math.max(24, Math.min((spot.left + spot.right) / 2 - place.left, card.current.offsetWidth - 24)) }
      : { top: Math.max(24, Math.min((spot.top + spot.bottom) / 2 - place.top, card.current.offsetHeight - 24)) }
    : undefined;
  const body = (
    <div className="rp gd-root" data-rp-appearance={appearance}>
      {spot && <div className="gd-ring" aria-hidden="true" style={{ left: spot.left, top: spot.top, width: spot.right - spot.left, height: spot.bottom - spot.top }} />}
      <div ref={card} className="gd-card" data-tone={guide.tone} role="region" aria-label={w(guide.name)} style={place && (spot || lost) ? { left: place.left, top: place.top } : { visibility: "hidden" }}>
        {place?.side && <i className="gd-point" data-side={place.side} style={point} aria-hidden="true" />}
        <div className="gd-top" data-one={guide.stops.length === 1 || undefined}>
          {guide.stops.length > 1 && <span className="gd-dots" role="img" aria-label={`Step ${at + 1} of ${guide.stops.length}`}>{guide.stops.map((s, i) => <i key={s.title} data-on={i <= at || undefined} />)}</span>}
          <button type="button" className="gd-x" aria-label="Stop the guide" onClick={onClose}><X size={18} aria-hidden /></button>
        </div>
        <div aria-live="polite">
          <h2>{w(stop.title)}</h2>
          <p>{!spot && lost ? stop.none ? w(stop.none) : "This isn't on the page you're on. Start again and we'll take you there." : w(stop.text)}</p>
        </div>
        <div className="gd-foot">
          {at > 0 && !guide.stops[at - 1].press && <GhostButton onClick={() => setAt(at - 1)}>Back</GhostButton>}
          {!spot && lost && !stop.none && <PrimaryButton onClick={() => { setAt(0); setLost(false); if (guide.page) onGo(guide.page); }}>Start again</PrimaryButton>}
          {spot && !stop.press && !stop.until && <PrimaryButton onClick={next}>{last ? "Done" : "Next"}</PrimaryButton>}
          {stop.press && spot && last && <PrimaryButton onClick={onDone}>Done</PrimaryButton>}
        </div>
      </div>
    </div>
  );
  return over ? createPortal(body, over) : body;
}
