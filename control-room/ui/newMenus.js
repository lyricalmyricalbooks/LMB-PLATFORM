// The new lists and menus in the control room itself, while "New lists and calendars" (features.js `newmenus`) is on for
// anyone. Lists, dates and times open our panel (look/pickers.js, a copy of shared/pickers); the "More" and account menus
// and the shops' Filters wear newMenus.css. Off, the page is as it was.
import { startPickers } from "../look/pickers.js";

const isOn = (view) => { const f = view?.features?.find((x) => x.id === "newmenus"); return Boolean(f && (f.scope !== "off" || Object.values(f.except ?? {}).some(Boolean))); };

const KEPT = "cr-new-menus";
/** `root` is the room, `filters` its Filters button and panel. Answers a function to call with every flags view read. */
export function newMenus({ root, button, panel, onClear, start = startPickers, kept = globalThis.localStorage }) {
  let stop = null;
  const doc = root.ownerDocument;
  const shut = (back) => { if (panel.hidden) return; button.click(); if (back) button.focus(); };
  // Filters floats over the shops now, so a press anywhere else or Escape puts it away.
  const away = (e) => { if (stop && !panel.contains(e.target) && !button.contains(e.target) && !e.target.closest?.("dialog")) shut(false); };
  const keys = (e) => { if (stop && e.key === "Escape" && !panel.hidden) { e.stopPropagation(); shut(true); } };
  doc.addEventListener("mousedown", away);
  doc.addEventListener("keydown", keys);
  const clear = doc.createElement("button");
  clear.type = "button"; clear.className = "cr-menu-item cr-clear-filters"; clear.textContent = "Clear filters"; clear.hidden = true;
  clear.addEventListener("click", onClear);
  panel.append(clear);
  const wear = (on) => {
    if (on === Boolean(stop)) return;
    if (on) { stop = start({ root: doc }); root.dataset.newMenus = ""; } else { stop(); stop = null; delete root.dataset.newMenus; }
    clear.hidden = !on;
  };
  // The switches are read last when the room opens, so the look it had last time comes first.
  try { wear(kept.getItem(KEPT) === "1"); } catch { /* it waits for the switches */ }
  return (view) => { const on = isOn(view); wear(on); try { kept.setItem(KEPT, on ? "1" : "0"); } catch { /* it asks again next time */ } };
}
