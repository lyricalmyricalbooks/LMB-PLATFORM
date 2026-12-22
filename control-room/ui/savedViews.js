// Saved Shop Views and Global Keyboard Shortcuts Cheatsheet modal (P5).
// Pure DOM builder — zero innerHTML.

export const SAVED_VIEWS_KEY = "cr:saved-views";
export const MAX_SAVED_VIEWS = 10;

export const BUILTIN_VIEWS = Object.freeze([
  { id: "builtin-canary", name: "Canary fleet", preset: { ring: "canary" }, builtin: true },
  { id: "builtin-low-health", name: "Low health (<80)", preset: { lowHealth: true }, builtin: true },
  { id: "builtin-domains", name: "Custom domains", preset: { hasDomain: true }, builtin: true },
]);

export function readSavedViews() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_VIEWS_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((v) => v && typeof v.id === "string" && typeof v.name === "string") : [];
  } catch {
    return [];
  }
}

export function saveCustomView(name, filters) {
  const clean = String(name ?? "").trim().slice(0, 40);
  if (!clean) return readSavedViews();
  const next = [{ id: `v-${Date.now()}`, name: clean, filters }, ...readSavedViews().filter((v) => v.name !== clean)].slice(0, MAX_SAVED_VIEWS);
  try { localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function deleteCustomView(id) {
  const next = readSavedViews().filter((v) => v.id !== id);
  try { localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export function renderSavedViewsBar({ el, button, customViews = [], activeId = "", onPick, onSaveCurrent, onDelete }) {
  const all = [...BUILTIN_VIEWS, ...customViews];
  const pills = all.map((v) => {
    const active = v.id === activeId;
    const btn = el("button", {
      type: "button",
      className: `cr-saved-pill${active ? " is-active" : ""}`,
      textContent: v.name,
      ariaPressed: active ? "true" : "false",
    });
    btn.addEventListener("click", () => onPick(active ? null : v));
    if (v.builtin) return btn;
    const del = el("button", { type: "button", className: "cr-saved-del", ariaLabel: `Remove saved view ${v.name}`, textContent: "×" });
    del.addEventListener("click", () => onDelete(v.id));
    return el("span", { className: "cr-saved-group" }, btn, del);
  });

  const saveBtn = button("+ Save filter", "ghost");
  saveBtn.addEventListener("click", onSaveCurrent);

  return el("div", { className: "cr-saved-views", role: "region", ariaLabel: "Saved views" },
    el("span", { className: "cr-cap", textContent: "Views" }),
    ...pills,
    saveBtn);
}

const SHORTCUTS = [
  ["Ctrl K / ⌘K", "Open Find bar (shops, pages, actions)"],
  ["g then t", "Go to Today"],
  ["g then s", "Go to Shops"],
  ["g then i", "Go to Inbox"],
  ["g then m", "Go to Money"],
  ["g then h", "Go to Behind the scenes"],
  ["g then l", "Go to Test shops"],
  ["g then f", "Go to Try new features"],
  ["?", "Show keyboard shortcuts"],
];

export function openShortcutsModal({ el, button, rootHost }) {
  const existing = document.getElementById("cr-shortcuts-dialog");
  if (existing) { existing.remove(); return; }

  const close = button("Close", "primary");
  const done = () => root.remove();
  close.addEventListener("click", done);

  const list = el("ul", { className: "cr-shortcuts-list" },
    ...SHORTCUTS.map(([keys, desc]) => el("li", {}, el("kbd", { className: "cr-kbd", textContent: keys }), el("span", { textContent: desc }))));

  const panel = el("div", { className: "rp-dialog cr-ask", role: "dialog", ariaModal: "true", tabIndex: -1 },
    el("div", { className: "rp-dialog-head" }, el("h2", { className: "rp-dialog-title", textContent: "Keyboard shortcuts" })),
    el("div", { className: "rp-dialog-body" }, list),
    el("div", { className: "rp-dialog-foot" }, close));
  const scrim = el("div", { className: "rp-dialog-scrim", ariaHidden: "true" });
  scrim.addEventListener("click", done);
  const root = el("div", { id: "cr-shortcuts-dialog", className: "rp-dialog-root" }, scrim, panel);
  root.addEventListener("keydown", (e) => { if (e.key === "Escape") done(); });
  (rootHost ?? document.body).append(root);
  close.focus();
}
