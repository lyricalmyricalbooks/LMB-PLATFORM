// Tabbed Shop Drawer builder for Control Room (Pillar C2).
// Replaces the 24-section scroll wall with 5 lazy-rendered tabs:
// Overview, Billing, Setup & Domain, Features & Apps, Security.

export function buildTabbedShopDrawer({ el, headerNodes = [], tabs = [] }) {
  const root = el("div", { className: "cr-drawer-shell" });
  const header = el("div", { className: "cr-drawer-pin" }, ...headerNodes.filter(Boolean));
  const tabBar = el("div", { className: "cr-drawer-tabs", role: "tablist", ariaLabel: "Shop sections" });
  const panelsWrap = el("div", { className: "cr-drawer-panels" });

  let activeId = tabs[0]?.id ?? "";
  const rendered = new Map();

  const tabButtons = [];
  const tabPanels = new Map();

  function selectTab(id) {
    activeId = id;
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

  root.append(header, tabBar, panelsWrap);
  if (activeId) selectTab(activeId);
  return root;
}
