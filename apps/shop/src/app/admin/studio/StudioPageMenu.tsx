// The menu a right click on the page opens, right at the pointer (24 December 2026). Short on purpose: what this spot can do
// first (its words, its photo, its look), then lists that open to the side (Add, Move, Copy), then Hide and Remove.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";

export type PageMenuItem = "line" | {
  label: string; icon?: ReactNode; /** One of a set: the one the part has now is ticked. */ on?: boolean; /** Drawn above its name, in a list shown as pictures. */ art?: ReactNode; /** The keyboard way, shown at the right. */ keys?: string; tone?: "danger"; disabled?: boolean;
} & ({ onPick: () => void; items?: undefined } | { items: PageMenuItem[]; /** The side list is pictures, so many to a row. */ across?: 2 | 4 | 5; onPick?: undefined });
type Row = Exclude<PageMenuItem, "line">;

/** Lines only ever stand between rows: none at the ends, never two together, and no list that would open empty. */
export function tidyMenu(items: (PageMenuItem | false | null | undefined)[]): PageMenuItem[] {
  const kept = items.filter((i): i is PageMenuItem => Boolean(i) && (i === "line" || !(i as Row).items || Boolean((i as Row).items!.length)));
  return kept.filter((item, i) => item !== "line" || (i > 0 && i < kept.length - 1 && kept[i - 1] !== "line" && kept.slice(i + 1).some(x => x !== "line")));
}

const EDGE = 8;
/** Beside the point it was opened from, moved only as far as it takes to stay on the screen. */
export function placeMenu(at: { x: number; y: number }, size: { width: number; height: number }, screen: { width: number; height: number }) {
  return {
    left: Math.max(EDGE, at.x + size.width + EDGE > screen.width ? at.x - size.width : at.x),
    top: Math.max(EDGE, Math.min(at.y, screen.height - size.height - EDGE)),
  };
}

/** A side list near the bottom of the screen moves up until all of it shows. */
const liftIntoView = (el: HTMLElement | null) => {
  if (!el || el.style.marginTop) return;
  const over = el.getBoundingClientRect().bottom + EDGE - window.innerHeight;
  if (over > 0) el.style.marginTop = `${-over}px`;
};

function MenuList({ items, label, onDone, onLeave, onSide, first, across }: {
  items: PageMenuItem[]; label: string; across?: number; onDone: () => void; onLeave: () => void; /** Lists open to the left when there is no room on the right. */ onSide?: "left" | "right"; first?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null), [side, setSide] = useState<"left" | "right">("right"), [byKey, setByKey] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const rows = () => Array.from(box.current?.querySelectorAll<HTMLElement>(":scope > .studio-page-menu-row > [role^=menuitem]:not(:disabled)") || []);
  useEffect(() => { if (first) box.current?.focus({ preventScroll: true }); else if (onSide) rows()[0]?.focus({ preventScroll: true }); }, [first, onSide]);
  const show = (name: string, el: HTMLElement, keyboard: boolean) => {
    clearTimeout(wait.current);
    setSide(el.getBoundingClientRect().right + 240 > window.innerWidth ? "left" : "right");
    setByKey(keyboard); setOpen(name);
  };
  return <div ref={box} role="menu" aria-label={label} tabIndex={-1} className="studio-page-menu-list" data-across={across} onKeyDown={e => {
    const all = rows(), at = all.indexOf(document.activeElement as HTMLElement), go = (i: number) => all[(i + all.length) % all.length]?.focus();
    const sub = items.find((i): i is Row => i !== "line" && Boolean(i.items) && i.label === all[at]?.dataset.name);
    if (e.key === "ArrowDown") go(at < 0 ? 0 : at + (across || 1)); else if (e.key === "ArrowUp") go(at < 0 ? all.length - 1 : at - (across || 1));
    else if (across && e.key === "ArrowRight") go(at + 1); else if (across && e.key === "ArrowLeft" && at % across) go(at - 1);
    else if (e.key === "Home") go(0); else if (e.key === "End") go(all.length - 1);
    else if (e.key === "ArrowRight" && sub) show(sub.label, all[at], true);
    else if (e.key === "ArrowLeft" && !first || e.key === "Escape" || e.key === "Tab") onLeave();
    else return;
    e.preventDefault(); e.stopPropagation();
  }}>
    {items.map((item, i) => item === "line" ? <div key={`line${i}`} role="separator" /> : <div key={item.label} className="studio-page-menu-row"
      onPointerEnter={e => { if (e.pointerType === "touch") return; const el = e.currentTarget; clearTimeout(wait.current); wait.current = setTimeout(() => item.items && !item.disabled ? show(item.label, el, false) : setOpen(null), 110); }}>
      <button type="button" role={item.on === undefined ? "menuitem" : "menuitemradio"} aria-checked={item.on} data-name={item.label} data-tone={item.tone} disabled={item.disabled} aria-haspopup={item.items ? "menu" : undefined} aria-expanded={item.items ? open === item.label : undefined}
        onClick={e => { if (item.items) show(item.label, e.currentTarget, e.detail === 0); else { onDone(); item.onPick(); } }}>
        {item.art ? <span className="studio-page-menu-art" aria-hidden="true">{item.art}</span> : <span className="studio-page-menu-icon" aria-hidden="true">{item.icon}</span>}<span>{item.label}</span>
        {item.on && !item.art && <Check size={16} aria-hidden="true" />}
        {item.keys && <kbd>{item.keys}</kbd>}{item.items && <ChevronRight size={16} aria-hidden="true" />}
      </button>
      {item.items && open === item.label && <div className="studio-page-menu-side" data-side={side} data-across={item.across} ref={liftIntoView}>
        <MenuList items={item.items} across={item.across} label={item.label} onDone={onDone} onSide={byKey ? side : undefined}
          onLeave={() => { setOpen(null); rows().find(r => r.dataset.name === item.label)?.focus(); }} />
      </div>}
    </div>)}
  </div>;
}

export function StudioPageMenu({ at, title, items, onClose, font }: { /** The website's heading font, so pictures of layouts read like the page. */ font?: string; at: { x: number; y: number }; title: string; items: PageMenuItem[]; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const box = menu.current?.getBoundingClientRect();
    if (box) setPlace(placeMenu(at, box, { width: window.innerWidth, height: window.innerHeight }));
  }, [at, items.length]);
  useEffect(() => {
    const close = () => onClose();
    window.addEventListener("resize", close); window.addEventListener("blur", close);
    return () => { window.removeEventListener("resize", close); window.removeEventListener("blur", close); };
  }, [onClose]);
  return <div className="studio-page-menu-back" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }} onContextMenu={e => { e.preventDefault(); if (e.target === e.currentTarget) onClose(); }}>
    <div ref={menu} className="studio-page-menu" data-studio-page-menu style={place || { left: at.x, top: at.y, visibility: "hidden" }}>
      {font && <link rel="stylesheet" href={font} />}
      <p className="studio-page-menu-title">{title}</p>
      <MenuList first key={place ? "on" : "off"} items={items} label={title} onDone={onClose} onLeave={onClose} />
    </div>
  </div>;
}
