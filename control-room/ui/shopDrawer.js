// A shop's tabs (control room): Story, Money, Setup, Apps and features, People and access. Each one is built the first
// time it is opened, so a shop's page asks only for what you look at. `open` is the tab to start on (the one you were
// reading, when the page is drawn again) and `onSelect(id)` hears about each change.

export function buildTabbedShopDrawer({ el, headerNodes = [], tabs = [], open = "", onSelect = () => {} }) {
  const root = el("div", { className: "cr-drawer-shell" });
  root.openTab = (id) => { if (tabPanels.has(id)) selectTab(id); };
  const header = el("div", { className: "cr-drawer-pin" }, ...headerNodes.filter(Boolean));
  const tabBar = el("div", { className: "cr-drawer-tabs", role: "tablist", ariaLabel: "Shop sections" });
  const panelsWrap = el("div", { className: "cr-drawer-panels" });

  let activeId = (tabs.find((t) => t.id === open) ?? tabs[0])?.id ?? "";
  const rendered = new Map();

  const tabButtons = [];
  const tabPanels = new Map();

  function selectTab(id) {
    activeId = id;
    onSelect(id);
    for (const btn of tabButtons) {
      const selected = btn.dataset.drawerTab === id;
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      btn.classList.toggle("is-active", selected);
    }
    for (const [panelId, panel] of tabPanels.entries()) {
      const show = panelId === id;
      panel.hidden = !show;
      if (show && !rendered.has(panelId)) {
        rendered.set(panelId, true);
        const tabSpec = tabs.find((t) => t.id === panelId);
        const nodes = (tabSpec?.render?.() ?? []).filter(Boolean);
        panel.replaceChildren(...nodes);
      }
    }
  }

  for (const tab of tabs) {
    const btn = el("button", {
      type: "button",
      role: "tab",
      className: "cr-drawer-tab",
      textContent: tab.label,
      dataset: { drawerTab: tab.id },
      ariaSelected: tab.id === activeId ? "true" : "false",
    });
    btn.addEventListener("click", () => selectTab(tab.id));
    tabButtons.push(btn);
    tabBar.append(btn);

    const panel = el("div", {
      role: "tabpanel",
      className: "cr-drawer-panel",
      hidden: tab.id !== activeId,
    });
    tabPanels.set(tab.id, panel);
    panelsWrap.append(panel);
  }

  root.append(...(headerNodes.length ? [header] : []), tabBar, panelsWrap);
  if (activeId) selectTab(activeId);
  return root;
}
