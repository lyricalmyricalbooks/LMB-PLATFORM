// The new lists, calendars and top menus (the control room's `newmenus`, off until it says so; plan and picture:
// https://claude.ai/artifact/66hcVuYiKjSkPJdFCTfNdE). Every menu has it: the shared one (riso/components.tsx
// ActionMenu: More, Filter, the three dots) draws MenuRows.tsx while it is on (Julian: "change them all", 27 December 2026).
//
// Lists, dates, times, suggestions and colour boxes need nothing on their pages: pickers.js opens its panel in place of the
// browser's, wherever one is pressed. A list can say more about an option with `data-hint` on it.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { alsoCalled } from "./alsoCalled";
import "./newMenus.css";

/** Whether menus wear their new look. */
export const NewMenus = createContext(false);
export const useNewMenus = () => useContext(NewMenus);

/** Opens the new panels for every list, date, time and colour box while `on`. */
export function useNewPickers(on: boolean, settings?: any) {
  const latest = useRef(settings);
  latest.current = settings;
  useEffect(() => {
    if (!on) return;
    let stop = () => {}, over = false;
    document.documentElement.dataset.newMenus = "";
    void Promise.all([import("./pickers"), import("../studio/colourMath")]).then(([{ startPickers }, colours]) => {
      if (over) return;
      const site = () => { try { return colours.websiteColours(latest.current?.design); } catch { return []; } };
      stop = startPickers({
        also: alsoCalled, used: colours.rememberColour,
        colours: () => { const own = site(); return { site: own, last: colours.lastColours().filter((c) => !own.includes(c)) }; },
      });
    }, () => { /* without it the browser's own lists open, as before */ });
    return () => { over = true; stop(); delete document.documentElement.dataset.newMenus; };
  }, [on]);
}

/** Who or what a menu is about, above its choices: the account, or whether the shop is open. */
export function MenuFace({ name, note, tone }: { name: ReactNode; note?: ReactNode; tone?: "mint" | "apricot" }) {
  return <div className="rp-menu-face" data-tone={tone}><strong>{name}</strong>{note && <span>{note}</span>}</div>;
}

/** Around an open menu. On a phone it lifts the menu into a sheet from the bottom, over the page. */
export function MenuSheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const on = useNewMenus();
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!on || !el || !window.matchMedia?.("(max-width: 767px)").matches || !el.showPopover) return;
    // Lifting it moves nothing in the page, so a press inside it is still a press inside its menu.
    const held = document.activeElement as HTMLElement | null;
    el.popover = "manual";
    el.showPopover();
    if (held && el.contains(held)) held.focus({ preventScroll: true });
  }, [on]);
  if (!on) return <>{children}</>;
  return <div ref={box} className="rp-menu-new" onClick={(e) => { if (e.target === e.currentTarget) { e.stopPropagation(); onClose(); } }}>{children}</div>;
}

/** The account menu in the new order: where to go, then help and the look, then Log out by itself. */
const ORDER = ["stores", "site", "logs", "tour", "help", "theme", "logout"];
export const inNewOrder = <T extends { key: string }>(actions: T[]): T[] =>
  [...actions].sort((a, b) => (ORDER.indexOf(a.key) + 1 || 6.5) - (ORDER.indexOf(b.key) + 1 || 6.5));
