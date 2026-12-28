// The new look of the shared menu (riso/components.tsx ActionMenu), while the control room's `newmenus` is on. A menu that
// opens from a named button gets tall rows: a coloured picture, the name and what it does. Three dots and long lists of
// filters keep short rows. What deletes is red, last and set apart. Pictures and lines come from menuLook.tsx.
import { Fragment, useLayoutEffect, useRef } from "react";
import { Check } from "lucide-react";
import type { MenuAction } from "../riso/components";
import { dangerLast, isDanger, lookOf } from "./menuLook";
import { MenuSheet, useNewMenus } from "./newMenus";

export function NewMenu({ label, actions, named, align, onClose, onPick }: {
  label: string; actions: MenuAction[]; named: boolean; align?: "start"; onClose: () => void; onPick: (action: MenuAction) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const rows = dangerLast(actions);
  const picks = rows.filter((a) => a.checked !== undefined).length * 2 > rows.length;
  // Tall rows only where most choices are something to do: a list to choose from reads faster in short ones.
  const tall = named && !picks && rows.some((a) => a.line || lookOf(a.label).line);
  useLayoutEffect(() => {
    const el = box.current, button = el?.closest(".rp-menu-wrap")?.getBoundingClientRect();
    if (!el || !button || el.closest(".rp-dialog-foot")) return;
    // Opens upwards when it doesn't fit below and there is more room above; either way it scrolls rather than run off.
    const below = window.innerHeight - button.bottom - 20, above = button.top - 20;
    const up = el.offsetHeight > below && above > below;
    if (up) el.dataset.up = "";
    el.style.setProperty("--rp-menu-room", `${Math.max(200, Math.round(up ? above : below))}px`);
  }, []);
  return (
    <MenuSheet onClose={onClose}>
      <div ref={box} className="rp-menu rp-menu-acts" role="menu" aria-label={label} data-align={align} data-tall={tall || undefined}>
        <div className="rp-menu-title" role="presentation" aria-hidden="true">{label}</div>
        {rows.map((a, i) => {
          const look = lookOf(a.label), Icon = look.icon, long = (a.hint?.length ?? 0) > 16, line = (tall ? a.line ?? look.line : undefined) ?? (long ? a.hint : undefined), red = isDanger(a);
          return (
            <Fragment key={a.label}>
              {a.group && a.group !== rows[i - 1]?.group && <div className="rp-menu-group" role="presentation">{a.group}</div>}
              <button type="button" role={a.checked === undefined ? "menuitem" : "menuitemradio"} aria-checked={a.checked} className="rp-menu-item"
                data-tone={red ? "danger" : undefined} data-apart={(red && i > 0 && !isDanger(rows[i - 1]) && !a.group) || undefined} onClick={() => onPick(a)}>
                {a.checked === undefined || (tall && !a.checked) ? <span className="rp-menu-lead" data-tint={red ? undefined : look.tint} aria-hidden="true">{a.icon ?? <Icon size={18} />}</span>
                  : <span className={tall ? "rp-menu-lead" : "rp-menu-tick"} data-tint="mint" aria-hidden="true">{a.checked && <Check size={14} strokeWidth={3} />}</span>}
                <span className="rp-menu-item-text">{a.label}{line && <small>{line}</small>}</span>
                {a.hint !== undefined && !long && <span className="rp-menu-hint">{a.hint}</span>}
              </button>
            </Fragment>
          );
        })}
      </div>
    </MenuSheet>
  );
}

/** The picture for one choice of a menu drawn on its own page (the designer's three dots), only with the new look. */
export function MenuPicture({ of }: { of: string }) {
  const { icon: Icon } = lookOf(of);
  return useNewMenus() ? <Icon size={13} aria-hidden /> : null;
}
