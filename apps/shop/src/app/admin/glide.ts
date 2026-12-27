// Cards that move aside instead of jumping when one opens in a list (Online store's websites, StarterTry.tsx). `snap()`
// before the change remembers where each marked card is; the next draw slides them from there. `hold` keeps the open one
// where it was on the screen, so going from one website to the next never moves the page. Nothing moves when the owner's
// computer asks for less motion.
import { useLayoutEffect, useRef, type RefObject } from "react";

const calm = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The box that scrolls `el`: the admin's page, or the window. */
export function scrollerOf(el: Element): Element {
  for (let at = el.parentElement; at; at = at.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight) return at;
  }
  return document.scrollingElement || document.documentElement;
}

export function useGlide(list: RefObject<HTMLElement | null>, mark: (el: HTMLElement) => string | undefined, open: string) {
  const was = useRef<{ boxes: Map<string, DOMRect>; hold: number | null } | null>(null);
  const items = () => [...(list.current?.children ?? [])] as HTMLElement[];
  const opened = () => list.current?.querySelector<HTMLElement>(open) ?? null;
  const snap = (hold = false) => {
    was.current = { boxes: new Map(items().map((el) => [mark(el) ?? "", el.getBoundingClientRect()])), hold: hold ? opened()?.getBoundingClientRect().top ?? null : null };
  };
  useLayoutEffect(() => {
    const before = was.current;
    if (!before) return;
    was.current = null;
    const now = opened();
    if (before.hold !== null && now) { scrollerOf(now).scrollTop += now.getBoundingClientRect().top - before.hold; return; }
    if (calm()) return;
    for (const el of items()) {
      const from = before.boxes.get(mark(el) ?? "");
      const to = el.getBoundingClientRect();
      if (!from || !to.width || typeof el.animate !== "function") continue;
      const x = from.left - to.left, y = from.top - to.top;
      const timing = { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" };
      if (el === now) el.animate([{ transformOrigin: "0 0", transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`, opacity: 0.3 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }], timing);
      else if (Math.abs(x) + Math.abs(y) > 1 && Math.abs(y) < 1600) el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], timing);
    }
  });
  return snap;
}
