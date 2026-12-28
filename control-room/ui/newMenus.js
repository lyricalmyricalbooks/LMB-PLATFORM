// The new lists and menus in the control room itself, while "New lists and calendars" (features.js `newmenus`) is on for
// anyone. Lists, dates and times open our panel (look/pickers.js, a copy of shared/pickers); the "More" and account menus
// and the shops' Filters wear newMenus.css, with a picture on every choice. Off, the page is as it was.
import { startPickers } from "../look/pickers.js";
import { icon } from "./todayUi.js";

const isOn = (view) => { const f = view?.features?.find((x) => x.id === "newmenus"); return Boolean(f && (f.scope !== "off" || Object.values(f.except ?? {}).some(Boolean))); };

/** The picture for a menu's choice, from its words; a saved answer gets a speech bubble. The first that fits wins. */
const PICTURES = [[/download|spreadsheet|data$/i, "file"], [/closing|close without|archive/i, "x"], [/not mine|answering this/i, "people"], [/remind me/i, "bell"], [/reminder/i, "bell"], [/e-?mail/i, "mail"],
  [/check/i, "check"], [/waitlist|every shop|order$/i, "list"], [/open the shop|sample shops|website/i, "shop"], [/idea/i, "spark"], [/note|change|save|rename/i, "pencil"], [/night|day colours/i, "spark"], [/keyboard/i, "grid"],
  [/sign out/i, "back"], [/clear filters|remove|delete/i, "bin"], [/send/i, "mail"]];
export const pictureOf = (words) => PICTURES.find(([w]) => w.test(words))?.[1] ?? "chat";

/** An opened menu: its choices get their pictures, and on a phone it rises from the bottom over the page. */
export function dressMenu(menu, phone) {
  const list = menu.querySelector(".cr-menu-list");
  if (!list) return;
  for (const item of list.querySelectorAll(".cr-menu-item")) {
    // A choice whose words were changed since has lost its picture with them.
    if (!item.querySelector(".cr-menu-pic")) { const pic = icon(pictureOf(item.textContent), 18); pic.setAttribute("class", "cr-menu-pic"); item.prepend(pic); }
  }
  if (!phone || !list.showPopover || list.parentNode.className === "cr-menu-sheet") return;
  // The dark part around it is ours, not the browser's own backdrop, which lets a press through to the page.
  const sheet = list.ownerDocument.createElement("div");
  sheet.className = "cr-menu-sheet";
  sheet.addEventListener("click", (e) => { if (e.target === sheet) { e.stopPropagation(); menu.open = false; } });
  list.replaceWith(sheet);
  sheet.append(list);
  sheet.popover = "manual";
  sheet.showPopover();
}
/** Put away again: the menu is as it was before it rose. */
const undress = (menu) => { const sheet = menu.querySelector(".cr-menu-sheet"); sheet?.replaceWith(...sheet.childNodes); };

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
  doc.addEventListener("toggle", (e) => {
    const menu = e.target;
    if (!menu.matches?.("details.cr-menu")) return;
    if (stop && menu.open) dressMenu(menu, globalThis.matchMedia?.("(max-width: 767px)").matches);
    else undress(menu);
  }, true);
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
