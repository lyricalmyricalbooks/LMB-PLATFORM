// The control room page (control-room/index.html): every shop with its plan, version and health, an
// "Act as this shop" button, and the support requests to answer. Plain browser JavaScript with no framework, like the
// sign-up page. The server (control-room/routes.js) checks that the person is a platform admin and logs who did what and
// when. Nothing asks for a reason (Julian, 14 November 2026); the few careful actions ask a plain yes or no (askYes).
//
// It wears the website admin's look (Pressroom, control-room/look/): the ink side menu, one page at a time (`#today`,
// `#shops`…, any element id opens the page it is on), ledger figures, sheets, tables and pills, drawn with the same
// class names the website admin's React pieces use (apps/shop/src/app/admin/riso/components.tsx).
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE } from "../signup/config.js";
import { deviceId } from "../signup/device.js";
import { shopMatches, routeId, shopRoute } from "./shopSearch.js";
import { findResults, GROUPS, placeOf } from "./palette.js";
import { buildTodo, firstShop, greeting, greetingLine } from "./todo.js";
import { icon, renderFirstSteps, renderGrowth, renderReady, renderSnoozed, renderStreet, renderTodo, renderWaiting } from "./ui/todayUi.js";
import { buildFixPanel, buildFixParts, buildNote } from "./ui/fixPanel.js";
import { isClosing, isGone, planWords, renderBoard, renderClosed, renderShopGrid, shopsLine, SORTS, sortShops } from "./ui/shopsUi.js";
import { columns as twoColumns, renderOrders, renderShopTop, renderStory, renderStoryWaiting, renderTrouble, renderWorking, shopLine, tile as shopTile, tilesFrom } from "./ui/shopPage.js";
import { googleSteps, journeyReport, launchChecks, launchSteps, launchSummary, readTicks, saveTicks, walkSteps } from "./launch.js";
import * as BRAND_LOGOS from "./look/brand-logos.js";
import { googleProblem, roomRefusal } from "./signInSteps.js";
import { previousCheck, renderTestLabBanners, renderTestLabTile } from "./ui/testLab.js";
import { renderOpeningDoctor, renderStuckSignups } from "./ui/openingRescueUi.js";
import { buildTabbedShopDrawer } from "./ui/shopDrawer.js";
import { downloadCsv, renderBulkBar } from "./ui/bulkBar.js";
import { renderFleetPanel } from "./ui/fleetUi.js";
import { renderFlagsPage } from "./ui/flagsUi.js";
import { renderIncidentConsole, renderTeamMatrix } from "./ui/enterpriseOpsUi.js";
import { renderProof, termsFact } from "./ui/agreementUi.js";
import { showClosedShops } from "./ui/closedShopsUi.js";
import { PROTECTION_ROWS, renderProtectionList, renderProtectionTile } from "./ui/protectionUi.js";
import { renderBackupRadar, renderDeliverabilityDesk, renderDomainsFleet, renderPricingAudit } from "./ui/opsRadarUi.js";
import { BUILTIN_VIEWS, deleteCustomView, openShortcutsModal, readSavedViews, renderSavedViewsBar, saveCustomView } from "./ui/savedViews.js";

const { initializeApp } = await import(`${FIREBASE_SDK}/firebase-app.js`);
const {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut,
} = await import(`${FIREBASE_SDK}/firebase-auth.js`);

const auth = getAuth(initializeApp(PLATFORM_FIREBASE));
const $ = (selector) => document.querySelector(selector);
const status = $("#status");

function el(tag, { dataset, ...props } = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  Object.assign(node.dataset, dataset);
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false && child !== ""));
  return node;
}

async function api(method, path, body) {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}`, "X-Device-Id": deviceId() } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const answer = await response.json().catch(() => ({ ok: false, message: "The platform didn't answer. Try again." }));
  if (!response.ok || answer.ok === false) throw new Error(answer.message || "Something went wrong.");
  return answer;
}

/**
 * A question in the room's own look, never a browser prompt (Julian, 14 November 2026: and never a reason for the log).
 * With `field` it asks for one line of text (an email address, words for an app's maker) and resolves to it, or null;
 * without, it resolves "" on yes. Cancel, Escape or a click outside resolve null.
 */
function askBox(words, { yes = "Yes, go on", danger = false, field = null, type = "text", value = "", optional = false } = {}) {
  return new Promise((resolve) => {
    const opener = document.activeElement;
    const cancel = button("Cancel", "ghost");
    const ok = button(yes, danger ? "danger" : "primary");
    const text = el("p", { id: "ask-box-words", className: "cr-ask-words", textContent: words });
    const input = field ? el("input", { className: "rp-input", type, maxLength: 500, autocomplete: "off", value }) : null;
    const panel = el("div", { className: "rp-dialog cr-ask", role: "alertdialog", ariaModal: "true", tabIndex: -1 },
      el("div", { className: "rp-dialog-body" }, text,
        input ? el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: field }), input) : null),
      el("div", { className: "rp-dialog-foot" }, cancel, ok));
    panel.setAttribute("aria-describedby", text.id);
    const scrim = el("div", { className: "rp-dialog-scrim", ariaHidden: "true" });
    const root = el("div", { className: "rp-dialog-root" }, scrim, panel);
    const stops = [input, cancel, ok].filter(Boolean);
    const done = (answer) => {
      root.remove();
      opener?.focus?.();
      resolve(answer);
    };
    const accept = () => {
      const typed = input ? input.value.trim() : "";
      if (input && !typed && !optional) return input.focus();
      done(typed);
    };
    cancel.addEventListener("click", () => done(null));
    ok.addEventListener("click", accept);
    scrim.addEventListener("click", () => done(null));
    input?.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); accept(); } });
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        done(null);
      } else if (event.key === "Tab") {
        // The keyboard stays on the question while it is open.
        event.preventDefault();
        const at = stops.indexOf(document.activeElement);
        stops[(at + (event.shiftKey ? stops.length - 1 : 1)) % stops.length].focus();
      }
    });
    ($("#room") ?? document.body).append(root);
    (input ?? (danger ? cancel : ok)).focus();
  });
}
/** A plain yes or no for the few careful actions: true on yes. */
const askYes = async (words, options) => (await askBox(words, options)) !== null;
/** "$1.20 of $10" from a shop's budget notices (plan 15.17), or a dash before the first one. */
function costCell(cost) {
  if (!cost) return el("span", { className: "rp-hint", textContent: "—" });
  const money = (n) => `${cost.currency === "USD" || !cost.currency ? "$" : `${cost.currency} `}${Number(n).toFixed(Number(n) % 1 ? 2 : 0)}`;
  return el("div", {}, el("span", { textContent: money(cost.amount) }), cost.budget ? meta(`of ${money(cost.budget)} alert`) : null);
}

const LEVEL = { problem: "Problem", watch: "Look", ok: "OK" };

// ── The admin's pieces, in plain JavaScript (same markup as admin/riso/components.tsx). ──
// Status never relies on colour alone: every pill carries a glyph and a word.
const GLYPH = { neutral: "○", primary: "●", info: "●", success: "✓", warning: "⚠", danger: "✕" };
const TONE = { problem: "danger", watch: "warning", ok: "success" };
const pill = (tone, words) => el("span", { className: "rp-badge", dataset: { tone } }, el("span", { ariaHidden: "true", textContent: GLYPH[tone] }), words);
/** replaceChildren without the nulls (the DOM would show a null child as the word "null"). */
const fill = (node, ...kids) => node.replaceChildren(...kids.filter((kid) => kid !== null && kid !== undefined && kid !== false));
const button = (words, variant = "secondary", props = {}) => el("button", { type: "button", className: `rp-btn rp-btn-${variant} rp-btn-sm`, textContent: words, ...props });
const emptyState = (title, words) => el("div", { className: "rp-state", dataset: { inline: "" } },
  el("p", { className: "rp-state-title", textContent: title }), words ? el("p", { className: "rp-state-desc", textContent: words }) : null);
const meta = (...parts) => el("p", { className: "cr-meta" }, ...parts.filter(Boolean).map((part) => el("span", { textContent: part })));
const history = (lines) => (lines.length ? el("ul", { className: "cr-history" }, ...lines.map((line) => el("li", { textContent: line }))) : null);

/** A sheet: a title with its pill, a meta line, then the body. */
function sheet({ title, tone, pillWords, metaParts = [], body = [], actions = null }) {
  return el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 16px" },
      el("div", { className: "cr-row" }, el("h3", { className: "cr-title cr-grow", textContent: title }), pillWords ? pill(tone ?? "neutral", pillWords) : null),
      metaParts.length ? meta(...metaParts) : null,
      ...body,
      actions && actions.childElementCount ? actions : null));
}

/** A table on a sheet; on phones each row stacks as a small card. `open(row)` makes a row open on click. */
function table({ caption, columns, rows, open }) {
  const head = el("tr", {}, ...columns.map((c) => el("th", { scope: "col", textContent: c.header, className: c.end ? "cr-end" : "" })));
  const body = rows.map((row) => {
    const tr = el("tr", {}, ...columns.map((c) => el("td", { className: [c.lead && "rp-lead", c.end && "cr-end"].filter(Boolean).join(" "), dataset: c.header ? { label: c.header } : {} }, c.render(row))));
    if (open) {
      tr.dataset.clickable = "true";
      tr.addEventListener("click", (event) => { if (!event.target.closest("a,button,input,select,textarea,label")) open(row); });
    }
    return tr;
  });
  const wrap = el("div", { className: "rp-table-wrap", tabIndex: 0, role: "region", ariaLabel: caption, dataset: { stack: "phone" } },
    el("table", { className: "rp-table" }, el("caption", { className: "rp-sr-only", textContent: caption }), el("thead", {}, head), el("tbody", {}, ...body)));
  return wrap;
}

/** Chips that pick one filter: the website admin's boxed tabs. */
function filterChips(selector, onPick) {
  const buttons = [...document.querySelectorAll(`${selector} button`)];
  for (const chip of buttons) {
    chip.addEventListener("click", () => {
      for (const other of buttons) {
        other.setAttribute("aria-pressed", String(other === chip));
        other.setAttribute("aria-selected", String(other === chip));
      }
      onPick(chip.dataset.status);
    });
  }
}

// ── The drawer (the website admin's Drawer): the Fix it panel, a note to an owner, an email or a starter up close. ──
let drawer = null;
function closeDrawer() {
  if (!drawer) return;
  const { root, opener } = drawer;
  drawer = null;
  root.remove();
  opener?.focus?.();
}
function openDrawer(title, description, body, caption = null) {
  closeDrawer();
  const titleId = "drawer-title";
  const close = el("button", { type: "button", className: "rp-icon-btn", ariaLabel: "Close", title: "Close", textContent: "✕" });
  close.addEventListener("click", () => closeDrawer());
  const panel = el("div", { className: "rp-dialog", role: "dialog", ariaModal: "true", tabIndex: -1 },
    el("div", { className: "rp-dialog-head" },
      el("div", {}, caption ? el("p", { className: "cr-cap", textContent: caption }) : null, el("h2", { className: "rp-dialog-title", id: titleId, textContent: title }), description ? el("p", { className: "rp-card-desc cr-mono", textContent: description }) : null),
      close),
    el("div", { className: "rp-dialog-body" }, ...body));
  panel.setAttribute("aria-labelledby", titleId);
  const scrim = el("div", { className: "rp-dialog-scrim", ariaHidden: "true" });
  scrim.addEventListener("click", () => closeDrawer());
  const root = el("div", { className: "rp-dialog-root", dataset: { variant: "drawer" } }, scrim, panel);
  root.addEventListener("keydown", (event) => { if (event.key === "Escape") closeDrawer(); });
  drawer = { root, opener: document.activeElement };
  $("#room").append(root);
  panel.focus();
  return panel;
}

async function load() {
  if (shellRole) status.textContent = "Loading…";
  // The backup person (plan 8.7) sees only the run book; a platform admin sees it in the menu with everything else.
  let role = null;
  try {
    role = (await loadEmergency()).role;
  } catch {
    // Neither an admin nor the backup person: the shops call below says so.
  }
  if (role === "backup") {
    status.textContent = "";
    showShell("backup");
    return;
  }
  try {
    await loadToday();
    // The room opens as soon as the first answer says yes: the rest fills in while you look. Before, the sign-in card
    // (with its Google button) stayed up for several seconds while every panel loaded, so a new tab looked signed out
    // and invited a needless second sign-in (25 November 2026).
    showShell("admin");
    status.textContent = "Loading…";
    loadIncome();
    startingRead = false;
    if (pageFor(location.hash)?.dataset.page === "starting") loadStarting(true);
    await loadTaxWatch();
    await loadTestShop();
    await loadShops();
    loadApprovals();
    await loadLaunch();
    status.textContent = "";
    checkedAt = Date.now();
    showChecked();
    await loadRepairs();
    await loadTickets();
    await loadApps();
    await loadRecoveries();
    await loadBreaches();
    await loadWaitlist();
    await loadSettings();
    await loadActivity();
    await loadBusiness();

    await loadTags();
    await loadJobs();
    await loadSharedReleases();
    await loadMessages();
    await loadCosts();
    await loadUsage();
    await loadSetup();
    loadStarters();
    loadSearch();
    loadEmails();
    await Promise.all([loadShopTypes(), loadProductsForGoogle(), loadProductFeatures()]);
    await loadBookingsBeta();
    await loadWaysBeta();
    loadFleet();
    loadRevenueIntel();
    loadFlags();
    loadTeam();
    loadIncidents();
    loadDomainsFleet();
    loadBackups();
    loadDeliverability();
    loadPricingAudit();
  } catch (failure) {
    // Refused before the room opened (plan 9.1): the sign-in card says why, and stays until the next step.
    const refusal = shellRole ? null : roomRefusal(failure.message);
    if (refusal) {
      // Signed out too, so the Google button starts clean (and can pick another account).
      status.textContent = "";
      showOnly("#view-signin", refusal);
      await signOut(auth).catch(() => {});
    } else {
      status.textContent = failure.message;
      if (!shellRole) showOnly("#view-signin", failure.message);
    }
  }
}

// ── Shops: search and filters (plan 9.3), over the list already loaded. ──
let allShops = [];
let shopsLoaded = false;
let attentionShopIds = new Set();
const selectedShopIds = new Set();
let activeSavedViewId = "";

function activeSavedPreset() {
  if (!activeSavedViewId) return null;
  return BUILTIN_VIEWS.find((v) => v.id === activeSavedViewId)?.preset ?? null;
}

function showSavedViews() {
  const host = $("#saved-views");
  if (!host) return;
  const form = $("#shop-filters");
  fill(host, renderSavedViewsBar({
    el,
    button,
    customViews: readSavedViews(),
    activeId: activeSavedViewId,
    onPick: (view) => {
      activeSavedViewId = view?.id ?? "";
      for (const name of FILTER_NAMES) form[name].value = "";
      if (form.q) form.q.value = "";
      if (view?.filters) {
        for (const [k, val] of Object.entries(view.filters)) if (form[k]) form[k].value = val;
      }
      showShops();
    },
    onSaveCurrent: async () => {
      const name = await askBox("Save the current shop filters as a quick view.", { field: "View name", yes: "Save view" });
      if (!name) return;
      const filters = { q: form.q.value.trim(), ...Object.fromEntries(FILTER_NAMES.map((n) => [n, form[n].value]).filter(([, v]) => v)) };
      const next = saveCustomView(name, filters);
      activeSavedViewId = next[0]?.id ?? "";
      showSavedViews();
      status.textContent = `Saved view "${name}".`;
    },
    onDelete: (id) => {
      deleteCustomView(id);
      if (activeSavedViewId === id) activeSavedViewId = "";
      showSavedViews();
    },
  }));
}

/**
 * The shops a list starts from: your real, open ones. Test shops have their own tab and closed shops theirs, so they
 * only join in when you search or a filter asks about them (or while there is no real shop yet).
 */
function shopsToList({ typed = "", test = "", leaving = "", billing = "" } = {}) {
  const tests = typed || test || activeSavedViewId || !allShops.some((s) => !s.testShop);
  const gone = typed || leaving || billing || activeSavedViewId;
  return allShops.filter((s) => (tests || !s.testShop) && (gone || !isGone(s)));
}
const typedFilters = (form) => ({ typed: form.q.value.trim(), test: form.test.value, leaving: form.leaving.value, billing: form.billing.value });

function filteredShopsList() {
  const form = $("#shop-filters");
  const words = form.q.value.trim().toLowerCase();
  const preset = activeSavedPreset();
  return shopsToList(typedFilters(form)).filter((shop) => shopMatches(shop, words, shopTags[shop.shopId])
    && (!form.health.value || (form.health.value === "attention" ? shop.health.level !== "ok" : shop.health.level === form.health.value))
    && (!form.billing.value || shop.billingStatus === form.billing.value)
    && riskMatches(shop, form.risk.value)
    && sellsMatches(shop, form.sells.value)
    && cardsMatches(shop, form.cards.value)
    && leavingMatches(shop, form.leaving.value)
    && chitChatsMatches(shop, form.chitchats.value)
    && (!form.test.value || (form.test.value === "test") === (shop.testShop === true))
    && (!preset?.ring || shop.ring === preset.ring)
    && (!preset?.lowHealth || (shop.healthScore?.score ?? 100) < 80)
    && (!preset?.hasDomain || (shop.addresses?.length ?? 0) > 1));
}

function exportShopsCsv(list) {
  downloadCsv("colophon-shops.csv",
    ["Shop ID", "Shop", "Owner Email", "Plan", "Billing", "Health", "Health Score", "Version", "Ring", "Tags"],
    list.map((s) => [s.shopId, s.pressName ?? s.shopId, s.ownerEmail ?? "", s.plan ?? "", s.billingStatus ?? "", s.health?.level ?? "", s.healthScore?.score ?? "", s.version ?? "", s.ring ?? "general", (shopTags[s.shopId] ?? []).join("; ")]));
}
/** Invite a shop: one question, one email. */
async function inviteSomeone() {
  const email = await askBox("Who would you like to invite? They get an email with a link to make their shop.", { field: "Their email address", type: "email", yes: "Send the invite" });
  if (email) await invite(email);
}
for (const b of document.querySelectorAll("[data-invite]")) b.addEventListener("click", inviteSomeone);
$("#shops-more").append(moreMenu("Shops", [
  { words: "Download the list", run: () => exportShopsCsv(filteredShopsList()) },
  { words: "Check new shops can be made", run: () => { location.hash = "#opening-doctor"; } },
], { dots: true }));
$("#starting-more").append(moreMenu("Getting started", [
  { words: "The whole waitlist", run: () => { location.hash = "#waitlist"; } },
  { words: "Every shop setting up", run: () => { location.hash = "#setting-up"; } },
  { words: "Check new shops can be made", run: () => { location.hash = "#opening-doctor"; } },
], { dots: true }));

function refreshBulkBar(shown) {
  const host = $("#bulk-bar");
  if (!host) return;
  const ids = [...selectedShopIds];
  const node = renderBulkBar({
    el,
    button,
    count: ids.length,
    onClear: () => { selectedShopIds.clear(); showShops(); },
    onExport: () => exportShopsCsv(allShops.filter((s) => selectedShopIds.has(s.shopId))),
    onCheck: async () => {
      try {
        const res = await api("POST", "/control/bulk", { action: "check", shopIds: ids });
        status.textContent = `Checked ${res.total} shop(s): ${res.succeeded} passed, ${res.failed} failed.`;
        selectedShopIds.clear();
        await loadShops();
      } catch (failure) { status.textContent = failure.message; }
    },
    onRing: async (ring) => {
      try {
        const res = await api("POST", "/control/bulk", { action: "ring", shopIds: ids, ring });
        status.textContent = `Set release ring "${ring}" on ${res.succeeded} shop(s)${res.failed ? ` (${res.failed} skipped)` : ""}.`;
        selectedShopIds.clear();
        await Promise.all([loadShops(), loadFleet()]);
      } catch (failure) { status.textContent = failure.message; }
    },
    onTag: async () => {
      const tag = await askBox("Add one tag to every selected shop.", { field: "Tag (lowercase word or short phrase)", yes: "Add tag" });
      if (!tag) return;
      try {
        let done = 0;
        for (const shopId of ids) {
          const existing = shopTags[shopId] ?? [];
          if (!existing.includes(tag.toLowerCase())) {
            const res = await api("POST", "/control/tags", { shopId, tags: [...existing, tag] });
            shopTags[shopId] = res.tags;
            done += 1;
          }
        }
        status.textContent = `Tagged ${done} shop(s) with "${tag.toLowerCase()}".`;
        selectedShopIds.clear();
        showShops();
      } catch (failure) { status.textContent = failure.message; }
    },
  });
  fill(host, node);
  if (!shown?.length && !ids.length) host.replaceChildren();
}

/** The Closed tab: shops whose date to be deleted has come, then every shop that closed or is closing. */
let dueToDelete = new Set();
function showClosed() {
  const shops = allShops.filter((s) => isClosing(s) && !dueToDelete.has(s.shopId)).sort((a, b) => String(b.leaving?.at ?? b.closed?.at ?? "").localeCompare(String(a.leaving?.at ?? a.closed?.at ?? "")));
  fill($("#closed-list"), shops.length || !dueToDelete.size ? renderClosed({ el, shops, when: dateOnly }) : null);
  setBadge("closed", dueToDelete.size);
}
function loadClosedShops() {
  return showClosedShops({
    target: $("#closed-shops"), el, button, api, when: dateOnly, ask: (words) => askYes(words, { yes: "Delete for good", danger: true }),
    say: (words) => { status.textContent = words; }, done: () => loadShops(),
  }).then((due) => { dueToDelete = new Set(due); showClosed(); });
}

async function loadShops() {
  loadClosedShops();
  allShops = (await api("GET", "/control/shops")).shops;
  shopsLoaded = true;
  setBadge("brands-leaving", allShops.filter((s) => riskMatches(s, "at-risk")).length);
  showShops();
  showClosed();
  renderToday();
  syncShopRoute(true);
  loadStoppedConnections();
  loadSellGaps();
  loadNotSelling();
  // The Chit Chats count in the summary, and the filter, once the app's overview is in. A failed read leaves both out.
  readChitChats().then(showShops, () => {});
}

// Connections that stopped working, across the shops (control-room/connectionsDesk.js): Google, QuickBooks, Facebook &
// Instagram, Pinterest and TikTok. The press connects each one again in their admin, so each line says where and opens
// the shop to see who to tell. Nothing shows while there are none.
async function loadStoppedConnections() {
  try {
    const { stopped } = await api("POST", "/control/connections-stopped");
    $("#connections-stopped").replaceChildren(...(stopped?.length ? [el("div", { className: "rp-alerts" }, ...stopped.map((c) => {
      const open = button("Open", "secondary");
      open.addEventListener("click", () => { const shop = allShops.find((x) => x.shopId === c.shopId); if (shop) openShop(shop); });
      return el("div", { className: "rp-alert", dataset: { tone: "warning" } },
        el("span", { className: "rp-alert-glyph", ariaHidden: "true", textContent: "!" }),
        el("span", { className: "rp-alert-text" },
          el("strong", { className: "rp-alert-title", textContent: `${c.pressName}: ${c.name} stopped working` }),
          el("span", { className: "rp-alert-detail", textContent: `${c.since ? `Since ${dateOnly(c.since)}. ` : ""}The press connects it again in ${c.where}.` })),
        el("span", { className: "rp-alert-actions" }, open));
    }))] : []));
  } catch {
    $("#connections-stopped").replaceChildren();
  }
}
// Live shops not ready to sell (28.2/28.3): a store policy with no words (danger: the law and card networks ask for
// them), or no tax rates while collection is on (warning: checkout charges no tax).
function sellGapWords(g) {
  const names = g.missingPolicies.map((name) => name.toLowerCase());
  const policies = !names.length ? null : names.length === 4 ? "no store policies"
    : `no ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`} ${names.length === 1 ? "policy" : "policies"}`;
  return [policies, g.tax === "none" ? "no sales tax rates" : null].filter(Boolean).join(" and ");
}
async function loadSellGaps() {
  try {
    const { gaps } = await api("POST", "/control/sell-gaps");
    $("#sell-gaps").replaceChildren(...(gaps.length ? [el("div", { className: "rp-alerts" }, ...gaps.map((g) => {
      const open = button("Open", "secondary");
      open.addEventListener("click", () => { const shop = allShops.find((x) => x.shopId === g.shopId); if (shop) openShop(shop); });
      return el("div", { className: "rp-alert", dataset: { tone: g.missingPolicies.length ? "danger" : "warning" } },
        el("span", { className: "rp-alert-glyph", ariaHidden: "true", textContent: "!" }),
        el("span", { className: "rp-alert-text" },
          el("strong", { className: "rp-alert-title", textContent: `${g.pressName} is selling with ${sellGapWords(g)}` }),
          el("span", { className: "rp-alert-detail", textContent: g.missingPolicies.length ? "Shoppers must see them before buying. The press adds them in Settings › General." : "Checkout charges no tax. The press adds rates in Taxes, or says it doesn't collect yet." })),
        el("span", { className: "rp-alert-actions" }, open));
    }))] : []));
  } catch {
    $("#sell-gaps").replaceChildren();
  }
}

// Live shops open over two weeks with no real sale yet, each with Send tips (notSelling.js).
async function loadNotSelling() {
  try {
    const { shops } = await api("POST", "/control/not-selling");
    $("#not-selling").replaceChildren(...(shops.length ? [el("div", { className: "rp-alerts" }, ...shops.map((s) => {
      const open = button("Open", "secondary");
      open.addEventListener("click", () => { const shop = allShops.find((x) => x.shopId === s.shopId); if (shop) openShop(shop); });
      const sentToday = s.tipsSentAt && s.tipsSentAt.slice(0, 10) === new Date().toISOString().slice(0, 10);
      const send = button(sentToday ? "Tips sent today" : s.tipsSentAt ? "Send tips again" : "Send tips", "primary");
      send.disabled = Boolean(sentToday) || !s.ownerEmail;
      const detail = el("span", { className: "rp-alert-detail", textContent: s.tipsSentAt ? `Tips sent ${s.tipsSentAt.slice(0, 10)}.` : s.ownerEmail ? "A short email on getting a first order." : "No owner email to send to." });
      send.addEventListener("click", async () => {
        send.disabled = true;
        try {
          const r = await api("POST", "/control/first-sale-tips", { shopId: s.shopId });
          send.textContent = "Tips sent today";
          detail.textContent = `Sent to ${r.to}.`;
        } catch (e) {
          send.disabled = false;
          detail.textContent = e.message || "Couldn't send. Try again.";
        }
      });
      return el("div", { className: "rp-alert", dataset: { tone: "info" } },
        el("span", { className: "rp-alert-glyph", ariaHidden: "true", textContent: "i" }),
        el("span", { className: "rp-alert-text" },
          el("strong", { className: "rp-alert-title", textContent: `${s.pressName} has no sale yet after ${s.days} days` }), detail),
        el("span", { className: "rp-alert-actions" }, send, open));
    }))] : []));
  } catch {
    $("#not-selling").replaceChildren();
  }
}

// Every shop's tags (19.13), for the list's pills and search.
let shopTags = {};
const BILLING_TONE = { trialing: "info", active: "success", past_due: "danger", paused: "warning", unpaid: "warning", incomplete: "warning", canceled: "neutral", incomplete_expired: "neutral" };
const PLAN_WORDS = { shop: "Shop", stockroom: "Stockroom", both: "Shop and stockroom" };
/** " · emails: 2 in French, 1 French then English, 9 in English" over the presses (not the test shop), or "". */
function languageCount(shops) {
  const presses = shops.filter((shop) => !shop.testShop && shop.emailLanguage);
  const count = (language) => presses.filter((shop) => shop.emailLanguage === language).length;
  const parts = [[count("fr"), "in French"], [count("fr+en"), "French then English"], [count("en"), "in English"]].filter(([n]) => n);
  return parts.length ? ` · emails: ${parts.map(([n, words]) => `${n} ${words}`).join(", ")}` : "";
}

const CARD_WORDS = { stripe: "Stripe", square: "Square" };
/** " · cards: 7 Stripe, 2 Square" over the presses that took payments (not the test shop), or "". */
function cardsCount(shops) {
  const presses = shops.filter((shop) => !shop.testShop && shop.cards);
  const parts = Object.entries(CARD_WORDS).map(([key, words]) => [presses.filter((shop) => shop.cards === key).length, words]).filter(([n]) => n);
  // Presses that pressed Switch between Stripe and Square and haven't finished (providerSwitch.js).
  const switching = shops.filter((shop) => !shop.testShop && shop.paymentsSwitch).length;
  return `${parts.length ? ` · cards: ${parts.map(([n, words]) => `${n} ${words}`).join(", ")}` : ""}${switching ? ` · ${switching} switch${switching === 1 ? "" : "es"} not finished` : ""}`;
}

// The Shops list's Cards filter: who takes the cards, none yet, a switch between them left unfinished, or payouts paused.
function cardsMatches(shop, wanted) {
  if (!wanted) return true;
  if (wanted === "none") return !shop.cards;
  if (wanted === "switching") return Boolean(shop.paymentsSwitch);
  if (wanted === "paused") return shop.payoutsPaused === true;
  return shop.cards === wanted;
}

// The Shops list's Closing filter: shops on their way out (services/billing/closing.js), from leavingOf.
const LEAVING_WORDS = { closing: "closing", paused: "paused, unpaid", closed: "closed", deleted: "deleted" };
const LEAVING_TONE = { closing: "warning", paused: "warning", closed: "danger", deleted: "neutral" };
function leavingMatches(shop, wanted) {
  if (!wanted) return true;
  if (wanted === "any") return Boolean(shop.leaving) && shop.leaving.stage !== "deleted";
  return shop.leaving?.stage === wanted;
}
/** "closing 12 Dec 2026", "closed · deleted after 16 Feb 2027": a pill for the Shops list, or null. */
function leavingPill(shop) {
  const l = shop.leaving;
  if (!l) return null;
  const when = l.stage === "closing" && l.at ? ` ${dateOnly(l.at)}` : l.stage === "closed" && l.deleteAfter ? ` · removal review after ${dateOnly(l.deleteAfter)}` : l.stage === "deleted" && l.deletedAt ? ` ${dateOnly(l.deletedAt)}` : "";
  return pill(LEAVING_TONE[l.stage] ?? "neutral", `${LEAVING_WORDS[l.stage] ?? l.stage}${when}`);
}

// The Shops list's Risk filter: the drift watch's level, the owner's snooze, and a move left part-way.
function riskMatches(shop, risk) {
  const level = shop.drift?.level;
  if (!risk) return true;
  if (risk === "at-risk") return level === "drifting" || level === "watch";
  if (risk === "snoozed") return Boolean(shop.drift?.snoozedUntil);
  if (risk === "moving") return Boolean(shop.moveStuck);
  return level === risk;
}

/** A small pill for a press at risk in the Shops list, or null. */
function riskPill(shop) {
  if (shop.drift?.snoozedUntil) return pill("neutral", `snoozed until ${dateOnly(shop.drift.snoozedUntil)}`);
  if (shop.drift?.level === "drifting") return pill("danger", "drifting");
  if (shop.drift?.level === "watch") return pill("warning", "to watch");
  return null;
}

// The Shops list's Chit Chats filter, from the app's own overview (control-room/chitChats.js): read once when the filter
// is first picked (or the Apps page is opened), so the list itself stays one call.
let chitChatsByShop = null;
/** Refused details, orders not sent over, or orders waiting too long for tracking. */
const chitChatsTrouble = (s) => Boolean(s.lastProblem || s.problems || s.late);
function chitChatsMatches(shop, wanted) {
  if (!wanted) return true;
  const s = chitChatsByShop?.get(shop.shopId);
  if (!s) return false;
  return wanted === "trouble" ? chitChatsTrouble(s) : true;
}
/** " · Chit Chats: 3 (1 needs a look)" once the overview is in, or "". */
function chitChatsCount() {
  const shops = [...(chitChatsByShop?.values() ?? [])];
  const trouble = shops.filter(chitChatsTrouble).length;
  return shops.length ? ` · Chit Chats: ${shops.length}${trouble ? ` (${trouble} need${trouble === 1 ? "s" : ""} a look)` : ""}` : "";
}
function readChitChats() {
  return api("POST", "/control/chitchats").then((found) => {
    chitChatsByShop = new Map(found.shops.map((s) => [s.shopId, s]));
    return found;
  });
}

/** The Sells filter: books answers (or none), products, services (takes bookings), one answer, or a Stripe category that doesn't fit. */
function sellsMatches(shop, wanted) {
  if (!wanted) return true;
  const sells = shop.sells ?? { books: true, answer: null, mismatch: false };
  if (wanted === "books") return sells.books;
  if (wanted === "goods") return !sells.books && !sells.services;
  if (wanted === "services") return sells.services === true;
  if (wanted === "mismatch") return sells.mismatch;
  return sells.answer === wanted;
}

function showShops() {
  const form = $("#shop-filters");
  let shown = filteredShopsList();
  if (form.chitchats.value && !chitChatsByShop) {
    readChitChats().then(showShops, (failure) => { status.textContent = `Couldn't read Chit Chats: ${failure.message}`; });
    return;
  }
  const from = shopsToList(typedFilters(form));
  const problems = from.filter((s) => s.health.level === "problem").length;
  const pictures = shopsView() === "grid";
  showSavedViews();
  showShopChips();
  showShopView();
  if (pictures) selectedShopIds.clear();
  refreshBulkBar(shown);
  $("#shop-count").textContent = shopsLoaded ? shopsLine(allShops.filter((s) => !s.testShop && !isGone(s))) : "";
  // The line under the table keeps what nothing else says (cards, Chit Chats, emails); the pictures only say what is hidden.
  const some = shown.length !== from.length && shown.length ? `Showing ${shown.length} of ${from.length}` : "";
  $("#summary").textContent = pictures ? some : `${some || plural(from.length, "shop")}${problems ? ` · ${problems} with a problem` : ""}${cardsCount(from)}${chitChatsCount()}${languageCount(from)}`;
  if (!shown.length) {
    const clear = from.length || form.q.value ? button("Show every shop", "secondary") : null;
    clear?.addEventListener("click", () => { form.reset(); activeSavedViewId = ""; showShops(); });
    fill($("#shops"), allShops.length || form.q.value ? emptyState("No shop matches", "Try fewer letters, or clear the filters.") : emptyState("No shops yet", "A shop shows here as soon as it is made."), clear ? el("div", { className: "cr-state-act" }, clear) : null);
    return;
  }
  const items = new Map(todayItems.filter((i) => i.shopId).map((item, i) => [item.shopId, { item, i }]));
  shown = sortShops(shown, form.sort.value, (shopId) => items.get(shopId)?.i ?? 999);
  if (pictures) {
    $("#shops").replaceChildren(renderShopGrid({ el, shops: shown, itemOf: (shopId) => items.get(shopId)?.item ?? null }));
    return;
  }
  // Mockup 1d: Shop, Plan, Billing, Health, Cost this month; Open and Act as appear on the row you point at (or tab to).
  $("#shops").replaceChildren(table({
    caption: "Shops",
    rows: shown,
    open: (shop) => openShop(shop),
    columns: [
      { header: "", render: (shop) => {
        const box = el("input", { type: "checkbox", className: "cr-row-check", checked: selectedShopIds.has(shop.shopId), ariaLabel: `Select ${shop.pressName ?? shop.shopId}` });
        box.addEventListener("change", () => {
          if (box.checked) selectedShopIds.add(shop.shopId);
          else selectedShopIds.delete(shop.shopId);
          refreshBulkBar(shown);
          $("#shops").dataset.selecting = String(selectedShopIds.size > 0);
        });
        return box;
      } },
      { header: "Shop", lead: true, render: (shop) => el("div", {},
        el("p", { className: "cr-title", textContent: shop.pressName ?? shop.shopId }),
        meta(shop.ownerEmail ?? shop.shopId, shop.testShop ? (shop.sells?.books === false ? "test shop · general" : "test shop · books") : null),
        tagPills(shopTags[shop.shopId]), riskPill(shop), leavingPill(shop), shop.sells?.mismatch ? pill("warning", "Stripe category doesn't match") : null) },
      { header: "Plan", render: (shop) => el("span", { textContent: PLAN_WORDS[shop.plan] ?? shop.plan ?? "?" }) },
      { header: "Billing", render: (shop) => (shop.billingStatus ? pill(BILLING_TONE[shop.billingStatus] ?? "neutral", BILLING_SHORT[shop.billingStatus] ?? BILLING_WORDS[shop.billingStatus] ?? shop.billingStatus) : el("span", { className: "rp-hint", textContent: shop.access ?? "none" })) },
      { header: "Health", render: (shop) => el("div", { className: "cr-health-cell", title: shop.health.reasons[0] ?? "" },
        el("span", { className: "cr-dot", dataset: { tone: { ok: "good", watch: "warn", problem: "bad" }[shop.health.level] }, ariaHidden: "true" }),
        el("span", { textContent: LEVEL[shop.health.level] }),
        shop.healthScore ? el("span", { className: "cr-mono cr-faint", textContent: `${shop.healthScore.score}` }) : null) },
      ...(shown.some((shop) => shop.costThisMonth) ? [{ header: "Cost this month", end: true, render: (shop) => costCell(shop.costThisMonth) }] : []),
      { header: "", end: true, render: (shop) => {
        const open = button("Open", "primary");
        open.addEventListener("click", () => openShop(shop));
        const act = button("Act as", "ghost", { disabled: shop.status !== "live" });
        act.setAttribute("aria-label", `Act as ${shop.pressName ?? shop.shopId}, looking only`);
        act.addEventListener("click", (event) => (shop.testShop ? null : actAsShop(shop, "view", event.currentTarget)));
        return el("div", { className: "cr-row-actions" }, open, shop.testShop ? testShopAdminButton(shop, "ghost", "Act as") : shop.accessActions?.visit ? act : null);
      } },
    ],
  }));
}
$("#shop-filters").addEventListener("input", showShops);
$("#shop-sort").name = "sort";
$("#shop-sort").append(...SORTS.map(([value, textContent]) => el("option", { value, textContent })));

// Pictures or a list: the one you used last, on this computer.
let shopsViewPicked = null;
const shopsView = () => (shopsViewPicked ??= remember("cr:shops-view") === "list" ? "list" : "grid");
function showShopView() {
  const host = $("#shop-view");
  if (!host.childElementCount) {
    host.append(...[["grid", "Pictures"], ["list", "List"]].map(([value, words]) => {
      const pick = el("button", { type: "button", title: words, ariaLabel: words, dataset: { view: value } }, icon(value));
      pick.addEventListener("click", () => { shopsViewPicked = value; remember("cr:shops-view", value); showShops(); });
      return pick;
    }));
  }
  for (const pick of host.children) pick.setAttribute("aria-pressed", String(pick.dataset.view === shopsView()));
}

// The Shops page's notes (selling without policies or tax, not selling, stopped connections) fold into one line,
// "3 things to look at on shops ▾", so the views, the search and the table come first (page budget: one notes line).
function paintShopNotes() {
  const n = document.querySelectorAll("#shop-notes .rp-alert").length;
  $("#shop-notes").hidden = !n;
  $("#shop-notes-words").textContent = `${plural(n, "thing")} to look at on shops`;
}
new MutationObserver(paintShopNotes).observe($("#shop-notes .cr-notes-body"), { childList: true, subtree: true });

// The quick filters above the list: shortcuts that set the full filters under "More filters".
const SHOP_CHIPS = [
  { id: "all", words: "All", set: {}, test: () => true },
  { id: "look", words: "Needs attention", set: { health: "attention" }, test: (s) => s.health.level !== "ok" || attentionShopIds.has(s.shopId) },
  { id: "trial", words: "Trials", set: { billing: "trialing" }, test: (s) => s.billingStatus === "trialing" },
  { id: "failing", words: "Payment failing", set: { billing: "past_due" }, test: (s) => s.billingStatus === "past_due" },
  { id: "leaving", words: "Closing", set: { leaving: "any" }, test: (s) => leavingMatches(s, "any") },
  { id: "test", words: "Test shops", set: { test: "test" }, test: (s) => s.testShop === true },
];
const FILTER_NAMES = ["health", "billing", "sells", "risk", "cards", "leaving", "chitchats", "test"];
function showShopChips() {
  const form = $("#shop-filters");
  const current = FILTER_NAMES.filter((name) => form[name].value);
  fill($("#shop-chips"), ...SHOP_CHIPS.map((chip) => {
    const keys = Object.keys(chip.set);
    const on = current.length === keys.length && keys.every((k) => form[k].value === chip.set[k]);
    const b = el("button", { type: "button", className: "cr-chip-btn", dataset: { chip: chip.id, ...(chip.tone ? { tone: chip.tone } : {}) }, ariaPressed: String(on) },
      chip.words, el("span", { className: "cr-chip-n", textContent: String(shopsToList(chip.set).filter(chip.test).length) }));
    b.addEventListener("click", () => {
      for (const name of FILTER_NAMES) form[name].value = chip.set[name] ?? "";
      showShops();
    });
    return b;
  }));
  // "Filters: Sells, Cards ▾": the filters set beyond the view picked, by name.
  const chipKeys = SHOP_CHIPS.find((c) => { const k = Object.keys(c.set); return current.length === k.length && k.every((n) => form[n].value === c.set[n]); })?.set ?? {};
  const extra = current.filter((name) => !(name in chipKeys)).map((name) => form[name].closest(".rp-field")?.querySelector(".rp-label")?.textContent ?? name);
  const picked = SHOP_CHIPS.find((c) => c.id !== "all" && Object.keys(c.set).length === Object.keys(chipKeys).length && Object.keys(c.set).every((k) => chipKeys[k] === c.set[k]));
  fill($("#more-filters-btn"), extra.length ? `Filters: ${extra.join(", ")}` : picked ? picked.words : "Filters", icon("down", 18));
  $("#more-filters-btn").dataset.on = String(extra.length > 0 || Boolean(picked));
}
$("#more-filters-btn").addEventListener("click", () => {
  const box = $("#more-filters");
  box.hidden = !box.hidden;
  $("#more-filters-btn").setAttribute("aria-expanded", String(!box.hidden));
  showShopChips();
});
$("#shop-filters").addEventListener("submit", (event) => event.preventDefault());

// ── One shop's record (plan 9.3) and its per-order fee (plan 9.6). ──
// Short billing words for the Shops table's pills (mockup 1d); the record keeps the long ones.
const BILLING_SHORT = { trialing: "Trial", active: "Paying", past_due: "Payment failing", paused: "Paused", unpaid: "Paused", incomplete: "Waiting", canceled: "Ended", incomplete_expired: "Ended" };
const BILLING_WORDS = { trialing: "free trial", active: "paying", past_due: "payment failing, being retried", paused: "paused", unpaid: "paused, unpaid", incomplete: "waiting for a first payment", canceled: "ended", incomplete_expired: "ended" };
const percent = (basisPoints) => `${basisPoints / 100}%`;
const dateOnly = (at) => (at ? new Date(at).toLocaleDateString(undefined, { dateStyle: "medium" }) : "");
// A calendar day kept as "2026-12-04" reads "Dec 4, 2026", on that day wherever the reader is (not UTC midnight).
const dayOnly = (day) => (/^\d{4}-\d{2}-\d{2}$/.test(day ?? "") ? dateOnly(`${day}T12:00:00`) : /^\d{4}-\d{2}-\d{2}T/.test(day ?? "") ? dateOnly(day) : day ?? "");

function feeForm(record) {
  const form = el("form", { className: "cr-form" },
    el("p", { className: "rp-hint", textContent: `Fee on each order now: ${percent(record.fee.basisPoints)}, ${record.fee.refunded ? "given back with a refund" : "kept on a refund"}. The platform's normal fee: ${percent(record.fee.defaults.basisPoints)}.${record.fee.next ? ` Changing to ${percent(record.fee.next.basisPoints)} on ${dateOnly(record.fee.next.from)} (the press was emailed).` : ""}` }),
    el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "New fee on each order (%)" }), el("input", { className: "rp-input", type: "number", name: "percent", min: "0", max: "100", step: "0.01", required: true, value: String((record.fee.next ?? record.fee).basisPoints / 100), inputMode: "decimal" })),
    el("label", { className: "rp-check" }, el("input", { type: "checkbox", name: "refunded", checked: (record.fee.next ?? record.fee).refunded }), "Give the fee back when an order is refunded"),
    el("p", { className: "rp-hint", textContent: "The press is emailed now and the new fee starts in 30 days. Setting today's fee again cancels a change that hasn't started." }),
    el("div", {}, el("button", { type: "submit", className: "rp-btn rp-btn-secondary", textContent: "Change the fee" })));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = form.querySelector("button");
    submit.disabled = true;
    try {
      const done = await api("POST", "/control/fee", { shopId: record.shopId, basisPoints: Math.round(Number(form.percent.value) * 100), refunded: form.refunded.checked });
      status.textContent = !done.changed ? "That's already the fee, so nothing changed."
        : done.cancelled ? `${record.pressName}: the waiting fee change is cancelled.`
          : `${record.pressName}: emailed. The new fee starts on ${dateOnly(done.next.from)}.`;
      form.replaceWith(feeForm(await api("POST", "/control/shop", { shopId: record.shopId })));
    } catch (failure) {
      status.textContent = failure.message;
      submit.disabled = false;
    }
  });
  return form;
}

// The shop's own clock: its day, sale and release dates, the end day of its codes and its morning emails.
/** The zones the control room offers: this browser's list, with the shop's own and the usual North American ones. */
function timeZoneChoices(current) {
  const usual = ["America/St_Johns", "America/Halifax", "America/Toronto", "America/New_York", "America/Chicago", "America/Winnipeg", "America/Regina", "America/Denver", "America/Edmonton", "America/Phoenix", "America/Los_Angeles", "America/Vancouver", "America/Anchorage", "Pacific/Honolulu"];
  let all = [];
  try { all = Intl.supportedValuesOf("timeZone"); } catch { all = []; }
  return [...new Set([current, ...usual, ...all])].filter(Boolean);
}
function timeZoneForm(record) {
  const zone = el("select", { className: "rp-input", name: "timeZone" }, ...timeZoneChoices(record.timeZone).map((z) => el("option", { value: z, textContent: z.replace(/_/g, " "), selected: z === record.timeZone })));
  const form = el("form", { className: "cr-form" },
    el("p", { className: "rp-hint", textContent: `The shop's clock now: ${record.timeZone.replace(/_/g, " ")}. Its day, its sale and release dates, the last day of its codes and its morning emails follow it.` }),
    el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Time zone" }), zone),
    el("p", { className: "rp-hint", textContent: "Pages already open pick it up when the press next opens them." }),
    el("div", {}, el("button", { type: "submit", className: "rp-btn rp-btn-secondary", textContent: "Change the time zone" })));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = form.querySelector("button");
    submit.disabled = true;
    try {
      const done = await api("POST", "/control/time-zone", { shopId: record.shopId, timeZone: form.timeZone.value });
      status.textContent = done.changed ? `${record.pressName} now runs on ${done.to.replace(/_/g, " ")} time.` : "That's already the shop's time zone, so nothing changed.";
      form.replaceWith(timeZoneForm(await api("POST", "/control/shop", { shopId: record.shopId })));
    } catch (failure) {
      status.textContent = failure.message;
      submit.disabled = false;
    }
  });
  return form;
}

// Closing a shop (6.8): where it is, and the dates the press was told.
const CLOSING_WORDS = { paused: "paused", closed: "closed, download open", deleted: "deleted", reopening: "opening again" };
function closingView(closing) {
  if (!closing) return [];
  const dates = [
    closing.closedAt && `closed ${dateOnly(closing.closedAt)}`,
    closing.downloadUntil && `download until ${dateOnly(closing.downloadUntil)}`,
    closing.deleteAfter && `removal review after ${dateOnly(closing.deleteAfter)}`,
    closing.warned30At && "30-day warning sent",
    closing.warned7At && "7-day warning sent",
    closing.problem && `problem: ${closing.problem}`,
  ].filter(Boolean);
  return [el("h3", { className: "cr-section", textContent: "Closing" }), el("p", { textContent: `${CLOSING_WORDS[closing.stage] ?? closing.stage}${dates.length ? ` · ${dates.join(" · ")}` : ""}` })];
}

// The shop's Google steps (6.20, google/status.js), each with Run again when it failed or waits.
const GOOGLE_STATE = { done: "done", failed: "failed", waiting: "waiting" };
const GOOGLE_TONE = { done: "success", failed: "danger", waiting: "warning" };
function googleView(record) {
  const google = record.google;
  if (!google) return el("p", { className: "rp-hint", textContent: "Not connected to Google." });
  const list = el("ul", { className: "cr-steps" }, ...google.steps.map((step) => {
    const item = el("li", {}, `${step.step} `, pill(GOOGLE_TONE[step.state] ?? "neutral", GOOGLE_STATE[step.state] ?? step.state), step.detail ? ` ${step.detail} ` : " ");
    if (step.canRunAgain) {
      const again = button("Run again", "secondary");
      again.addEventListener("click", async () => {
        again.disabled = true;
        try {
          const { outcome } = await api("POST", "/control/google-run-again", { shopId: record.shopId, step: step.step });
          status.textContent = `${record.pressName}: ${step.step} ${GOOGLE_STATE[outcome.state] ?? outcome.state}.`;
          list.closest(".record")?.replaceWith(recordView(await api("POST", "/control/shop", { shopId: record.shopId }), "setup"));
        } catch (failure) {
          status.textContent = failure.message;
          again.disabled = false;
        }
      });
      item.append(again);
    }
    return item;
  }));
  return el("div", { className: "cr-list" },
    el("p", { className: "rp-hint", textContent: `${google.stage}${google.accountEmail ? ` as ${google.accountEmail}` : ""}${google.connectedAt ? ` since ${dateOnly(google.connectedAt)}` : ""}.${google.readsSheets === true ? " Can bring products in from a Google Sheet." : google.readsSheets === false ? " Didn't allow reading Google Sheets." : ""}` }),
    google.steps.length ? list : el("p", { className: "rp-hint", textContent: "No Google steps yet." }),
    // A sign-in turned away for using another Google account (one account runs the whole shop).
    google.refusedSignIn ? el("p", { className: "rp-hint", textContent: `Turned away a sign-in with ${google.refusedSignIn.triedEmail ?? "another Google account"} on ${dateOnly(google.refusedSignIn.at)}${google.refusedSignIn.times > 1 ? ` (${google.refusedSignIn.times} tries so far)` : ""}. The press has to sign in with ${google.accountEmail ?? "the connected account"}.` }) : null,
    // Extras the press switched off in Settings › Google (#385): they stopped at once; what they made stays the press's.
    stoppedExtras(google.parts),
    stockSheetLine(record.connections?.google?.sheet));
}

// The stockroom's Google Sheet in the press's Drive (#402): when it was last written, flagged after two days.
const SHEET_STALE_MS = 2 * 24 * 60 * 60 * 1000;
function stockSheetLine(sheet) {
  if (!sheet?.url) return null;
  const written = Date.parse(sheet.writtenAt ?? "");
  const stale = !Number.isFinite(written) || Date.now() - written > SHEET_STALE_MS;
  return el("p", { className: "rp-hint" }, `Google Sheet: ${Number.isFinite(written) ? `last sent ${when(sheet.writtenAt)}` : "never sent"}${sheet.rows ? `, ${plural(sheet.rows, "stock row")}` : ""} `,
    stale ? pill("warning", "over 2 days old") : null);
}

const GOOGLE_PART_WORDS = { analytics: "Analytics", searchConsole: "Search Console", merchantCenter: "Google Shopping", domain: "Domains", email: "Gmail sending", drive: "Drive", youtube: "YouTube", calendar: "Calendar", businessProfile: "Business Profile", ads: "Ads" };
function stoppedExtras(parts = {}) {
  const stopped = Object.entries(parts ?? {}).filter(([, part]) => part?.stoppedAt).sort(([, a], [, b]) => (a.stoppedAt < b.stoppedAt ? 1 : -1));
  if (!stopped.length) return null;
  return el("p", { className: "rp-hint", textContent: `Switched off by the press: ${stopped.map(([name, part]) => `${GOOGLE_PART_WORDS[name] ?? name} (${dateOnly(part.stoppedAt)})`).join(", ")}.` });
}

// One web address in the record: free or own, its state, and where an old one sends visitors (#381).
const ADDRESS_STATE = { live: "working", connecting: "connecting", waiting_dns: "waiting for its records", securing: "getting its padlock", conflict: "clashes with another site", missing: "not set up at Google", failed: "failed" };
function addressWords(d) {
  const parts = [d.free ? (d.former ? "old free address" : "free address") : null, d.brokeAt ? "stopped opening the shop" : ADDRESS_STATE[d.state] ?? d.state,
    d.redirectTo ? `sends visitors to ${d.redirectTo}` : null, d.expiresAt ? `paid up until ${dateOnly(d.expiresAt)}` : null];
  return `${d.name} (${parts.filter(Boolean).join(", ")})`;
}

/** The language of the platform's emails to a press (the record's `emailLanguage`). */
const EMAIL_LANGUAGE_WORDS = { fr: "in French", "fr+en": "in French, then English (billing address in Quebec)", en: "in English" };

/** The press's sample email (the record's `emailSample`): the trial-ending email, as it would get it. Nothing is sent. */
function emailSampleView(sample) {
  if (!sample?.subject) return [];
  return [el("details", { className: "cr-sample" },
    el("summary", { textContent: `See a sample email, ${EMAIL_LANGUAGE_WORDS[sample.language] ?? "as this press gets it"}` }),
    el("p", { className: "rp-hint", textContent: "The reminder a few days before the trial ends, with this press's plan, price and day. Nothing is sent." }),
    el("p", {}, el("strong", { textContent: "Subject: " }), sample.subject),
    el("pre", { style: "white-space: pre-wrap; font: inherit; margin: 0", textContent: sample.text }))];
}

// The shop's platform bills (what Colophon charged it), read when the record opens, each with Stripe's PDF.
const BILL_WORDS = { paid: ["success", "paid"], open: ["warning", "waiting for payment"], void: ["neutral", "cancelled"], uncollectible: ["danger", "not paid"] };
function billsView(shopId) {
  const slot = el("div", { dataset: { shopBills: shopId } }, el("p", { className: "rp-hint", textContent: "Reading bills…" }));
  const rows = el("ul", { className: "cr-steps" });
  const load = async (after) => {
    try {
      const page = await api("POST", "/control/shop-bills", { shopId, ...(after ? { after } : {}) });
      if (!after && !page.invoices.length) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: "No bills yet." }));
      if (!after) slot.replaceChildren(rows);
      rows.append(...page.invoices.map((bill) => {
        const [tone, word] = BILL_WORDS[bill.status] ?? ["neutral", bill.status];
        const link = bill.pdfUrl || bill.pageUrl;
        return el("li", {}, `${dateOnly(bill.date)} · ${bill.number || "no number"} · ${bill.amount}${bill.tax ? ` (incl. ${bill.tax} tax)` : ""} `, pill(tone, word),
          link ? el("a", { href: link, target: "_blank", rel: "noopener noreferrer", textContent: bill.pdfUrl ? " PDF" : " View", style: "margin-left: 8px" }) : null);
      }));
      slot.querySelector("[data-older]")?.remove();
      if (page.more && page.after) {
        const older = el("button", { type: "button", className: "rp-btn rp-btn-secondary rp-btn-sm", textContent: "Show older bills", dataset: { older: "" } });
        older.addEventListener("click", () => { older.disabled = true; void load(page.after); });
        slot.append(older);
      }
    } catch (failure) {
      slot.querySelector("[data-older]")?.remove();
      slot.append(el("p", { className: "rp-hint", role: "alert", textContent: failure.message }));
    }
  };
  void load(null);
  return slot;
}

/** How the shop was made: one line when every step went through, the list when one stopped. */
function setupSteps(steps) {
  const list = el("ol", { className: "cr-steps" }, ...steps.map((step) => el("li", {}, `${step.name ?? `Step ${step.step}`} `, step.ok ? pill("success", "done") : pill("danger", `stopped: ${step.error}`))));
  return el("details", { className: "cr-fold", open: steps.some((step) => !step.ok) },
    el("summary", { textContent: steps.every((step) => step.ok) ? `All ${steps.length} steps done` : `${steps.filter((step) => step.ok).length} of ${steps.length} steps done` }), list);
}

/** "Blog: 2 posts showing" lines as a list of names and answers. Lines without a name stay as they are. */
function factLines(...lines) {
  const facts = el("dl", { className: "cr-facts" });
  const rest = [];
  for (const line of lines.filter(Boolean)) {
    const found = line.matches("p.rp-hint") ? /^([^:.]{3,48}): (.+)$/s.exec(line.textContent) : null;
    if (found) facts.append(el("dt", { textContent: found[1] }), el("dd", { textContent: found[2][0].toUpperCase() + found[2].slice(1) }));
    else rest.push(line);
  }
  return [...rest.filter((node) => node.matches("p")), facts, ...rest.filter((node) => !node.matches("p"))];
}

/** One tab's share of a shop's record: "money", "setup" or "people". Each section of it is a tile. */
function recordView(record, part) {
  const billing = record.billing;
  const connections = record.connections;
  const factsOf = (rows) => { const shown = rows.filter(([, value]) => value); return shown.length ? el("dl", { className: "cr-facts" }, ...shown.flatMap(([label, value]) => [el("dt", { textContent: label }), el("dd", { textContent: value })])) : null; };
  const heading = (words) => el("h3", { className: "cr-section", textContent: words });
  const parts = {
    money: () => ["Its plan",
      factsOf([
        ["Plan", billing ? `${PLAN_WORDS[billing.plan ?? record.plan] ?? record.plan}, ${BILLING_WORDS[billing.status] ?? billing.status}${billing.currency ? `, billed in ${billing.currency}` : ""}` : PLAN_WORDS[record.plan] ?? record.plan],
        ["Trial ends", billing?.trialEnd ? dateOnly(billing.trialEnd) : ""],
        ["Next payment", billing?.currentPeriodEnd ? `${dateOnly(billing.currentPeriodEnd)}${billing.cancelAtPeriodEnd ? ", then it ends" : ""}` : ""],
        ["Card", billing ? (billing.hasCard ? "On file" : "Not added yet") : ""],
        ["Takes cards with", connections.payments ? `${CARD_WORDS[connections.payments.provider] ?? connections.payments.provider ?? "?"}${connections.payments.connected ? "" : ", not connected yet"}${connections.payments.payouts ? `, payouts ${connections.payments.payouts}` : ""}` : "Not set up yet"],
        // The bank feed add-on (beta, services/bankfeed): shown once the shop has ever added it.
        ["Bank feed add-on", connections.bankFeed ? (connections.bankFeed.on ? `On since ${dateOnly(connections.bankFeed.since)}, ${connections.bankFeed.banks.length ? connections.bankFeed.banks.join(", ") : "no bank connected yet"}` : `Off${connections.bankFeed.offAt ? ` since ${dateOnly(connections.bankFeed.offAt)}` : ""}, banks disconnected`) : ""],
      ]),
      record.paymentReviewAvailable ? paymentReviewPanel(record) : null,
      ...(record.billing ? [heading("Bills"), billsView(record.shopId)] : []),
      heading("Fee on each order"), feeForm(record)],
    setup: () => ["How it’s set up",
      factsOf([
        ["Sells", record.sells?.line ?? ""],
        ["Where", [record.region?.country, record.region?.currency].filter(Boolean).join(", ")],
        ["Web address", Array.isArray(connections.domains) && connections.domains.length ? connections.domains.map(addressWords).join(", ") : record.siteUrl ? hostOf(record.siteUrl) : "Its free address"],
        ["Our emails to it", EMAIL_LANGUAGE_WORDS[record.emailLanguage] ?? ""],
        // Receipts by email (beta, services/receipts): shown once the shop has ever set it up.
        ["Receipts by email", connections.receipts ? (connections.receipts.on ? `On since ${dateOnly(connections.receipts.since)}${connections.receipts.today ? `, ${plural(connections.receipts.today, "email")} read today` : ""}` : "Turned off by the shop") : ""],
        ["Version", record.version ?? "None yet"],
      ]),
      ...(record.region?.warnings ?? []).map((textContent) => el("p", { className: "cr-warning", textContent })),
      ...emailSampleView(record.emailSample),
      ...closingView(record.closing),
      heading("Setup steps"),
      record.setup.length ? setupSteps(record.setup) : el("p", { className: "rp-hint", textContent: "No setup steps yet." }),
      heading("Google"), googleView(record),
      heading("Time zone"), timeZoneForm(record),
      ...deliveryView(record.delivery)],
    people: () => ["The owner",
      factsOf([
        ["Email", record.ownerEmail],
        ["Joined", dateOnly(record.createdAt)],
        // Colophon's terms (legal protection plan part 4): agreed to the words in force now, and the opening promise.
        ["Terms", termsFact(record.agreement)],
        // The weekly seller check (protection.js): only shown when the website is missing something.
        ["Who sells", record.sellerCheck?.missing?.length ? `The website doesn't give its ${record.sellerCheck.words} (checked ${dateOnly(record.sellerCheck.at)})` : ""],
      ]),
      ...renderProof({ el, history, when, agreement: record.agreement, changes: record.changes, bannedScan: record.bannedScan, onClear: async (key, button) => {
        button.disabled = true;
        try {
          await api("POST", "/control/banned-clear", { shopId: record.shopId, key });
          button.closest(".record")?.replaceWith(recordView(await api("POST", "/control/shop", { shopId: record.shopId }), part));
        } catch (failure) {
          button.disabled = false;
          status.textContent = failure.message;
        }
      } }),
      heading("What you did here"),
      record.history.length ? history(record.history.map((e) => `${when(e.at)} · ${e.by ?? "the platform"} ${ACTIVITY_WORDS[e.what] ?? e.what}${e.detail?.reason ? ` (${e.detail.reason})` : ""}`)) : el("p", { className: "rp-hint", textContent: "Nothing yet." })],
  };
  const [lead, ...nodes] = parts[part]();
  return el("div", { className: "record cr-shop-stack" }, ...tilesFrom({ el }, nodes, lead));
}

// ── Today (plan 9.2): the numbers, then what needs you, each linking to its page. ──
const money = (cents, currency) => ["CAD", "USD"].includes(currency)
  ? (cents < 0 ? "-" : "") + (currency === "USD" ? "US$" : "CA$") + (Math.abs(cents) / 100).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  : new Intl.NumberFormat("en", { style: "currency", currency }).format(cents / 100);

// Your test shops (plan 9.10; two since 12 November 2026): the book shop and the general shop, only for you. Their
// storefronts are behind the pause page. Each tile opens its shop and admin and puts its sample products back.
let testLabShops = [];
async function loadTestShop() {
  const { testShops = [], scenarios = [] } = await api("GET", "/control/test-shop");
  const box = $("#test-shop");
  if (!testShops.length) {
    box.replaceChildren(emptyState("Your test shops aren't made yet.", "Until they are, run the demo on your computer to try everything."));
    todayExtras.update = null;
    renderToday();
    return;
  }
  const lastUpdate = testShops[0].lastUpdate;
  todayExtras.update = lastUpdate && !lastUpdate.ok ? { kind: "update", words: `Last update to shops failed: ${lastUpdate.version ?? "the newest update"} didn't pass on the test shops`, go: "#jobs" } : null;
  testLabShops = testShops;
  renderToday();
  $("#test-lab-reset-all").hidden = !testShops.some((shop) => shop.status === "live");
  fill(box,
    ...renderTestLabBanners({ shops: testShops, el }),
    el("div", { className: "cr-test-shops" }, ...testShops.map((shop) => testShopTile(shop, scenarios))));
  paintUpdates(lastUpdate);
}

/** Health & jobs: a stopped update as a banner at the top (mockup 1i), and the Updates to shops card under the jobs. */
async function paintUpdates(lastUpdate) {
  const banner = $("#release-banner");
  if (banner) {
    banner.replaceChildren(lastUpdate && !lastUpdate.ok ? el("div", { className: "cr-banner cr-release-stop", role: "status" },
      el("div", { className: "cr-grow" },
        el("p", { className: "cr-banner-title", textContent: `Update ${lastUpdate.version ?? ""} stopped at the test shops`.replace("  ", " ") }),
        el("p", { className: "cr-banner-words", textContent: [lastUpdate.error, lastUpdate.at ? when(lastUpdate.at) : null, "real shops weren't touched"].filter(Boolean).join(" · ") })),
      outLink(UPDATE_RUNS, "See what happened", "primary")) : "");
  }
  const card = $("#updates-to-shops");
  if (!card) return;
  const updates = await updatesRow(lastUpdate);
  card.replaceChildren(...(updates ? [el("div", { className: "rp-card cr-test-updates" }, updates)] : []));
}

// "Reset all sample data": every live test shop's sample products back as they started, after one yes.
$("#test-lab-reset-all")?.addEventListener("click", async (event) => {
  const live = testLabShops.filter((shop) => shop.status === "live");
  if (!live.length) return;
  if (!(await askYes(`Put the sample products of all ${live.length} test shops back as they started? Their orders and settings stay as they are.`, { yes: "Reset all sample data" }))) return;
  const control = event.currentTarget;
  control.disabled = true;
  try {
    for (const shop of live) await api("POST", "/control/test-shop/reset", { shopId: shop.shopId });
    status.textContent = "Every test shop's sample products are back as they started.";
  } catch (failure) {
    status.textContent = failure.message;
  }
  control.disabled = false;
  await loadTestShop();
});

function showEmailPreviewsDialog(shop, emails) {
  const dialog = el("dialog", { className: "rp-dialog", style: "max-width: 680px; width: 92vw; border-radius: 12px; border: 1px solid var(--rp-divider); padding: 20px;" });
  const close = button("Close", "secondary");
  close.addEventListener("click", () => { dialog.close(); dialog.remove(); });
  dialog.append(
    el("div", { className: "cr-row", style: "margin-bottom: 12px" },
      el("h3", { className: "cr-title cr-grow", textContent: `Emails ${shop.pressName} would receive` }),
      close),
    el("div", { style: "display: grid; gap: 12px; max-height: 70vh; overflow: auto;" },
      ...emails.map((mail) => el("div", { style: "border: 1px solid var(--rp-divider); border-radius: 8px; padding: 12px;" },
        el("div", { className: "cr-row", style: "margin-bottom: 4px" },
          el("strong", { className: "cr-grow", textContent: mail.subject }),
          pill("info", mail.timing)),
        el("p", { className: "rp-hint", textContent: `To: ${mail.to} · ${mail.previewText}`, style: "margin: 0 0 8px" }),
        ...mail.bodyLines.map((line) => el("p", { textContent: line, style: "margin: 0 0 6px; font-size: 0.92rem;" })),
        el("p", { className: "rp-hint", textContent: `Button: ${mail.ctaLabel}`, style: "margin: 6px 0 0" })))),
  );
  document.body.append(dialog);
  dialog.showModal();
}

/** One test shop's tile: delegates to modular Test Lab renderer. */
function testShopTile(shop, scenarios = []) {
  return renderTestLabTile({
    shop,
    scenarios,
    el,
    button,
    pill,
    outLink,
    testShopAdminButton,
    askYes,
    onSwitchScenario: async (target, scenarioId, options) => {
      try {
        const res = await api("POST", "/control/test-shop/scenario", { shopId: target.shopId, scenario: scenarioId, options });
        status.textContent = `${target.pressName} updated (${res.label}).`;
        await loadTestShop();
      } catch (failure) {
        status.textContent = failure.message;
      }
    },
    onPreviewEmails: async (target) => {
      try {
        const { emails = [] } = await api("POST", "/control/test-shop/emails", { shopId: target.shopId });
        showEmailPreviewsDialog(target, emails);
      } catch (failure) {
        status.textContent = failure.message;
      }
    },
    onPreviewSignup: async (target) => {
      try {
        const { previewUrl } = await api("POST", "/control/test-shop/signup-preview", { shopId: target.shopId });
        if (previewUrl) window.open(previewUrl, "_blank", "noopener");
        status.textContent = `${target.pressName} reset to Day-1 mode for sign-up preview.`;
        await loadTestShop();
      } catch (failure) {
        status.textContent = failure.message;
      }
    },
    onReset: async (target) => {
      try {
        await api("POST", "/control/test-shop/reset", { shopId: target.shopId });
        status.textContent = `${target.pressName}'s sample products are back as they started.`;
        await loadTestShop();
      } catch (failure) {
        status.textContent = failure.message;
      }
    },
  });
}

// Updates to shops (docs/updating.md), on Today: running or paused, the pause button, and the one button on GitHub that
// sends what the test shop runs on to real shops. The run book page keeps the same switch.
const SEND_TO_SHOPS = "https://github.com/lyricalmyricalbooks/LMB-PLATFORM/actions/workflows/send-to-shops.yml";
const UPDATE_RUNS = "https://github.com/lyricalmyricalbooks/LMB-PLATFORM/actions/workflows/update-test-shop.yml";
function pauseEvidence(pause) {
  if (!pause?.automatic) return null;
  const review = pause.review;
  return el("div", { className: "rp-stack" },
    el("strong", { textContent: "Original checks for " + pause.version }),
    ...(review?.shops || []).map(shop => el("div", { className: "rp-hint" },
      el("strong", { textContent: shop.shopId + " · " + (shop.version || "Version unavailable") }),
      el("p", { textContent: shop.checks.map(c => c.name + " — " + c.status).join(", ") }),
      el("small", { textContent: shop.checkedAt ? "Last check " + new Date(shop.checkedAt).toLocaleString() : "No recent check" }))),
    review && review.total > review.shops.length ? el("p", { textContent: "Showing the first 20 of " + review.total + " affected shops." }) : null,
    el("p", { className: "rp-hint", textContent: "Review shop health before resuming. Missing checks and checks older than 30 minutes need verification. After resuming, run Update the test shop again." }),
    outLink(UPDATE_RUNS, "Open test shop updates", "secondary"));
}

async function updatesRow(lastUpdate = null) {
  let state;
  try {
    state = await api("GET", "/control/emergency");
  } catch {
    return null;
  }
  const paused = state.releasesPaused;
  // The newest update didn't go through: real shops can't get it until the next merge passes (docs/updating.md).
  const failed = lastUpdate && !lastUpdate.ok;
  const checked = testLabShops.length > 0 && testLabShops.every(shop => shop.checkout?.ready === true && shop.checkout.version === lastUpdate?.version);
  const failedWords = failed
    ? `${lastUpdate.version ?? "The newest update"}${lastUpdate.at ? `, ${new Date(lastUpdate.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` : ""}: ${lastUpdate.error}`
    : "";
  const flip = button(paused ? "Resume updates" : "Pause updates", paused ? "primary" : "danger");
  flip.addEventListener("click", async () => {
    if (!paused && !(await askYes("Stop every update to shops? One already running stops before its next step.", { yes: "Pause updates", danger: true }))) return;
    flip.disabled = true;
    try {
      await api("POST", paused ? "/control/emergency/resume-releases" : "/control/emergency/pause-releases", {});
      status.textContent = paused ? "Updates can go out again." : "Updates are paused.";
      await loadTestShop();
    } catch (failure) {
      status.textContent = failure.message;
      flip.disabled = false;
    }
  });
  return el("div", { className: "rp-card-body", style: "padding-top: 20px" },
    el("div", { className: "cr-row" }, el("h3", { className: "cr-title cr-grow", textContent: "Updates to shops" }), paused ? pill("warning", "Paused") : pill("success", "Running")),
    el("p", { className: "rp-hint", textContent: paused ? `Paused by ${paused.by}${paused.reason ? `: ${paused.reason}` : "."}` : "Each update goes to the test shops first. Send it to real shops after all checks pass." }),
    pauseEvidence(paused),
    failed ? el("div", { className: "cr-row" }, pill("danger", "Last update failed"), el("p", { className: "rp-hint cr-grow", textContent: failedWords })) : null,
    checked ? null : el("p", { className: "rp-hint", textContent: "Verify a test purchase and refund on every test shop before sending this update." }),
    el("div", { className: "cr-actions" }, paused || failed || !checked ? null : outLink(SEND_TO_SHOPS, "Send the update to shops", "secondary"), failed ? outLink(UPDATE_RUNS, "See what happened", "ghost") : null, flip));
}

// ── Launch: the keys and switches presses need, then the whole sign-up tried as a press. ──
const outLink = (href, words, variant = "secondary") => el("a", { href, target: "_blank", rel: "noopener", className: `rp-btn rp-btn-${variant} rp-btn-sm`, textContent: words });

/**
 * "Open admin" on one of the platform's own test shops: the control room signs you in to it as its owner (POST
 * /control/test-shop/open) and opens it in a new tab, so there is no Google sign-in on the shop. The tab opens at the
 * click (pop-up blockers allow that) and is sent on once the sign-in is made; a refusal closes it and says why.
 */
function testShopAdminButton(shop, variant = "secondary", words = "Open admin") {
  const open = button(words, variant, { disabled: shop.status !== "live" });
  open.setAttribute("aria-label", `Open admin, signed in: ${shop.pressName}`);
  open.addEventListener("click", async () => {
    open.disabled = true;
    const tab = window.open("", "_blank");
    try {
      const { url } = await api("POST", "/control/test-shop/open", { shopId: shop.shopId });
      if (tab && !tab.closed) {
        tab.opener = null;
        tab.location.replace(url);
      } else {
        window.open(url, "_blank", "noopener");
      }
      status.textContent = `${shop.pressName}'s admin opened in a new tab, signed in as its owner.`;
    } catch (failure) {
      tab?.close();
      status.textContent = failure.message;
    }
    open.disabled = shop.status !== "live";
  });
  return open;
}

let launchState = null;
async function loadLaunch() {
  const checks = $("#launch-checks");
  let launch;
  let testShops = [];
  let google = null;
  try {
    launch = await api("GET", "/control/launch");
    testShops = (await api("GET", "/control/test-shop").catch(() => ({ testShops: [] }))).testShops ?? [];
    google = await api("GET", "/control/google-ready").catch(() => null);
  } catch (failure) {
    checks.replaceChildren(emptyState("The launch list didn't load", failure.message));
    return;
  }
  const { ready, total, missing } = launchSummary(launch, testShops);
  launchState = { launch, testShops };
  renderToday();
  setBadge("launch", missing);
  fill($("#launch-summary"), pill(missing ? "warning" : "success", missing ? `${ready} of ${total} done` : "Ready to open"));
  toolChip("launch", missing ? `${ready} of ${total} done` : "Ready to open", missing ? "apricot" : "mint");

  const { required, extras, next } = launchSteps(launch, testShops);
  const number = new Map(required.map((step, i) => [step.id, i + 1]));
  const todo = required.filter((step) => !step.done && step !== next);
  const done = required.filter((step) => step.done);
  const coverage = journeyReport(launch);
  const exportCases = button("Download journey evidence CSV", "secondary");
  exportCases.addEventListener("click", () => downloadCsv("colophon-journeys.csv",
    ["Project", "Revision", "Mode", "Journey", "Reference", "Verified", "Testers", "Independent", "Within one hour"],
    coverage.rows.map(({ id, evidence }) => [launch.project ?? "", launch.revision ?? "", launch.mode, id, evidence?.reference ?? "",
      evidence?.verifiedAt ?? "", evidence?.testers ?? "", evidence?.independent ?? "", evidence?.withinHour ?? ""])));
  const report = launchChecks(launch, testShops);
  launch.canOpen = report.every(check => check.id === "signup" || check.ready);
  const groups = [...new Set(report.map(check => check.group))];
  fill(checks,
    el("p", { className: "rp-hint", textContent: [launch.project, launch.revision, launch.mode, launch.checkedAt].filter(Boolean).join(" · ") }),
    el("details", { className: "cr-step" },
      el("summary", { className: "cr-step-words", textContent: "Customer and owner journeys · " + coverage.passed + " of 12 verified" }),
      el("p", { className: "cr-step-body", textContent: coverage.testers + " testers · " + coverage.independent + " reached the dashboard independently · " + coverage.withinHour + " completed a test sale or booking within an hour" }),
      ...coverage.rows.map(({ id, evidence }) => el("p", { className: "cr-step-body", textContent: id + " · " + (evidence
        ? [evidence.reference, evidence.verifiedAt, evidence.testers + " tested", evidence.independent + " independent", evidence.withinHour + " within an hour"].join(" · ")
        : "Awaiting a verified session") })),
      exportCases),
    ...groups.map(group => {
      const rows = report.filter(check => check.group === group);
      const count = rows.filter(row => row.ready).length;
      return el("details", { className: "cr-step", open: count < rows.length },
        el("summary", { className: "cr-step-words", textContent: group + " · " + count + " of " + rows.length }),
        ...rows.map(row => {
          const review = launch.reviews?.[row.id];
          const proof = review ? review.reference + " · " + review.verifiedAt : "Configuration checked " + (launch.checkedAt ?? "just now");
          return el("p", { className: "cr-step-body", textContent: row.label + " — " + (row.ready ? row.proof || proof : row.action) });
        }));
    }),
    el("div", { className: "cr-progress", role: "progressbar", ariaValueMin: "0", ariaValueMax: String(total), ariaValueNow: String(ready), ariaLabel: `${ready} of ${total} steps done` },
      el("span", { style: `width: ${Math.round((ready / total) * 100)}%` })),
    next ? nextStepTile(next, number.get(next.id), total, launch) : el("div", { className: "cr-next", dataset: { done: "" } },
      el("p", { className: "cr-cap", textContent: "Setup complete" }), el("h2", { className: "cr-next-title", textContent: missing ? "Review outstanding launch checks" : "Launch checks passed" }),
      el("p", { className: "cr-next-why", textContent: "Try the sign-up as a shop below before you tell anyone." })),
    todo.length ? el("div", { className: "cr-todo-group" }, el("p", { className: "cr-cap", textContent: "After that" }),
      ...todo.map((step) => stepRow(step, number.get(step.id), launch))) : null,
    done.length ? el("details", { className: "cr-todo-done" },
      el("summary", {}, el("span", { textContent: `Done` }), el("span", { className: "cr-cap", textContent: String(done.length) })),
      ...done.map((step) => stepRow(step, number.get(step.id), launch))) : null);

  // Test shops: open each one; not a to-do once they're made.
  fill($("#launch-tests"), ...(testShops.length ? testShops.map((shop) => {
    const live = shop.status === "live";
    return sheet({
      title: shop.kindWords, tone: live ? "success" : "warning", pillWords: live ? "Live" : "Not live yet",
      body: [el("p", { className: "rp-hint", textContent: `${shop.pressName}, ${shop.services ? "a shop that takes bookings" : shop.kind === "books" ? "a shop that sells books" : "a shop that sells other things"}.` })],
      actions: el("div", { className: "cr-actions" }, shop.storefrontUrl ? outLink(shop.storefrontUrl, "Open shop", "primary") : null, testShopAdminButton(shop)),
    });
  }) : [emptyState("No test shops yet", "They show here once they're made.")]));

  // Extras never hold the launch back: optional add-ons, then Connect Google.
  const googleList = googleSteps(google);
  const googleDone = googleList.filter((step) => step.done).length;
  fill($("#launch-extras"),
    ...extras.map((step) => stepRow(step, null, launch)),
    googleList.length ? el("details", { className: "cr-step", dataset: { done: String(googleDone === googleList.length) } },
      stepSummary({ title: "Get Connect Google ready", done: googleDone === googleList.length }, null, `${googleDone} of ${googleList.length}`),
      el("div", { className: "cr-step-body" },
        el("p", { className: "cr-step-why", textContent: "One Google sign-in gives each shop Analytics, Shopping and email. These come first." }),
        el("div", { className: "cr-todo" }, ...googleList.map((step) => stepRow(step, null, launch))))) : google === null
      ? el("p", { className: "rp-hint", textContent: "Connect Google's list didn't load. Press Refresh to try again." }) : null);
  showWalk(launch);
}

/** The one step to do now: big, with its how-to open and one main button. */
function nextStepTile(step, n, total, launch) {
  return el("section", { className: "cr-next", ariaLabel: "Your next step" },
    el("p", { className: "cr-cap", textContent: `Your next step · ${n} of ${total}` }),
    el("h2", { className: "cr-next-title", id: "launch-next-title", textContent: step.title }),
    el("p", { className: "cr-next-why", textContent: step.why }),
    stepBody(step, launch, true));
}

/** The summary line of a folded step: a number or tick, the title, and a small state on the right. */
function stepSummary(step, n, state = null) {
  return el("summary", {},
    el("span", { className: "cr-step-n", ariaHidden: "true", textContent: step.done ? "✓" : n ?? "+" }),
    el("span", { className: "cr-step-title", textContent: step.title }),
    state ? el("span", { className: "cr-cap", textContent: state }) : step.optional && !step.done ? el("span", { className: "cr-cap", textContent: "Optional" }) : null,
    el("span", { className: "cr-step-sr rp-sr-only", textContent: step.done ? "Done" : "To do" }));
}

/** A step folded into one line; opening it shows the same how-to as the next step. */
function stepRow(step, n, launch) {
  return el("details", { className: "cr-step", dataset: { done: String(step.done) } },
    stepSummary(step, n),
    el("div", { className: "cr-step-body" }, el("p", { className: "cr-step-why", textContent: step.why }), stepBody(step, launch, false)));
}

/** The numbered how-to, the main button, and the technical names folded away. */
function stepBody(step, launch, main) {
  if (step.signup) return signupChoice(launch);
  const copyButton = (words) => {
    const b = button("Copy", "ghost", { ariaLabel: `Copy ${words}` });
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(words);
        b.textContent = "Copied";
        setTimeout(() => { b.textContent = "Copy"; }, 1600);
      } catch {
        status.textContent = words;
      }
    });
    return b;
  };
  const how = step.done || !step.how.length ? null : el("ol", { className: "cr-how" }, ...step.how.map((line) => el("li", {},
    el("span", { textContent: line.text }),
    line.copy ? el("span", { className: "cr-copy" }, el("code", { textContent: line.copy }), copyButton(line.copy)) : null,
    line.list ? el("span", { className: "cr-chips-list" }, ...line.list.map((name) => el("code", { textContent: name }))) : null,
    line.href ? el("a", { href: line.href, target: "_blank", rel: "noopener", className: "cr-how-link", textContent: `${line.linkWords} ↗` }) : null)));
  const action = step.done || !step.action?.href ? null : el("div", { className: "cr-actions" }, outLink(step.action.href, `${step.action.words} ↗`, main ? "primary" : "secondary"));
  const details = step.details?.length ? el("details", { className: "cr-tech" }, el("summary", { textContent: "Technical details" }),
    ...step.details.map((line) => el("p", { className: "cr-mono", textContent: line }))) : null;
  return el("div", { className: "cr-step-inner" }, action, how, details);
}

/** Who can sign up: two choices, the one in use marked; changing it asks once. */
function signupChoice(launch) {
  const choice = (open, words, hint) => {
    const on = launch.signupOpen === open;
    const b = el("button", { type: "button", className: "cr-choice", ariaPressed: String(on), disabled: open && !on && launch.mode === "live" && !launch.canOpen },
      el("span", { className: "cr-choice-words", textContent: words }), el("span", { className: "rp-hint", textContent: hint }));
    b.addEventListener("click", async () => {
      if (on) return;
      if (!(await askYes(open ? "Open sign-up to anyone? Anyone with the address can start a shop." : "Go back to invites only? New shops will need an invite from the waitlist.", { yes: open ? "Open sign-up" : "Invites only" }))) return;
      b.disabled = true;
      try {
        await api("POST", "/control/settings", { values: { signupOpen: open } });
        status.textContent = open ? "Sign-up is open to anyone." : "Sign-up is back to invites only.";
        await loadSettings();
        await loadActivity();
        await loadLaunch();
      } catch (failure) {
        status.textContent = failure.message;
        b.disabled = false;
      }
    });
    return b;
  };
  return el("div", { className: "cr-step-inner" },
    el("div", { className: "cr-choices", role: "group", ariaLabel: "Who can sign up" },
      choice(false, "Invites only", "You invite people from the waitlist."),
      choice(true, "Anyone", "Anyone with the address can start a shop.")),
    launch.invites ? el("a", { href: "#signups", className: "cr-how-link", textContent: "Invite someone" }) : null);
}

// Reading localStorage itself throws when the browser blocks it: the ticks then last only until the page closes.
const walkStore = () => { try { return globalThis.localStorage; } catch { return null; } };

function showWalk(launch) {
  const ticks = readTicks(walkStore());
  const list = $("#launch-walk");
  list.replaceChildren(...walkSteps(launch).map((step) => {
    const done = ticks.has(step.id);
    const box = el("input", { type: "checkbox", checked: done });
    box.addEventListener("change", () => {
      if (box.checked) ticks.add(step.id);
      else ticks.delete(step.id);
      saveTicks(walkStore(), ticks);
      item.dataset.done = String(box.checked);
    });
    const external = step.href && !step.href.startsWith("#");
    const item = el("li", { className: "rp-card", dataset: { done: String(done) } }, el("div", {},
      el("div", { className: "cr-row" }, el("h3", { className: "cr-title cr-grow", textContent: step.title }),
        step.needs.length ? pill("warning", "Waiting") : null),
      el("p", { className: "rp-hint", textContent: step.try }),
      step.needs.length ? meta(`First: ${step.needs.join(" · ")}`) : null,
      el("div", { className: "cr-actions" },
        step.href ? el("a", { href: step.href, ...(external ? { target: "_blank", rel: "noopener" } : {}), className: "rp-btn rp-btn-secondary rp-btn-sm", textContent: external ? "Open" : "Go there" }) : null,
        el("label", { className: "rp-check" }, box, "Done"))));
    return item;
  }));
}

$("#launch-walk-reset").addEventListener("click", () => {
  saveTicks(walkStore(), new Set());
  for (const item of document.querySelectorAll("#launch-walk > li")) {
    item.dataset.done = "false";
    item.querySelector("input").checked = false;
  }
});

// ── Tax lines (plan 15.20): amber at 70% of each registration line, "over" at 100%. ──
async function loadTaxWatch() {
  const target = $("#tax-watch");
  try {
    const { lines, states = [] } = await api("GET", "/control/tax-watch");
    const tone = (level) => (level === "ok" ? "success" : level === "amber" ? "warning" : "danger");
    const pill = (level) => (level === "ok" ? "Fine" : level === "amber" ? "Close" : "Past the line");
    target.replaceChildren(
      ...lines.map((l) => sheet({ title: l.label, tone: tone(l.state), pillWords: pill(l.state), body: [el("p", { className: "rp-hint", textContent: l.words })] })),
      // US presses, by state, in US dollars (services/billing/taxWatch.js).
      ...states.map((s) => sheet({ title: s.state === "unknown" ? "US sales, state not known yet" : `US sales tax, ${s.state}`, tone: s.state === "unknown" ? "neutral" : tone(s.level), pillWords: s.state === "unknown" ? "Missing" : pill(s.level), body: [el("p", { className: "rp-hint", textContent: s.words })] })));
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
  }
}

// ── Today: a verdict first, then what needs you with its next step, then the numbers. ──
let lastToday = null;
const todayExtras = {};
// Whether Emails › From shops has been read (route() reads it the first time its tab opens).
let shopEmailsRead = false;
let todayNotes = {};
async function loadToday() {
  const [today, notes] = await Promise.all([api("GET", "/control/today"), api("GET", "/control/today-notes").catch(() => ({ notes: todayNotes }))]);
  lastToday = today;
  todayNotes = notes.notes ?? {};
  if (today.role) $("#who-role").textContent = { "super-admin": "Owner", support: "Support", viewer: "Can look, not change" }[today.role] ?? today.role;
  renderToday();
  loadProtection();
}

// Protection (legal protection plan part 7): four counts on Behind the scenes, each opening its list in the side panel.
let lastProtection = null;
async function loadProtection() {
  const host = $("#protection");
  if (!host) return;
  try {
    lastProtection = await api("GET", "/control/protection");
  } catch (error) {
    fill(host, el("p", { className: "rp-hint", textContent: `Couldn't read it: ${error.message}` }));
    return;
  }
  fill(host, ...renderProtectionTile({ el, data: lastProtection, onOpen: openProtection }));
}
function openProtection(key) {
  const row = PROTECTION_ROWS.find((r) => r.key === key);
  openDrawer(row.words, null, renderProtectionList({
    el, data: lastProtection, key, when: dateOnly,
    openShop: inspectShop,
    openRunbook: () => { closeDrawer(); window.location.hash = "#runbook"; },
  }), "Protection");
}
const noteKey = (need) => `${need.kind}:${need.shopId ?? need.words}`;

/** "Note" on a Today line: one short line of your own ("called them, waiting"), shown under the line until cleared. */
async function editNote(need, title) {
  const key = noteKey(need);
  const words = await askBox(title, { yes: "Save", field: "A note to yourself", value: todayNotes[key]?.words ?? "", optional: true });
  if (words === null) return;
  try {
    todayNotes = (await api("POST", "/control/today-note", { key, words })).notes;
    renderToday();
  } catch (failure) {
    status.textContent = failure.message;
  }
}

/** A small "More" menu: rare actions on a row, each a button; picking one closes the menu. `dots` shows "…" for the word. */
function moreMenu(label, items, { dots = false } = {}) {
  const buttons = items.filter(Boolean).map(({ words, run }) => {
    const item = el("button", { type: "button", className: "cr-menu-item", textContent: words });
    item.addEventListener("click", () => run());
    return item;
  });
  const menu = elementMenu(label, buttons, "More: ");
  menu.classList.add("cr-menu-end");
  if (dots) {
    menu.classList.add("cr-menu-dots");
    menu.querySelector("summary").textContent = "…";
  }
  return menu;
}

/** A "More" menu of buttons that already do their own thing (a shop's Check now, Email the shop its data). */
function elementMenu(label, items, lead = "More for ") {
  const menu = el("details", { className: "cr-menu" },
    el("summary", { className: "rp-btn rp-btn-secondary rp-btn-sm", textContent: "More", ariaLabel: `${lead}${label}` }),
    el("div", { className: "cr-menu-list", role: "menu" }, ...items.filter(Boolean)));
  for (const item of items.filter(Boolean)) { item.setAttribute("role", "menuitem"); item.addEventListener("click", () => { menu.open = false; }); }
  return menu;
}
// One pair of listeners for every menu: a click anywhere else, or Escape, closes the open one.
document.addEventListener("click", (event) => { for (const menu of document.querySelectorAll("details.cr-menu[open]")) if (!menu.contains(event.target)) menu.open = false; });
document.addEventListener("keydown", (event) => {
  const menu = event.key === "Escape" ? document.querySelector("details.cr-menu[open]") : null;
  if (!menu) return;
  event.stopPropagation();
  menu.open = false;
  menu.querySelector("summary").focus();
}, true);

/** Putting Today lines aside for a day, a week or a month: saved at once, they come back by themselves. */
async function snoozeNeeds(needs, days) {
  try {
    for (const need of needs) await api("POST", need.kind === "drift" ? "/control/drift-snooze" : "/control/today-snooze", need.kind === "drift" ? { shopId: need.shopId, days } : { shopId: need.shopId, kind: need.kind, days });
    status.textContent = `Put aside ${days === 1 ? "for a day" : days === 7 ? "for a week" : "for a month"}. It comes back by itself.`;
    await (needs.some((n) => n.kind === "drift") ? Promise.all([loadToday(), loadAtRisk(), loadShops()]) : loadToday());
  } catch (failure) {
    status.textContent = failure.message;
  }
}

const sameDay = (iso) => Boolean(iso) && new Date(iso).toDateString() === new Date().toDateString();
const reminderWords = (iso) => (sameDay(iso) ? "Reminded today" : `Reminded ${dateOnly(iso)}`);

/**
 * "Send reminder" on a failed plan payment (Shops who can’t pay): emails the press the failed-payment note again,
 * at most once a day. Says when the last reminder went, and says so up front when there is no billing email to use.
 * `item` is a row of that page: { shopId, canRemind, remindedAt, noBillingEmail }.
 */
function reminderControl(item) {
  if (!item.canRemind) return null;
  if (item.noBillingEmail) return pill("warning", "No billing email");
  const remind = button(item.remindedAt ? "Send again" : "Send reminder", "primary");
  if (sameDay(item.remindedAt)) {
    remind.textContent = "Reminded today";
    remind.disabled = true;
  }
  // Tapping opens a one-line box for a line from you (optional), put first in the email so it reads as a person.
  remind.addEventListener("click", () => {
    const words = el("input", { type: "text", className: "rp-input", maxLength: 300, placeholder: "Add a line from you (optional)", ariaLabel: "A line from you, put first in the email" });
    const send = button("Send", "primary", { type: "submit" });
    const cancel = button("Cancel");
    const form = el("form", { className: "cr-remind-form" }, words, send, cancel);
    // The box takes the button's place in the table.
    const close = () => form.replaceWith(remind);
    cancel.addEventListener("click", () => { close(); remind.focus(); });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      send.disabled = true;
      send.textContent = "Sending…";
      try {
        const { to, remindedAt } = await api("POST", "/control/payment-reminder", { shopId: item.shopId, note: words.value });
        item.remindedAt = remindedAt;
        remind.textContent = "Reminded today";
        remind.disabled = true;
        remind.title = `Emailed ${to}`;
        close();
      } catch (failure) {
        send.disabled = false;
        send.textContent = "Try again";
        send.title = failure.message;
      }
    });
    remind.replaceWith(form);
    words.focus();
  });
  return remind;
}

// The kinds of line Today lets the owner put aside (today.js SNOOZABLE).
const TODAY_SNOOZABLE = new Set(["shop", "payment", "move", "newsletter", "domain", "switch", "parcels", "payouts", "google"]);
const myName = () => auth.currentUser?.displayName?.trim().split(/\s+/)[0] ?? "";

/** The "…" on a line: a note to yourself, the shop's page, and putting it aside. */
function todoMenu(item) {
  const need = item.needs[0];
  if (!need) return null;
  const shop = item.shopId ? allShops.find((s) => s.shopId === item.shopId) : null;
  const later = item.needs.filter((n) => n.shopId && (n.kind === "drift" || TODAY_SNOOZABLE.has(n.kind)));
  return moreMenu(item.title, [
    shop ? { words: "Open the shop’s page", run: () => openShop(shop) } : null,
    { words: item.needs.some((n) => todayNotes[noteKey(n)]) ? "Change the note" : "Add a note", run: () => editNote(item.needs.find((n) => todayNotes[noteKey(n)]) ?? need, item.title) },
    ...(later.length ? [[1, "tomorrow"], [7, "next week"], [30, "next month"]].map(([days, words]) => ({ words: `Remind me ${words}`, run: () => snoozeNeeds(later, days) })) : []),
  ], { dots: true });
}
const todoNotes = (item) => [...new Set(item.needs.map(noteKey))].map((key) => todayNotes[key]).filter(Boolean).map((n) => `Your note: ${n.words}`);

// What each step in the Fix it panel does (todo.js names them), and how it says it went.
const FIXES = {
  "address-free": async (shopId, { domain }, step) => { await api("POST", "/control/address-free", { shopId, domain }); return { done: true, words: step.done }; },
  "address-check": async (shopId, { domain }) => {
    const { live } = await api("POST", "/control/address-check", { shopId, domain });
    return live ? { done: true, words: `${domain} is working again.` } : { done: false, words: "Still not working. It is checked every day by itself." };
  },
  remind: async (shopId) => { const { to } = await api("POST", "/control/payment-reminder", { shopId, note: "" }); return { done: true, words: `Reminder sent to ${to}.` }; },
  "google-again": async (shopId, { step }) => {
    const { outcome } = await api("POST", "/control/google-run-again", { shopId, step });
    return outcome.state === "done" ? { done: true, words: "That worked." } : { done: false, words: outcome.state === "waiting" ? "Google is still working on it." : `It didn’t work this time.${outcome.detail ? ` ${outcome.detail}` : ""}` };
  },
  "finish-switch": async (shopId, args, step) => { await api("POST", "/control/payments/finish-switch", { shopId }); return { done: true, words: step.done }; },
  "newsletter-on": async (shopId, { repairId } = {}) => {
    await api("POST", "/control/newsletter/resume", { shopId });
    if (repairId) await api("POST", "/control/repairs/fixed", { id: repairId, note: "Newsletter back on." });
    return { done: true, words: "The newsletter is back on." };
  },
  "check-shop": async (shopId) => {
    const { ok, results = [], skipped } = await api("POST", "/control/check", { shopId });
    if (skipped) return { done: false, words: skipped };
    const failing = results.filter((r) => !r.ok).length;
    return ok ? { done: true, words: "Every check passes now." } : { done: false, words: `${failing === 1 ? "One check" : `${failing} checks`} still ${failing === 1 ? "fails" : "fail"}.` };
  },
  "repair-fixed": async (shopId, { id }) => { await api("POST", "/control/repairs/fixed", { id }); return { done: true, words: "Off your list." }; },
};

/** Sends a note to a shop's owner. The same words sent twice are one email: the attempt keeps its id until they change. */
function noteSender() {
  const attempts = new Map();
  return async (item, { subject, body, ticket }) => {
    const key = JSON.stringify([subject, body]);
    if (!attempts.has(key)) attempts.set(key, crypto.randomUUID());
    const requestId = attempts.get(key);
    if (!ticket) return api("POST", "/control/support/write", { shopId: item.shopId, subject, body, requestId });
    await api("POST", "/control/support/answer", { id: ticket.id, body, requestId });
    return { to: item.owner || item.name };
  };
}

/** What the Fix it panel and the block on the shop's page need to do their steps (ui/fixPanel.js). */
function fixContext(item) {
  return {
    el, button, item, me: myName() || "Colophon", ask: (words) => askYes(words),
    run: (step) => FIXES[step.do](item.shopId, step.args ?? {}, step),
    go: (step) => {
      closeDrawer();
      if (step.do !== "open-shop") { location.hash = step.args.href; return; }
      const asked = item.parts.find((part) => part.steps.includes(step))?.need?.kind === "approval";
      inspectShop(item.shopId, asked ? "features" : "setup");
    },
    send: noteSender(),
    changed: () => { loadToday().catch(() => {}); loadTickets(); loadRepairs(); },
  };
}
function openFix(item) {
  openDrawer(item.panelTitle, null, buildFixPanel(fixContext(item))).classList.add("cr-fix");
}

/** A note to one shop's owner, in the side panel. `written(owner, me)` drafts it. */
function writeTo({ shopId, name, owner = "" }, written = null) {
  const note = buildNote({ el, button, item: { shopId, name, owner }, me: myName() || "Colophon", written, send: noteSender(), changed: () => loadTickets() });
  note.box.querySelector("h3").remove();
  openDrawer(`Write to ${owner || name}`, null, [note.box]).classList.add("cr-fix");
  note.write();
  note.focus();
}

/** One shop's word and dot on the strip: what the to-do list says about it, or that it's running. */
function streetShop(face, items) {
  const item = items.find((i) => i.shopId === face.shopId);
  return { ...face, off: item?.off === true, tone: item ? (item.urgent ? "bad" : "warn") : face.live ? "good" : "none", words: item ? item.short : face.live ? "Running" : "Not open yet" };
}

// The to-do list as last drawn: the Shops page's tags and each shop's own page say the same thing Today does.
let todayItems = [];
function renderToday() {
  if (!lastToday) return;
  const { counts, monthlyIncome, currency, otherIncome = {}, snoozed = [], faces = [], owners = {} } = lastToday;
  const isTest = (shopId) => allShops.some((s) => s.shopId === shopId && s.testShop);
  const needs = [todayExtras.update, ...(todayExtras.emails ?? []), ...lastToday.needs, ...(todayExtras.approvals ?? [])].filter((n) => n && !isTest(n.shopId));
  const items = buildTodo({ needs, shops: [...allShops, ...faces], owners });
  todayItems = items;
  // One meaning for "needs you" on a shop: Today's line and the Shops page's pill use this set.
  attentionShopIds = new Set(allShops.filter((s) => s.health.level !== "ok" || needs.some((n) => n.shopId === s.shopId)).map((s) => s.shopId));
  const first = !faces.length;

  $("#h-today").textContent = `${greeting()}${myName() ? `, ${myName()}` : ""}`;
  $("#today-line").textContent = first && !items.length ? "Nothing is broken. Next up is your first real shop." : greetingLine(items, { shops: faces.length });

  const switches = needs.filter((n) => n.kind === "switch").length;
  const list = [
    ...renderTodo({ el, items, menu: todoMenu, notes: todoNotes, onFix: openFix }),
    switches > 1 ? el("div", { className: "cr-needs-foot" }, finishSwitchesButton(switches)) : null,
    renderSnoozed({ el, snoozed, when: dateOnly, back: (need) => needSnoozeButton(need, 0) }),
  ];
  if (first) {
    const steps = launchState ? firstShop({ ...launchState, waiting: waitlistCount }) : null;
    const rows = steps ? renderFirstSteps({ el, rows: steps.rows }) : renderWaiting({ el });
    $("#todo-title").textContent = items.length ? "To do" : "Before the first shop opens";
    fill($("#needs"), ...(items.length ? [...list, el("h2", { className: "cr-first-title", textContent: "Before the first shop opens" }), rows] : [rows]));
    fill($("#today-side"), steps ? renderReady({ el, ...steps }) : null);
    $("#street-title").textContent = "Your test shops";
    $("#street-all").textContent = "Test shops";
    $("#street-all").href = "#test-lab";
    fill($("#street"), testLabShops.length ? renderStreet({ el, show: 4, onOpen: (shop) => inspectShop(shop.shopId), shops: testLabShops.map((shop) => ({
      shopId: shop.shopId, name: shop.pressName, website: allShops.find((s) => s.shopId === shop.shopId)?.website, tone: shop.status === "live" ? "good" : "none",
      words: shop.status !== "live" ? "Not made yet" : shop.services ? "Takes bookings" : shop.kind === "books" ? "Sells books" : "Sells products" })) }) : el("p", { className: "rp-hint", textContent: "They show here once they’re made." }));
  } else {
    $("#todo-title").textContent = "To do";
    fill($("#needs"), ...list);
    // Shops billed in US dollars: their income is said apart, never added to the Canadian dollars.
    const other = Object.entries(otherIncome).filter(([, cents]) => cents > 0).map(([code, cents]) => `Plus ${money(cents, code).replace(/\.00$/, "")}. `).join("");
    fill($("#today-side"), renderGrowth({ el, amount: money(monthlyIncome, currency).replace(/\.00$/, ""), foot: `${other}${counts.paying} of ${plural(faces.length, "shop")} paying`,
      months: lastIncome?.started ? lastIncome.months : [], barWords: (m) => `${monthWords(m.month, "long")}: ${wholeMoney(m.incomeCents ?? 0, lastIncome?.currency ?? currency)}` }));
    $("#street-title").textContent = "Your shops";
    $("#street-all").textContent = faces.length === 1 ? "All shops" : `All ${faces.length} shops`;
    $("#street-all").href = "#shops";
    const place = new Map(items.map((item, i) => [item.shopId, i]));
    fill($("#street"), renderStreet({ el, onOpen: (shop) => inspectShop(shop.shopId), shops: [...faces]
      .sort((a, b) => (place.get(a.shopId) ?? 999) - (place.get(b.shopId) ?? 999) || String(b.createdAt).localeCompare(String(a.createdAt))).map((face) => streetShop(face, items)) }));
  }

  // The menu's two numbers come from the same list; the tabs get their own.
  const count = (kinds) => needs.filter((n) => kinds.includes(n.kind)).reduce((sum, n) => sum + (n.count ?? 1), 0);
  setBadge("today", items.length);
  if (allShops.length) showShops();
  paintTrouble();
  setBadge("signups", count(["signup"]));
  setBadge("support", count(["support"]));
  setBadge("repairs", count(["repairs"]));
  setBadge("recovery", count(["recovery"]));
}

// "Checked 5 minutes ago": when the numbers were last read, beside Refresh.
let checkedAt = null;
function showChecked() {
  if (!checkedAt) return;
  const minutes = Math.floor((Date.now() - checkedAt) / 60_000);
  $("#last-checked").textContent = `Checked ${minutes < 1 ? "just now" : minutes < 60 ? `${plural(minutes, "minute")} ago` : `${plural(Math.floor(minutes / 60), "hour")} ago`}`;
  $("#last-checked").hidden = false;
}
setInterval(showChecked, 30_000);

/** Today's "Try all N card switches": finishes every waiting switch at once (providerSwitch.js finishAll). */
function finishSwitchesButton(n) {
  const go = button(`Try all ${n} card switches`, "secondary");
  go.addEventListener("click", async () => {
    go.disabled = true;
    try {
      const { shops } = await api("POST", "/control/payments/finish-switches");
      const done = shops.filter((s) => s.finished).length;
      const stuck = shops.find((s) => s.error);
      status.textContent = `${done} of ${shops.length} finished${stuck ? `. Still waiting: ${stuck.error}` : "."}`;
      await loadToday();
    } catch (failure) {
      status.textContent = failure.message;
      go.disabled = false;
    }
  });
  return go;
}

/** Snooze one Today line for `days`, or put it back with 0. */
function needSnoozeButton(need, days) {
  const b = button(days ? `Put aside for ${days} days` : "Put back", "secondary");
  b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      await api("POST", "/control/today-snooze", { shopId: need.shopId, kind: need.kind, days });
      status.textContent = days ? `Put aside for ${days} days. It comes back by itself.` : "Back on Today.";
      await loadToday();
    } catch (failure) {
      status.textContent = failure.message;
      b.disabled = false;
    }
  });
  return b;
}

/** The short state on a Platform tool's card (Launch: "5 of 6 ready", Jobs: "All on time"). */
function toolChip(tool, words, tone) {
  const chip = document.querySelector(`[data-tool="${tool}"]`);
  if (!chip) return;
  chip.textContent = words;
  if (tone) chip.dataset.tone = tone;
  else delete chip.dataset.tone;
}

// Each page's count shows on its tab; only Today and Inbox carry a number in the menu (the page has no badge for the rest).
const pageCounts = {};
function setBadge(page, n) {
  pageCounts[page] = n;
  const { group, tab } = placeOf(page);
  const sum = (ids) => ids.reduce((total, id) => total + (pageCounts[id] ?? 0), 0);
  const total = sum(group.pages);
  for (const badge of document.querySelectorAll(`[data-badge="${group.id}"]`)) {
    badge.hidden = !total;
    badge.textContent = total > 99 ? "99+" : String(total);
    badge.setAttribute("aria-label", `${total} waiting for you`);
  }
  const show = (selector, count) => { for (const node of document.querySelectorAll(selector)) node.textContent = count ? String(count) : ""; };
  show(`[data-tab-count="${page}"]`, n);
  show(`[data-tab-total="${tab.pages[0][0]}"]`, sum(tab.pages.map(([id]) => id)));
}

/** Opens a shop's own page (`tab` picks one of its tabs), wherever you are. */
function openShop(shop, tab = "") {
  closeDrawer();
  if (tab) shopPage = { shopId: shop.shopId, tab };
  const hash = `#shop/${encodeURIComponent(shop.shopId)}`;
  if (location.hash === hash) syncShopRoute(true);
  else location.hash = hash;
}

// "Act as" a shop: its admin for 30 minutes, looking only (plan 9.8); "edit" asks a second time, because it can change
// the press's real shop.
async function actAsShop(shop, mode, clicked) {
  const what = mode === "edit"
    ? `Open ${shop.pressName}'s admin for 30 minutes WITH the power to change their shop.`
    : `Open ${shop.pressName}'s admin for 30 minutes, looking only.`;
  if (mode === "edit" && !(await askYes(`${what} Anything you change is changed in ${shop.pressName}'s real shop, and the press sees it in their log.`, { yes: "Open with changes", danger: true }))) return;
  clicked.disabled = true;
  try {
    const { url } = await api("POST", "/control/act-as", { shopId: shop.shopId, mode });
    window.open(url, "_blank", "noopener");
    status.textContent = `Logged. ${shop.pressName}'s admin opened in a new tab${mode === "edit" ? ", able to make changes" : ", looking only"}.`;
  } catch (failure) {
    status.textContent = failure.message;
  }
  clicked.disabled = false;
}

// ── One shop's page (#shop/<id>): its picture, what needs you there, its story, and the rest behind its tabs. ──
let shopPage = null; // the one on the page: { shopId, tab, … }

function showShopPage(shop) {
  const name = shop.pressName ?? shop.shopId;
  const again = shopPage?.shopId === shop.shopId ? shopPage : null;
  const line = el("p", { className: "rp-page-desc" });
  const write = button("Write to the owner", "secondary");
  const page = { shop, shopId: shop.shopId, tab: again?.tab ?? "", owner: again?.owner || lastToday?.owners?.[shop.shopId] || "", signedIn: again?.signedIn ?? shop.drift?.lastSignInAt ?? null, trouble: el("div", { className: "cr-shop-needs" }), painted: null, used: false };
  shopPage = page;
  page.say = () => {
    line.textContent = shopLine({ owner: page.owner, plan: planWords(shop), joinedAt: shop.createdAt, lastSignInAt: page.signedIn });
    write.textContent = page.owner ? `Write to ${page.owner}` : "Write to the owner";
  };
  write.addEventListener("click", () => writeTo({ shopId: shop.shopId, name, owner: page.owner }));

  const { menu, tabs } = shopTabs(shop, page);
  page.admin = shop.testShop ? testShopAdminButton(shop, "primary", "Open its admin") : shop.accessActions?.visit ? button("Open its admin", "primary", { disabled: shop.status !== "live" }) : null;
  if (!shop.testShop) page.admin?.addEventListener("click", (event) => actAsShop(shop, "view", event.currentTarget));
  page.tabs = buildTabbedShopDrawer({ el, open: page.tab, onSelect: (id) => { page.tab = id; }, tabs });
  page.say();
  $("#shop-page").replaceChildren(
    renderShopTop({ el, shop, line, off: isGone(shop) || todayItems.some((i) => i.shopId === shop.shopId && i.off), actions: [page.admin, shop.siteUrl && shop.plan !== "stockroom" ? outLink(shop.siteUrl, "See the website") : null, shop.testShop ? null : write, elementMenu(name, menu)] }),
    page.tabs);
  const dots = $("#shop-page .cr-shop-actions .cr-menu");
  dots.classList.add("cr-menu-dots");
  dots.querySelector("summary").textContent = "…";
  $("#topbar-title").textContent = `Colophon · ${name}`;
  paintTrouble();
  if (!again) $("#shop-page h1")?.focus({ preventScroll: true });
}

/** The apricot block: what Today says about this shop, with the same steps and note. Left alone once you start using it. */
function paintTrouble() {
  const page = shopPage;
  if (!page?.trouble || page.used) return;
  const { shop, trouble } = page;
  const item = todayItems.find((i) => i.shopId === shop.shopId) ?? null;
  const reasons = item || shop.health.level === "ok" ? [] : shop.health.reasons;
  const key = JSON.stringify([item?.title, item?.parts.map((p) => p.id), item?.tickets.map((t) => t.id), reasons]);
  if (page.painted === key) return;
  page.painted = key;
  // One black button at a time: while something needs doing, that is it.
  page.admin?.classList.toggle("rp-btn-primary", !item);
  page.admin?.classList.toggle("rp-btn-secondary", Boolean(item));
  if (item?.parts.length) {
    const context = fixContext(item);
    const use = (work) => (...args) => { page.used = true; return work(...args); };
    trouble.replaceChildren(renderTrouble({ el, item, parts: buildFixParts({ ...context, run: use(context.run), send: use(context.send) }) }));
    trouble.oninput = () => { page.used = true; };
  } else if (item) {
    const ticket = item.tickets[0];
    trouble.replaceChildren(el("section", { className: "cr-shop-trouble cr-shop-asked", ariaLabel: "Needs you" },
      el("div", { className: "cr-fix-what" }, el("h3", { textContent: item.title }), el("p", { textContent: item.why })),
      el("a", { className: "rp-btn rp-btn-primary", href: ticket ? `#ticket/${encodeURIComponent(ticket.id)}` : item.action.href ?? "#support", textContent: "Answer" })));
  } else fill(trouble, reasons.length ? el("div", { className: "cr-alert-box", dataset: { tone: shop.health.level === "problem" ? "bad" : "warn" } }, ...reasons.map((reason) => el("p", { textContent: reason }))) : null);
}

/** The page's tabs, and the buttons under its "…". */
function shopTabs(shop, page) {
  // Making changes waits for the press's yes (19.6): "Ask the press" emails them; once they approve, "Open their admin".
  const change = button("Ask the press", "secondary", { disabled: shop.status !== "live" });
  const accessSlot = el("div", { className: "cr-access" });
  change.addEventListener("click", () => askThePress(shop, change, accessSlot));

  // Self-checks now (2.11): what's off goes to the repair queue.
  const check = button("Check now", "secondary", { disabled: shop.status !== "live" });
  check.addEventListener("click", async () => {
    check.disabled = true;
    try {
      const { ok, results, skipped } = await api("POST", "/control/check", { shopId: shop.shopId });
      if (skipped) { status.textContent = skipped; check.disabled = false; return; }
      const fixed = results.filter((r) => r.fixed).length;
      const failing = results.filter((r) => !r.ok).length;
      closeDrawer();
      await load();
      status.textContent = ok
        ? `${shop.pressName}: every self-check passes${fixed ? ` (${fixed} fixed itself)` : ""}.`
        : `${shop.pressName}: ${failing} problem${failing === 1 ? "" : "s"} sent to the repair queue.`;
    } catch (failure) {
      status.textContent = failure.message;
    }
    check.disabled = false;
  });

  // Lost phone AND lost backup codes (plan 22.11): two-step sign-in off for one person, only once you've checked it's them.
  const twoStep = button("Turn off two-step for someone", "secondary", { disabled: shop.status !== "live" });
  twoStep.addEventListener("click", async () => {
    const email = await askBox(`Turn off two-step sign-in for one person on ${shop.pressName}.`, { field: "The email address they sign in with", type: "email", yes: "Next" });
    if (!email) return;
    if (!(await askYes(`Turn off two-step sign-in for ${email}? After this, Google alone lets them into ${shop.pressName}'s admin until they set up two-step again.`, { yes: "Turn it off", danger: true }))) return;
    twoStep.disabled = true;
    try {
      const { removed } = await api("POST", "/control/two-step-reset", { shopId: shop.shopId, email });
      status.textContent = removed
        ? `Two-step sign-in is off for ${email}. Ask them to set it up again under Settings, Security. It's in the shop's log.`
        : `${email} didn't have two-step sign-in on, so nothing changed. It's in the shop's log.`;
    } catch (failure) {
      status.textContent = failure.message;
    }
    twoStep.disabled = false;
  });

  // Close for abuse (plan 8.4): checkout and pages close; the shop's pause page shows instead. Reversible.
  const closing = button(shop.closed ? "Open this shop again" : "Close this shop", shop.closed ? "secondary" : "danger");
  closing.addEventListener("click", async () => {
    const sure = await askYes(shop.closed
      ? `Open ${shop.pressName}'s checkout and pages again?`
      : `Close ${shop.pressName}'s checkout and pages? Shoppers see the shop's pause page until you open it again.`,
    { yes: shop.closed ? "Open the shop" : "Close the shop", danger: !shop.closed });
    if (!sure) return;
    closing.disabled = true;
    try {
      await api("POST", shop.closed ? "/control/reopen" : "/control/close", { shopId: shop.shopId });
      closeDrawer();
      await load();
      status.textContent = `${shop.pressName} is ${shop.closed ? "open again" : "closed"}. It's in the shop's log.`;
    } catch (failure) {
      status.textContent = failure.message;
      closing.disabled = false;
    }
  });

  // The shop's record is read once and shared by the tabs that show a part of it.
  let record = null;
  const recordPart = (part) => {
    const slot = el("div", { className: "cr-shop-stack" }, shopTile({ el }, "", [el("p", { className: "rp-hint", textContent: "Opening…" })]));
    record ??= api("POST", "/control/shop", { shopId: shop.shopId });
    record.then((found) => slot.replaceChildren(recordView(found, part)), (failure) => { record = null; slot.replaceChildren(shopTile({ el }, "", [el("p", { className: "rp-hint", textContent: failure.message })])); });
    return slot;
  };

  const domainDiagSlot = el("div", {});
  const domainDiagBtn = button("Check it now", "secondary", { disabled: shop.status !== "live" });
  domainDiagBtn.addEventListener("click", async () => {
    domainDiagBtn.disabled = true;
    try {
      const diag = await api("POST", "/control/domain-diagnostics", { shopId: shop.shopId });
      domainDiagSlot.replaceChildren(
        el("p", { className: "rp-hint", textContent: diag.summary }),
        diag.findings?.wwwPartner?.recommendation ? el("p", { className: "rp-hint", textContent: diag.findings.wwwPartner.recommendation }) : null,
      );
    } catch (failure) {
      domainDiagSlot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message }));
    }
    domainDiagBtn.disabled = false;
  });

  const live = shop.status === "live";
  const sellsOnline = shop.plan !== "stockroom";
  const box = (title, ...nodes) => shopTile({ el }, title, nodes);
  check.textContent = "Check it now";
  const exportItem = exportButton(shop);
  exportItem.textContent = "Email the shop its data";
  for (const b of [check, exportItem]) b.className = "cr-menu-item";

  const tabs = [
    { id: "story", label: "Story", render: () => [page.trouble, shopStoryTab(shop, page)] },
    { id: "money", label: "Money", render: () => [twoColumns({ el }, [recordPart("money")], [
      live ? box("Card payments", paymentsMenu(shop.paymentsMoved?.to ?? "platform", { shopId: shop.shopId }, shop.pressName), providerSwitchLine(shop)) : null,
      live ? box("Payment links and fair till", salesChannelsSection(shop)) : null,
    ])] },
    { id: "setup", label: "Setup", render: () => [twoColumns({ el }, [recordPart("setup"), box("Emails it got from us", shopEmailsSection(shop))], [
      box("Its web address", el("p", { className: "cr-todo-why", textContent: "Looks at the address, its padlock and where it points." }), el("div", { className: "cr-actions" }, domainDiagBtn), domainDiagSlot),
      live && sellsOnline ? box("Sales tax and store policies", sellReadySection(shop)) : null,
      live ? box("Brought over from the old shop", broughtOverSection(shop)) : null,
      shop.drift ? box("Drift watch", driftSection(shop)) : null,
      ringSection(shop, box),
      box("For looking things up", el("dl", { className: "cr-facts" }, ...[
        ["Shop id", shop.shopId], ["Status", shop.closed ? `Closed by ${shop.closed.by}` : shop.status ?? "?"], ["Version", shop.version ?? "None yet"],
        shop.paymentsMoved ? ["Cards moved", PAYMENT_WORDS[shop.paymentsMoved.to]] : null,
        shop.healthScore ? ["Health score", `${shop.healthScore.score} of 100${shop.healthScore.deductions?.length ? `: ${shop.healthScore.deductions.map((d) => d.reason).join(", ")}` : ""}`] : null,
      ].filter(Boolean).flatMap(([label, value]) => [el("dt", { textContent: label }), el("dd", { textContent: value })]))),
    ])] },
    { id: "features", label: "Apps and features", render: () => (!live && !sellsOnline ? [box("", el("p", { className: "rp-hint", textContent: "Its apps show here once it is made." }))] : [twoColumns({ el }, [
      sellsOnline ? box("Apps", shopAppsSection(shop), shopChitChatsSection(shop)) : null,
      live && sellsOnline ? box("Social channels", shopSocialSection(shop)) : null,
    ], [
      live && sellsOnline ? box("Products that need a check", productApprovalSection(shop)) : null,
      live && sellsOnline ? box("Website look", shopLookSection(shop)) : null,
      live && sellsOnline ? box("Bookings (beta)", bookingsBetaSection(shop)) : null,
      live && sellsOnline ? box("Ways to sell (beta)", waysBetaSection(shop)) : null,
      live ? box("Newsletters, morning emails, changed orders, blog and own product details", shopFeaturesSection(shop)) : null,
    ])]) },
    { id: "people", label: "People and access", render: () => {
      if (live && shop.accessActions?.visit) showAccess(shop, accessSlot);
      return [twoColumns({ el }, [recordPart("people")], [
        shop.accessActions?.visit ? box("Make changes in its admin", accessSlot, el("div", { className: "cr-actions" }, change)) : null,
        live && shop.accessActions?.safety ? box("Sign-in safety", signInSafetySection(shop)) : null,
        box("Took their data", tookDataSection(shop)),
        box("Careful actions", el("p", { className: "cr-todo-why", textContent: "Each one asks you to confirm first." }), el("div", { className: "cr-actions cr-careful" }, shop.accessActions?.reset ? twoStep : null, closing)),
      ])];
    } },
  ];
  return { menu: [check, exportItem], tabs };
}

/** Story: what's been happening, its orders by week, what works, and your notes. Read from the server when opened. */
function shopStoryTab(shop, page) {
  const lines = el("div", {}, renderStoryWaiting({ el }));
  const orders = el("div", { className: "cr-growth-body" });
  const working = el("div", {}, renderStoryWaiting({ el, rows: 2 }));
  const full = el("details", { className: "cr-shop-history" }, el("summary", { textContent: "Everything on record" }));
  full.addEventListener("toggle", () => { if (full.open && full.childElementCount === 1) full.append(timelineSection(shop)); });
  const read = async () => {
    try {
      const story = await api("POST", "/control/shop-story", { shopId: shop.shopId });
      page.owner = story.owner || page.owner;
      page.signedIn = story.lastSignInAt ?? page.signedIn;
      page.say();
      fill(lines, renderStory({ el, lines: story.lines }), story.billsRead ? null : el("p", { className: "rp-hint", textContent: "Its bills couldn’t be read just now, so they’re missing here." }));
      fill(orders, ...renderOrders({ el, sales: story.sales }));
      fill(working, renderWorking({ el, working: story.working }));
    } catch (failure) {
      const again = button("Try again", "secondary");
      again.addEventListener("click", () => { again.disabled = true; read(); });
      lines.replaceChildren(el("p", { className: "cr-todo-why", textContent: failure.message }), el("div", { className: "cr-actions" }, again));
      fill(orders, ...renderOrders({ el, sales: shop.sales ?? null }));
      working.replaceChildren(el("p", { className: "cr-todo-why", textContent: "Couldn’t be read just now." }));
    }
  };
  read();
  return twoColumns({ el }, [
    shopTile({ el }, "What’s been happening", [lines, full]),
    shopTile({ el }, "Your notes", [shopTodayNotes(shop), notesSection(shop)], { className: "cr-shop-own" }),
  ], [
    shopTile({ el }, "Orders each week", [orders], { className: "cr-growth" }),
    shopTile({ el }, "Working right now", [working]),
  ], { wide: true });
}

// ── A press's own switch between Stripe and Square (providerSwitch.js): where it stands, and finishing it. ──
const PROVIDER_WORDS = { stripe: "Stripe", square: "Square" };

function providerSwitchLine(shop) {
  const earlier = (shop.earlierPayments ?? []).map((a) => `${PROVIDER_WORDS[a.provider] ?? a.provider}${a.until ? ` until ${String(a.until).slice(0, 10)}` : ""}`);
  const lines = [
    shop.cardProvider ? `Sells through ${PROVIDER_WORDS[shop.cardProvider] ?? shop.cardProvider}.` : null,
    earlier.length ? `Older orders: ${earlier.join(", ")}.` : null,
  ].filter(Boolean);
  const waiting = shop.paymentsSwitch;
  if (!waiting && !lines.length) return null;
  const finish = waiting ? button(`Finish the switch to ${PROVIDER_WORDS[waiting.to]}`, "primary") : null;
  finish?.addEventListener("click", async () => {
    finish.disabled = true;
    try {
      const answer = await api("POST", "/control/payments/finish-switch", { shopId: shop.shopId });
      closeDrawer();
      await load();
      status.textContent = answer.finished ? `${shop.pressName ?? shop.shopId} now sells through ${PROVIDER_WORDS[waiting.to]}${answer.told ? ", and they've been emailed" : ""}.` : `Not finished: ${answer.error ?? answer.skipped}`;
    } catch (failure) {
      status.textContent = failure.message;
    }
    finish.disabled = false;
  });
  return el("div", {},
    lines.length ? el("p", { className: "rp-hint", textContent: lines.join(" ") }) : null,
    waiting ? el("p", { className: "rp-hint", textContent: `The press switched to ${PROVIDER_WORDS[waiting.to]} on ${String(waiting.since).slice(0, 10)}. Both accounts take sales until it's finished.${waiting.problem ? ` Last try: ${waiting.problem.message}` : ""}` }) : null,
    finish ? el("div", { className: "cr-actions" }, finish) : null);
}

// ── The emergency payments switch (plan 8.5): if the platform's Stripe is paused, move a shop, or every shop. ──
const PAYMENT_WORDS = { platform: "through the platform (normal)", own: "the press's own Stripe keys", square: "Square" };

function paymentsMenu(current, target, name) {
  const choice = el("select", { className: "rp-select" }, ...Object.entries(PAYMENT_WORDS).map(([value, words]) => el("option", { value, textContent: words, selected: value === current })));
  choice.setAttribute("aria-label", `Card payments for ${name}`);
  const move = button("Move card payments", "secondary");
  move.addEventListener("click", async () => {
    const to = choice.value;
    const words = target.all
      ? `Move card payments for EVERY live shop to ${PAYMENT_WORDS[to]}? Every press is emailed at once, and every shop's server and pages are deployed again.`
      : `Move card payments for ${name} to ${PAYMENT_WORDS[to]}? The press is emailed at once, and the shop's server and pages are deployed again.`;
    if (!(await askYes(words, { yes: target.all ? "Move every shop" : "Move payments", danger: true }))) {
      status.textContent = "Nothing moved.";
      return;
    }
    move.disabled = true;
    try {
      const { shops } = await api("POST", "/control/payments", { ...target, to });
      closeDrawer();
      await load();
      const failed = shops.filter((s) => s.error);
      const moved = shops.filter((s) => !s.error && !s.skipped).length;
      status.textContent = `${moved} shop${moved === 1 ? "" : "s"} on ${PAYMENT_WORDS[to]}.${failed.length ? ` Not moved: ${failed.map((s) => `${s.shopId} (${s.error})`).join("; ")}` : ""}`;
    } catch (failure) {
      status.textContent = failure.message;
    }
    move.disabled = false;
  });
  return el("div", { className: "cr-toolbar cr-short", style: "margin: 0" }, el("label", { className: "rp-field cr-grow" }, el("span", { className: "rp-label", textContent: "Card payments go" }), choice), move);
}

$("#all-payments").append(paymentsMenu("platform", { all: true }, "every live shop"));

// ── The inbox: support, repairs and recoveries as a list beside the one you're reading (stacked on a phone). ──
const inboxPick = {};
const ago = (at) => {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60_000));
  return minutes < 60 ? `${minutes}m` : minutes < 1440 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / 1440)}d`;
};
// A queue of one kind (Support) needs no kind tag on each line (mockup 1g); an age over a day turns red.
const OLD_MS = 24 * 3_600_000;
function inboxPane(target, key, items, { type, tone, who, at, line, tag = true }, detail) {
  const chosen = items.find((item) => item.id === inboxPick[key]) ?? items[0];
  const list = el("ul", { className: "cr-inbox-list", ariaLabel: `${type} list` }, ...items.map((item) => {
    const old = at(item) && Date.now() - Date.parse(at(item)) > OLD_MS;
    const row = el("button", { type: "button", className: "cr-inbox-row" },
      el("span", { className: "cr-inbox-top" }, tag ? el("span", { className: "cr-type", dataset: { tone }, textContent: type }) : null, el("b", { textContent: who(item) }), at(item) ? el("span", { className: "cr-ago", dataset: old ? { old: "" } : {}, textContent: ago(at(item)) }) : null),
      el("span", { className: "cr-inbox-line", textContent: line(item) }));
    if (item === chosen) row.setAttribute("aria-current", "true");
    row.addEventListener("click", () => {
      inboxPick[key] = item.id;
      inboxPane(target, key, items, { type, tone, who, at, line, tag }, detail);
      if (window.matchMedia("(max-width: 1099px)").matches) target.querySelector(".cr-inbox-detail")?.scrollIntoView({ block: "start" });
    });
    return el("li", {}, row);
  }));
  target.replaceChildren(el("div", { className: "cr-inbox" }, list, el("div", { className: "cr-inbox-detail" }, detail(chosen))));
}

// ── The repair queue (control-room/repairs.js): mark an item fixed once a person has dealt with it. ──
let repairStatus = "open";
filterChips(".repair-filters", (picked) => { repairStatus = picked; loadRepairs(); });

async function loadRepairs() {
  try {
    const { repairs } = await api("POST", "/control/repairs", { status: repairStatus });
    if (repairStatus === "open") healthTile("repairs", "Repairs", repairs.length ? "look" : "ok", repairs.length ? `${plural(repairs.length, "repair")} waiting` : "Nothing to fix");
    const empty = repairStatus === "open" ? emptyState("Nothing to fix.", "When a self-check finds something it can't fix itself, it shows here.") : emptyState("Nothing fixed yet.");
    if (!repairs.length) $("#repairs").replaceChildren(empty);
    else inboxPane($("#repairs"), "repairs", repairs, { type: "Repair", tone: "apricot", who: (r) => r.shopId ?? "Platform", at: (r) => r.lastSeenAt, line: (r) => r.problem }, repairCard);
  } catch (failure) {
    status.textContent = failure.message;
  }
}

function repairCard(item) {
  const done = button("Mark fixed", "primary", { hidden: item.status !== "open" });
  done.addEventListener("click", async () => {
    done.disabled = true;
    try {
      await api("POST", "/control/repairs/fixed", { id: item.id });
      await load();
      status.textContent = "Marked fixed.";
    } catch (failure) {
      status.textContent = failure.message;
      done.disabled = false;
    }
  });
  // A newsletter that paused itself (services/email/reputation.js): turn it back on once the press has cleaned its list.
  const resume = button("Turn the newsletter back on", "secondary", { hidden: item.status !== "open" || item.check !== "newsletter-reputation" });
  resume.addEventListener("click", async () => {
    resume.disabled = true;
    try {
      await api("POST", "/control/newsletter/resume", { shopId: item.shopId });
      await api("POST", "/control/repairs/fixed", { id: item.id, note: "Newsletter back on." });
      await load();
      status.textContent = "The newsletter is back on.";
    } catch (failure) {
      status.textContent = failure.message;
      resume.disabled = false;
    }
  });
  return sheet({
    title: item.problem,
    tone: item.status === "open" ? "danger" : "success",
    pillWords: item.status === "open" ? "To fix" : "Fixed",
    metaParts: [item.shopId, item.check, `seen ${item.count} time${item.count === 1 ? "" : "s"}, last ${when(item.lastSeenAt)}`, item.fixedAt ? `fixed ${when(item.fixedAt)} by ${item.fixedBy}` : null],
    body: [item.detail ? el("p", { className: "cr-body", textContent: item.detail }) : null, item.note ? el("p", { className: "cr-quote", textContent: `Note: ${item.note}` }) : null].filter(Boolean),
    actions: el("div", { className: "cr-actions" }, ...[resume, done].filter((b) => !b.hidden)),
  });
}

// ── Support requests (services/support): answer, and the press gets it by email; close when done. ──
let ticketStatus = "open";
filterChips("#ticket-filters", (picked) => { ticketStatus = picked; loadTickets(); });
const TICKET_WORDS = { open: ["warning", "Waiting"], answered: ["info", "Answered"], closed: ["neutral", "Closed"] };

// Support's saved replies (loaded with the first ticket list, kept here for every ticket card).
let savedReplies = [];
let savedRepliesLoaded = false;

async function loadTickets() {
  try {
    if (!savedRepliesLoaded) { savedRepliesLoaded = true; await loadSavedReplies(); }
    const { tickets } = await api("POST", "/control/support", { status: ticketStatus });
    if (ticketStatus === "open") $("#ticket-waiting").textContent = tickets.length ? String(tickets.length) : "";
    if (!tickets.length) $("#tickets").replaceChildren(emptyState(ticketStatus === "open" ? "Nobody is waiting." : "Nothing here yet.", ticketStatus === "open" ? "Every shop's question has an answer." : null));
    else inboxPane($("#tickets"), "tickets", tickets, { type: "Support", tone: "sky", tag: false, who: (t) => t.pressName ?? setupNote(t) ?? t.email, at: (t) => t.openedAt, line: (t) => t.subject }, ticketCard);
  } catch (failure) {
    status.textContent = failure.message;
  }
}

// A request sent from setup mode's Help has no shop yet: the press's name is in its first message
// (apps/shop setupMode/SetupHelp.tsx), so it is labelled as a press setting up.
const SETUP_NOTE = /\(Sent while setting up (.+?)\.\)\s*$/;
function setupNote(ticket) {
  if (ticket.shopId) return null;
  const name = SETUP_NOTE.exec(ticket.messages?.[0]?.body ?? "")?.[1];
  return name ? `setting up ${name}, no shop yet` : null;
}

// ── The app store (code plan 26.1, services/apps/makers.js): outside apps waiting for review, approve or send back,
// and take an app off the store. A failed read leaves the rest of the control room. ──
let appStatus = "in-review";
let appPermissions = {};
let appUse = null;
filterChips("#app-filters", (picked) => { appStatus = picked; loadApps(); });
const APP_WORDS = { "in-review": ["warning", "Waiting for review"], listed: ["success", "On the store"], unlisted: ["neutral", "Taken off"], draft: ["info", "Being made"] };

async function loadApps() {
  try {
    if (!Object.keys(appPermissions).length) {
      const { permissions } = await api("GET", "/apps/permissions");
      appPermissions = Object.fromEntries((permissions ?? []).map((p) => [p.scope, p]));
    }
    const [{ apps }, use] = await Promise.all([api("POST", "/control/apps", { status: appStatus }), api("POST", "/control/app-use").catch(() => null)]);
    appUse = use;
    $("#app-failing").replaceChildren(...(use?.failing?.length ? [failingAlerts(use.failing)] : []));
    loadOwnApps();
    loadChitChats();
    loadMailchimp();
    loadQuickBooks();
    // The menu's count: apps waiting for review, plus apps whose alerts are failing.
    const failingCount = use?.failing?.length ?? 0;
    if (appStatus === "in-review") setBadge("apps", apps.length + failingCount);
    else api("POST", "/control/apps", { status: "in-review" }).then((r) => setBadge("apps", r.apps.length + failingCount)).catch(() => {});
    const empty = { "in-review": ["No apps waiting.", "An app shows here as soon as its maker sends it for review."], "on-store": ["No apps on the store yet."], unlisted: ["No apps taken off the store."], draft: ["No apps being made."] }[appStatus];
    $("#apps").replaceChildren(...(apps.length ? apps.map(appCard) : [emptyState(...empty)]));
  } catch (failure) {
    $("#apps").replaceChildren(emptyState("Couldn't read the app store.", failure.message));
  }
}

/** Colophon's own apps: on the store or what each still waits for, and how many shops added it. */
const OWN_APP_NEEDS = { secret: "waiting for the platform's app secret", company: "waiting for its company's app keys", zapier: "waiting to be put on Zapier" };
function loadOwnApps() {
  const slot = $("#own-apps");
  api("POST", "/control/own-apps").then(({ apps }) => {
    if (!apps.length) return slot.replaceChildren();
    const state = (a) => {
      if (a.onStore) return pill("success", "on the store");
      if (a.takenOff) return pill("warning", "taken off by the team");
      return pill("info", OWN_APP_NEEDS[a.needs] ?? "not on the store yet");
    };
    fill(slot, el("div", { className: "cr-head", style: "margin-top: 32px" }, el("h2", { textContent: "Colophon's apps" })),
      table({
        caption: "Colophon's own apps",
        rows: apps,
        columns: [
          { header: "App", lead: true, render: (a) => el("p", { className: "cr-title", textContent: a.title }) },
          { header: "Shops", render: (a) => (appUse ? plural(appUse.byApp?.[a.appId]?.shops ?? 0, "shop") : "") },
          { header: "", end: true, render: state },
        ],
      }));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
}

/** Colophon's own Chit Chats app (26.11): each connected shop's orders waiting for tracking and its problems. */
function loadChitChats() {
  const slot = $("#chitchats");
  readChitChats().then(({ ready, shops, waitingDays }) => {
    const head = el("div", { className: "cr-head", style: "margin-top: 32px" }, el("h2", { textContent: "Chit Chats" }));
    if (!shops.length) return slot.replaceChildren(head, el("p", { className: "rp-hint", textContent: ready ? "No shop has connected Chit Chats yet." : "Chit Chats isn't switched on yet." }));
    const state = (s) => {
      if (s.lastProblem) return el("div", {}, pill("danger", "Chit Chats refused the details"), meta(s.lastProblem.words, s.lastProblem.at ? `since ${dateOnly(s.lastProblem.at)}` : null));
      if (s.problems) return el("div", {}, pill("warning", plural(s.problems, "order") + " not sent over"), ...s.problemOrders.map((p) => meta(`#${p.orderNumber}: ${p.words ?? "no reason given"}`)));
      return pill("success", "working");
    };
    fill(slot, head,
      ready ? null : el("p", { className: "rp-hint", textContent: "Chit Chats isn't switched on yet: nothing is sent until it is." }),
      table({
        caption: "Shops using Chit Chats",
        rows: shops,
        open: (s) => inspectShop(s.shopId),
        columns: [
          { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.connectedAt ? `since ${dateOnly(s.connectedAt)}` : null, s.emailsOff ? "emails off" : null)) },
          { header: "Waiting for tracking", render: (s) => (s.waiting ? el("div", {}, el("p", { textContent: plural(s.waiting, "order") }), s.late ? pill("warning", `oldest over ${waitingDays} days`) : null) : "none") },
          { header: "", end: true, render: state },
        ],
      }));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
}

/** Colophon's own Mailchimp app: each shop that added it, where it stands, readers added and Mailchimp's last refusal. */
function loadMailchimp() {
  const slot = $("#mailchimp");
  api("POST", "/control/mailchimp").then(({ ready, shops, counts }) => {
    const head = el("div", { className: "cr-head", style: "margin-top: 32px" }, el("h2", { textContent: "Mailchimp" }));
    if (!shops.length) return slot.replaceChildren(head, el("p", { className: "rp-hint", textContent: ready ? "No shop has connected Mailchimp yet." : "Mailchimp isn't switched on yet." }));
    const state = (s) => {
      if (s.lastProblem) return el("div", {}, pill("danger", "Mailchimp refused"), meta(s.lastProblem.words, s.lastProblem.at ? `since ${dateOnly(s.lastProblem.at)}` : null));
      if (s.stage === "choose") return pill("info", "picking an audience");
      if (s.stage !== "connected") return pill("info", "connecting");
      return pill("success", "working");
    };
    fill(slot, head,
      el("p", { className: "rp-hint", textContent: [plural(counts.connected, "shop") + " connected", counts.problems ? plural(counts.problems, "problem") : null, ready ? null : "switched off: nothing syncs until it's on"].filter(Boolean).join(" · ") }),
      table({
        caption: "Shops using Mailchimp",
        rows: shops,
        open: (s) => inspectShop(s.shopId),
        columns: [
          { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.connectedAt ? `since ${dateOnly(s.connectedAt)}` : null)) },
          { header: "Audience", render: (s) => s.audience ?? "none yet" },
          { header: "Readers added", render: (s) => String(s.added) },
          { header: "Last sync", render: (s) => (s.lastSyncAt ? when(s.lastSyncAt) : "not yet") },
          { header: "", end: true, render: state },
        ],
      }));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
}

/** The QuickBooks link: each shop that connected a company, lost connections first, and when sales last went. */
const QUICKBOOKS_OFF = { off: "QuickBooks isn't switched on yet.", "no-keys": "QuickBooks is switched on but has no Intuit keys yet.", broken: "QuickBooks is off: its settings don't go together." };
function loadQuickBooks() {
  const slot = $("#quickbooks");
  api("POST", "/control/quickbooks").then(({ switchedOn, shops, counts }) => {
    const head = el("div", { className: "cr-head", style: "margin-top: 32px" }, el("h2", { textContent: "QuickBooks" }));
    if (!shops.length) return slot.replaceChildren(head, el("p", { className: "rp-hint", textContent: QUICKBOOKS_OFF[switchedOn] ?? "No shop has connected QuickBooks yet." }));
    const state = (s) => {
      if (s.state === "lost") return el("div", {}, pill("danger", "connection lost"), meta(s.disconnectedAt ? `since ${dateOnly(s.disconnectedAt)}` : null, "the press was emailed"));
      if (s.state === "disconnected") return pill("info", "disconnected by the press");
      if (s.behind) return pill("warning", "nothing sent in 2 days");
      if (s.endsOn) return el("div", {}, pill("warning", "connection ending"), meta(`on ${dateOnly(`${s.endsOn}T12:00:00`)}`));
      return pill("success", "working");
    };
    fill(slot, head,
      el("p", { className: "rp-hint", textContent: [plural(counts.connected, "shop") + " connected", counts.lost ? `${counts.lost} lost` : null, switchedOn === "on" ? null : QUICKBOOKS_OFF[switchedOn]].filter(Boolean).join(" · ") }),
      table({
        caption: "Shops using QuickBooks",
        rows: shops,
        open: (s) => inspectShop(s.shopId),
        columns: [
          { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.connectedAt ? `since ${dateOnly(s.connectedAt)}` : null)) },
          { header: "Company", render: (s) => el("div", {}, el("p", { textContent: s.company ?? "unnamed" }), s.sandbox ? meta("test company") : null) },
          { header: "Sales sent up to", render: (s) => (s.lastSentDay ? dateOnly(`${s.lastSentDay}T12:00:00`) : "not yet") },
          { header: "", end: true, render: state },
        ],
      }));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
}

/** Apps whose alerts gave up in the last week (26.4), each with one "Send again" for once the maker has fixed their end. */
function failingAlerts(failing) {
  return el("div", { className: "rp-alerts" }, ...failing.map((row) => {
    const name = row.appName ?? row.appId;
    const again = button("Send again", "secondary");
    again.addEventListener("click", async () => {
      again.disabled = true;
      try {
        const { resent } = await api("POST", "/control/app-use/resend", { appId: row.appId });
        status.textContent = `${name}: ${plural(resent, "alert")} sent again.`;
        await loadApps();
      } catch (failure) {
        status.textContent = failure.message;
        again.disabled = false;
      }
    });
    return el("div", { className: "rp-alert", dataset: { tone: "warning" } },
      el("span", { className: "rp-alert-glyph", ariaHidden: "true", textContent: "!" }),
      el("span", { className: "rp-alert-text" },
        el("strong", { className: "rp-alert-title", textContent: `${name}'s alerts aren't getting through` }),
        el("span", { className: "rp-alert-detail", textContent: `${plural(row.alerts, "alert")} from ${plural(row.shops, "shop")} gave up this week: the app ${row.lastError ?? "didn't answer"}.` })),
      el("span", { className: "rp-alert-actions" }, again));
  }));
}

/** How many shops an app is on, from the installs; the maker's own test installs counted apart. */
function appReach(appId) {
  const row = appUse?.byApp?.[appId];
  if (!row) return appUse ? "on no shops" : null;
  return [row.shops ? `on ${plural(row.shops, "shop")}` : "on no shops", row.recent ? `${row.recent} new in 30 days` : null, row.testing ? `${row.testing} testing` : null].filter(Boolean).join(", ");
}

/** A permission in the words the press reads before saying yes; one that reaches shoppers' details is marked. */
function permissionLine(scope) {
  const known = appPermissions[scope];
  return el("li", {}, `${known?.words ?? scope} `, known?.personal ? pill("warning", "Personal details") : null);
}

function appCard(app) {
  const d = app.draft ?? app.listing?.details ?? {};
  const actions = [];
  const run = (label, tone, path, ask) => {
    const b = button(label, tone);
    b.addEventListener("click", async () => {
      const reason = ask ? await askBox(ask, { field: "What the maker reads (a sentence)", yes: label }) : null;
      if (ask && !reason) return;
      b.disabled = true;
      try {
        await api("POST", path, { appId: app.appId, ...(reason ? { reason } : {}) });
        status.textContent = `${d.name ?? app.appId}: ${label.toLowerCase()} done.`;
        await loadApps();
      } catch (failure) {
        status.textContent = failure.message;
        b.disabled = false;
      }
    });
    actions.push(b);
  };
  if (app.status === "in-review") {
    run("Approve", "primary", "/control/apps/approve", null);
    run("Send back", "secondary", "/control/apps/send-back", `Send ${d.name ?? "this app"} back to its maker.`);
  }
  if (app.onStore) run("Take off the store", "ghost", "/control/apps/unlist", `Take ${app.listing?.details?.name ?? d.name ?? "this app"} off the store.`);
  const [tone, words] = APP_WORDS[app.status] ?? ["neutral", app.status];
  const scopes = d.scopes ?? [];
  return sheet({
    title: d.name ?? app.appId,
    tone, pillWords: words,
    metaParts: [app.makerEmail, app.status === "in-review" || app.status === "draft" ? null : appReach(app.appId), d.supportEmail && d.supportEmail !== app.makerEmail ? `help: ${d.supportEmail}` : null, app.updatedAt ? `updated ${dateOnly(app.updatedAt)}` : null],
    body: [
      d.tagline ? el("p", { className: "cr-body", textContent: d.tagline }) : null,
      d.description ? el("p", { className: "cr-quote", textContent: d.description }) : null,
      el("p", { className: "rp-hint", textContent: [d.website ? d.website : null, d.installAddress ? `adds from ${d.installAddress}` : null, d.alertsAddress ? `alerts to ${d.alertsAddress}` : null, d.returnAddresses?.length ? `returns to ${d.returnAddresses.join(", ")}` : null, d.blockAddress ? `website block "${d.blockName}" from ${d.blockAddress}, ${d.blockHeight} px tall` : null].filter(Boolean).join(" · ") }),
      el("h4", { className: "cr-section", textContent: "Asks to" }),
      scopes.length ? el("ul", { className: "cr-steps" }, ...scopes.map(permissionLine)) : el("p", { className: "rp-hint", textContent: "No permissions." }),
      ...(app.ours || d.brand ? logoPicker(app, d) : []),
      app.draftDiffers ? el("p", { className: "rp-hint", textContent: "Being changed: the store keeps the approved copy until the maker sends it again." }) : null,
      app.review?.sentBack ? el("p", { className: "rp-hint", textContent: `Last sent back ${dateOnly(app.review.sentBack.at)}: ${app.review.sentBack.reason}` }) : null,
      app.unlisted ? el("p", { className: "rp-hint", textContent: `Taken off ${dateOnly(app.unlisted.at)} by ${app.unlisted.by}: ${app.unlisted.reason}` }) : null,
      app.history?.length ? el("details", {}, el("summary", { textContent: "History", style: "min-height: 44px; padding: 11px 0; cursor: pointer" }), history(app.history.slice().reverse().map((h) => `${when(h.at)} · ${h.by ?? "the maker"} · ${h.what}`))) : null,
    ].filter(Boolean),
    actions: el("div", { className: "cr-actions" }, ...actions),
  });
}

// The kit's logos by name (the module also exports the whole kit as BRAND_LOGOS, which isn't a logo).
const KIT_LOGOS = Object.entries(BRAND_LOGOS).filter(([, logo]) => logo?.body).sort((a, b) => a[1].name.localeCompare(b[1].name));

/** The company logo on one of Colophon's own apps, picked from the kit; saved as soon as it's picked, store copy too. */
function logoPicker(app, d) {
  const choices = app.ours ? KIT_LOGOS : KIT_LOGOS.filter(([id]) => id === d.brand);
  const choice = el("select", { className: "rp-select", style: "flex: 0 1 260px; width: auto; min-width: 0" },
    el("option", { value: "", textContent: "No logo", selected: !d.brand }),
    ...choices.map(([id, logo]) => el("option", { value: id, textContent: logo.name, selected: id === d.brand })));
  choice.setAttribute("aria-label", `Company logo for ${d.name ?? app.appId}`);
  choice.addEventListener("change", async () => {
    choice.disabled = true;
    try {
      await api("POST", "/control/apps/brand", { appId: app.appId, brand: choice.value });
      status.textContent = `${d.name ?? app.appId}: ${choice.value ? `shows the ${BRAND_LOGOS[choice.value].name} logo` : "no logo"} on the store.`;
      await loadApps();
    } catch (failure) {
      status.textContent = failure.message;
      choice.value = d.brand ?? "";
      choice.disabled = false;
    }
  });
  return [
    el("h4", { className: "cr-section", textContent: "Company logo" }),
    el("div", { className: "cr-row", style: "gap: 12px; flex-wrap: nowrap" }, brandTile(d.brand), choice),
  ];
}

/** A company logo on one of Colophon's own apps (shared/brand-logos; picked on its review card), as the store shows it. */
function brandTile(brand) {
  const logo = brand && Object.hasOwn(BRAND_LOGOS, brand) && BRAND_LOGOS[brand]?.body ? BRAND_LOGOS[brand] : null;
  if (!logo) return null;
  // Drawn as an image of the kit's own SVG (generated by build.mjs, never anything a maker typed): no markup is inserted.
  const svg = `<svg viewBox="${logo.viewBox}" xmlns="http://www.w3.org/2000/svg"${logo.color ? ` fill="${logo.color}"` : ""}>${logo.body}</svg>`;
  return el("span", { className: "brand-logo brand-logo--sm" }, el("img", { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, alt: `${logo.name} logo`, style: "width: 62%; height: 62%" }));
}

// ── Saved replies (Support): ready answers dropped into a reply, then edited before sending. ──

async function loadSavedReplies() {
  try {
    ({ replies: savedReplies } = await api("GET", "/control/saved-replies"));
  } catch (failure) {
    status.textContent = failure.message;
  }
  showSavedReplies();
}

async function saveReplies(replies) {
  ({ replies: savedReplies } = await api("POST", "/control/saved-replies", { replies }));
  showSavedReplies();
  loadTickets();
}

/** The Saved replies fold under Support: each reply with Delete, then a form to add one. */
function showSavedReplies() {
  $("#saved-replies-count").textContent = savedReplies.length ? String(savedReplies.length) : "";
  const name = el("input", { className: "rp-input", name: "name", maxLength: 60, required: true, placeholder: "Name, for example: How to add a card" });
  const words = el("textarea", { className: "rp-textarea", name: "body", maxLength: 5000, required: true, placeholder: "The reply" });
  const add = button("Save reply", "primary", { type: "submit" });
  const form = el("form", { className: "cr-saved-form" },
    el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Name" }), name),
    el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Reply" }), words), add);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    add.disabled = true;
    try {
      await saveReplies([...savedReplies, { name: name.value, body: words.value }]);
      status.textContent = `Saved "${name.value.trim()}".`;
    } catch (failure) {
      status.textContent = failure.message;
      add.disabled = false;
    }
  });
  const list = savedReplies.map((reply, index) => {
    const remove = button("Delete", "ghost");
    remove.setAttribute("aria-label", `Delete ${reply.name}`);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      try {
        await saveReplies(savedReplies.filter((_, i) => i !== index));
      } catch (failure) {
        status.textContent = failure.message;
        remove.disabled = false;
      }
    });
    return el("div", { className: "cr-saved-item" }, el("div", {}, el("p", { className: "cr-title", textContent: reply.name }), el("p", { className: "cr-meta", textContent: reply.body })), remove);
  });
  $("#saved-replies").replaceChildren(...(list.length ? list : [el("p", { className: "rp-hint", textContent: "None yet. Save the answers you give often." })]), form);
}

/** One conversation on a white sheet (mockup 1g): title, mono lines under it, tools on the right, the messages,
 *  a fold for the rest, and the answer box at the bottom. Support and Account recovery both use it. */
function convo({ title, lines = [], late = false, tools = [], messages = [], fold = null, foot = null }) {
  return el("article", { className: "cr-convo" },
    el("header", { className: "cr-convo-head" },
      el("div", { className: "cr-grow" },
        el("h2", { className: "cr-convo-title", textContent: title }),
        ...lines.filter(Boolean).map((line, i) => el("p", { className: "cr-convo-meta", dataset: late && i === 0 ? { late: "" } : {}, textContent: line }))),
      el("div", { className: "cr-convo-tools" }, ...tools.filter(Boolean))),
    el("div", { className: "cr-convo-thread" },
      ...messages.map((m) => el("div", { className: "cr-bubble", dataset: { from: m.from } },
        el("p", { className: "cr-bubble-meta", textContent: m.meta }),
        el("div", { textContent: m.body })))),
    fold, foot);
}

function ticketCard(ticket) {
  const closed = ticket.status === "closed";
  const run = (btn, work) => async () => {
    btn.disabled = true;
    try { await work(); await loadTickets(); } catch (failure) { status.textContent = failure.message; btn.disabled = false; }
  };
  const answer = el("textarea", { className: "rp-textarea", maxLength: 5000, placeholder: "Write an answer. It is emailed to them." });
  answer.setAttribute("aria-label", `Answer to ${ticket.email}`);
  // Saved replies (mockup 1g): one tap drops the reply into the answer, after anything already written, ready to edit.
  const savedRow = savedReplies.length ? el("div", { className: "cr-saved-row" },
    el("span", { className: "cr-cap", textContent: "Saved replies" }),
    ...savedReplies.map((reply) => {
      const chip = el("button", { type: "button", className: "cr-saved-chip", textContent: reply.name });
      chip.addEventListener("click", () => {
        answer.value = answer.value.trim() ? `${answer.value.trimEnd()}\n\n${reply.body}` : reply.body;
        answer.focus();
      });
      return chip;
    })) : null;
  let replyAttempt;
  const sendReply = () => {
    if (replyAttempt?.body !== answer.value) replyAttempt = { id: ticket.id, body: answer.value, requestId: crypto.randomUUID() };
    return api("POST", "/control/support/answer", replyAttempt);
  };
  const send = button("Send answer", "primary");
  send.addEventListener("click", run(send, async () => {
    await sendReply();
    status.textContent = `Answer emailed to ${ticket.email}.`;
  }));
  const close = button("Close request", "secondary");
  close.addEventListener("click", run(close, async () => {
    await api("POST", "/control/support/close", { id: ticket.id });
    status.textContent = "Request closed.";
  }));
  const shop = ticket.shopId ? allShops.find((s) => s.shopId === ticket.shopId) : null;
  const openIt = shop ? button("Open shop", "secondary") : null;
  openIt?.addEventListener("click", () => openShop(shop));
  const me = auth.currentUser?.email?.toLowerCase() ?? "";
  const assignedToMe = me && ticket.assignee === me;
  const step = (work) => async () => { try { await work(); await loadTickets(); } catch (failure) { status.textContent = failure.message; } };
  // Rarer steps sit under More: send and close in one go, and who is answering.
  const more = moreMenu("this request", [
    closed ? null : { words: "Send answer and close", run: step(async () => {
      await sendReply();
      await api("POST", "/control/support/close", { id: ticket.id });
      status.textContent = `Answer emailed to ${ticket.email}, and the request is closed.`;
    }) },
    me ? { words: assignedToMe ? "Unassign me" : "Assign to me", run: step(async () => {
      await api("POST", "/control/support/assign", { id: ticket.id, assignee: assignedToMe ? null : me });
      status.textContent = assignedToMe ? "Request unassigned." : `Assigned to ${me}.`;
    }) } : null,
  ]);

  // Notes only the team sees, folded under the conversation.
  const notes = ticket.internalNotes ?? [];
  const noteInput = el("input", { className: "rp-input", type: "text", maxLength: 5000, placeholder: "A note for the team. It is never emailed." });
  noteInput.setAttribute("aria-label", "Note for the team");
  const saveNoteBtn = button("Save note", "secondary");
  const saveNote = run(saveNoteBtn, async () => {
    await api("POST", "/control/support/note", { id: ticket.id, body: noteInput.value });
    status.textContent = "Note saved.";
  });
  saveNoteBtn.addEventListener("click", () => (noteInput.value.trim() ? saveNote() : noteInput.focus()));
  const notesFold = el("details", { className: "cr-team-notes" },
    el("summary", { textContent: notes.length ? `Team notes (${notes.length})` : "Add a team note" }),
    el("div", { className: "cr-team-notes-body" },
      ...notes.map((n) => el("p", { className: "cr-meta", textContent: `${n.by} · ${when(n.at)}: ${n.body}` })),
      el("div", { className: "cr-row" }, el("div", { className: "cr-grow" }, noteInput), saveNoteBtn)));
  if (notes.length) notesFold.open = true;

  const [, words] = TICKET_WORDS[ticket.status] ?? ["neutral", ticket.status];
  const who = ticket.pressName ?? setupNote(ticket) ?? ticket.email;
  const late = ticket.status === "open" && ticket.sla?.state === "breached";
  const metaLine = [who, ticket.language === "fr" ? "Reply in French" : ticket.language === "en" ? "Reply in English" : null, `asked ${ago(ticket.openedAt)} ago`, ticket.assignee ? `with ${ticket.assignee}` : null, ticket.status === "open" ? null : words.toLowerCase()].filter(Boolean).join(" · ");
  return convo({
    title: ticket.subject,
    lines: [metaLine, ticket.pressName ? ticket.email : null],
    late,
    tools: [openIt, more],
    messages: ticket.messages.map((m) => ({ from: m.from, meta: `${m.from === "press" ? who : m.by} · ${when(m.at)}`, body: m.body })),
    fold: el("div", { className: "cr-list" }, supportMailStatus(ticket), notesFold),
    foot: closed ? el("p", { className: "rp-hint cr-convo-closed", textContent: "This request is closed. If they write again, it opens here." })
      : el("div", { className: "cr-composer" }, savedRow, answer, el("div", { className: "cr-composer-actions" }, close, send)),
  });
}

// ── Account recovery (accounts/recovery.js): check, approve or deny; after the wait, move it by hand and record it. ──
let recoveryStatus = "waiting";
filterChips("#recovery-filters", (picked) => { recoveryStatus = picked; loadRecoveries(); });
const RECOVERY_WORDS = { waiting: ["warning", "To check"], approved: ["info", "Approved, waiting"], applied: ["success", "Moved"], denied: ["neutral", "Denied"], cancelled: ["neutral", "Stopped"], withdrawn: ["neutral", "Withdrawn"] };

async function loadRecoveries() {
  try {
    const { requests } = await api("POST", "/control/recovery", { status: recoveryStatus });
    if (!requests.length) $("#recoveries").replaceChildren(emptyState("Nothing here."));
    else inboxPane($("#recoveries"), "recoveries", requests, { type: "Recovery", tone: "lilac", who: (r) => r.requesterEmail, at: (r) => r.askedAt, line: (r) => r.details ?? `${r.oldEmail} → ${r.requesterEmail}` }, recoveryCard);
  } catch (failure) {
    status.textContent = failure.message;
  }
}

function recoveryCard(request) {
  const decide = async (clicked, path, body, done) => {
    clicked.disabled = true;
    try {
      await api("POST", path, { id: request.id, ...body });
      status.textContent = done;
      await loadRecoveries();
    } catch (failure) {
      status.textContent = failure.message;
      clicked.disabled = false;
    }
  };
  const words = el("textarea", { className: "rp-textarea", maxLength: 2000, placeholder: "How you checked it's them, or why not. If you deny, this is emailed to them." });
  words.setAttribute("aria-label", `Note or reason for request ${request.id}`);
  const actions = el("div", { className: "cr-composer-actions" });
  if (request.status === "waiting" || request.status === "approved") {
    const deny = button("Deny", "danger");
    deny.addEventListener("click", () => decide(deny, "/control/recovery/deny", { reason: words.value }, `Denied, and ${request.requesterEmail} is told why.`));
    actions.append(deny);
  }
  if (request.status === "waiting") {
    const approve = button("Approve", "primary");
    approve.addEventListener("click", () => decide(approve, "/control/recovery/approve", { note: words.value }, `Approved. Both addresses are told; it can be moved after three days.`));
    actions.append(approve);
  }
  let byHand = null;
  if (request.status === "approved") {
    byHand = el("input", { type: "checkbox" });
    const apply = button("Record as moved", "primary", { disabled: Date.now() < Date.parse(request.holdUntil) });
    apply.addEventListener("click", () => decide(apply, "/control/recovery/apply", { doneByHand: byHand.checked }, `Recorded. Both addresses are told the account has moved.`));
    actions.prepend(el("label", { className: "rp-check cr-grow" }, byHand, "I've moved it by hand"));
    actions.append(apply);
  }
  const [tone, label] = RECOVERY_WORDS[request.status] ?? ["neutral", request.status];
  const steps = request.history ?? [];
  const fold = steps.length ? el("details", { className: "cr-team-notes" },
    el("summary", { textContent: `What happened (${steps.length})` }),
    el("div", { className: "cr-team-notes-body" }, ...steps.map((h) => el("p", { className: "cr-meta", textContent: `${when(h.at)} · ${h.what}${h.by ? ` · ${h.by}` : ""}${h.note ? ` · ${h.note}` : ""}${h.reason ? ` · ${h.reason}` : ""}` })))) : null;
  return convo({
    title: `${request.oldEmail} → ${request.requesterEmail}`,
    lines: [[request.accountId ? "the old address has an account" : "no account uses the old address", `shops: ${(request.shops ?? []).join(", ") || "none"}`, `asked ${ago(request.askedAt)} ago`].join(" · "),
      request.holdUntil ? `can move after ${when(request.holdUntil)}` : null],
    tools: [pill(tone, label)],
    messages: [{ from: "press", meta: `${request.requesterEmail} · ${when(request.askedAt)}`, body: request.details }],
    fold,
    foot: actions.childElementCount ? el("div", { className: "cr-composer" }, words, actions) : null,
  });
}

// ── The breach register (control-room/breaches.js, plan 8.6): written down, marked reported or told, never deleted. ──
async function loadBreaches() {
  try {
    const { breaches, privacyContact } = await api("POST", "/control/breaches");
    $("#privacy-contact").textContent = privacyContact ? `Privacy contact: ${privacyContact}.` : "";
    setBadge("breaches", breaches.filter((b) => b.overdue).length);
    toolChip("breaches", breaches.length ? plural(breaches.length, "entry", "entries") : "None written", null);
    $("#breaches").replaceChildren(...(breaches.length ? breaches.map(breachCard) : [emptyState("Nothing in the register.", "Write one down below as soon as a breach is found.")]));
  } catch (failure) {
    status.textContent = failure.message;
  }
}

$("#breach-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const value = (name) => form.elements.namedItem(name);
  try {
    await api("POST", "/control/breaches/record", {
      foundOn: value("foundOn").value, what: value("what").value, people: value("people").value,
      shops: value("shops").value.split(",").map((id) => id.trim()).filter(Boolean),
      reportedToCommissioner: value("reportedToCommissioner").checked, peopleTold: value("peopleTold").checked,
    });
    form.reset();
    status.textContent = "Written in the breach register.";
    await loadBreaches();
    await loadWaitlist();
    await loadSettings();
    await loadActivity();
  } catch (failure) {
    status.textContent = failure.message;
  }
});

function breachCard(entry) {
  const mark = (label, field) => {
    const marker = button(label, "secondary");
    marker.addEventListener("click", async () => {
      marker.disabled = true;
      try {
        await api("POST", "/control/breaches/update", { id: entry.id, [field]: true });
        await loadBreaches();
      } catch (failure) {
        status.textContent = failure.message;
        marker.disabled = false;
      }
    });
    return marker;
  };
  const settled = entry.reportedToCommissioner && entry.peopleTold;
  const deadlineNote = !entry.reportedToCommissioner && entry.deadlineAt
    ? (entry.overdue ? `72h deadline overdue (${dayOnly(entry.deadlineAt)})` : `Report by ${dayOnly(entry.deadlineAt)}`)
    : null;
  return sheet({
    title: `Found ${dayOnly(entry.foundOn)}`,
    tone: entry.overdue ? "danger" : settled ? "success" : "warning",
    pillWords: entry.overdue ? "72h overdue" : settled ? "Reported and told" : entry.peopleTold ? "People told" : "Open",
    metaParts: [`people: ${entry.people}`, `shops: ${entry.shops.join(", ") || "none"}`,
      deadlineNote,
      entry.reportedToCommissioner ? `reported ${when(entry.reportedAt)}` : "not reported to the Commissioner",
      entry.peopleTold ? `people told ${when(entry.toldAt)}` : "people not told", `kept until at least ${dayOnly(entry.keepUntil)}`].filter(Boolean),
    body: [el("p", { className: "cr-body", textContent: entry.what }), history(entry.history.map((h) => `${when(h.at)} · ${h.what} · ${h.by}${h.note ? ` · ${h.note}` : ""}`))].filter(Boolean),
    actions: el("div", { className: "cr-actions" },
      entry.reportedToCommissioner ? null : mark("Mark reported to the Commissioner", "reportedToCommissioner"),
      entry.peopleTold ? null : mark("Mark people told", "peopleTold")),
  });
}

// ── The run book (control-room/backupPerson.js, plan 8.7): pause releases, roll back a shop, a status note. ──
async function loadEmergency() {
  const state = await api("GET", "/control/emergency");
  const run = (label, path, body, done, variant = "secondary") => {
    const runButton = button(label, variant);
    runButton.addEventListener("click", async () => {
      const extra = await body();
      if (!extra) return;
      runButton.disabled = true;
      try {
        await api("POST", path, extra);
        status.textContent = done;
        await loadEmergency();
      } catch (failure) {
        status.textContent = failure.message;
        runButton.disabled = false;
      }
    });
    return runButton;
  };
  const sure = async (what, yes, danger = false) => ((await askYes(what, { yes, danger })) ? {} : null);
  const sealed = state.role === "backup" && !state.seal;
  // Mockup 1j: each switch is a card with a plain line on what it does, its state as a dot, and one deliberate button.
  const card = (title, words, stateWords, level, ...actions) => el("article", { className: "cr-switch-card" },
    el("h3", { className: "cr-switch-title", textContent: title }),
    el("p", { className: "cr-switch-words", textContent: words }),
    el("div", { className: "cr-switch-foot" },
      el("span", { className: "cr-switch-state", dataset: { level } }, el("span", { className: "cr-dot", dataset: { level }, ariaHidden: "true" }), stateWords),
      ...actions));
  const opener = (label, ...body) => {
    const fold = el("details", { className: "cr-switch-more" }, el("summary", { className: "rp-btn rp-btn-danger rp-btn-sm", textContent: label }), el("div", { className: "cr-switch-form" }, ...body));
    document.addEventListener("click", (event) => { if (fold.open && !fold.contains(event.target)) fold.open = false; });
    return fold;
  };
  const parts = [];
  if (state.role === "backup") {
    parts.push(card("Emergency access", state.seal ? "Every use is emailed to the platform owner." : "Open it only in an emergency. The platform owner is emailed at once.",
      state.seal ? `Open until ${when(state.seal.until)}` : "Shut", state.seal ? "look" : "ok",
      sealed ? run("Open the emergency access", "/control/emergency/open", () => sure("Open the emergency access for 12 hours? The platform owner is emailed.", "Open it", true), "Open. The platform owner has been emailed.", "danger") : null));
  }
  if (!sealed) {
    const win = state.releaseWindow;
    parts.push(card("Pause updates",
      `Stops updates going out to shops. One already running stops before its next shop.${win ? (win.closedNow ? ` The window is closed now: ${win.reason}.` : ` The window next closes ${win.next ? when(win.next) : "later"}.`) : ""}`,
      state.releasesPaused ? `Paused by ${state.releasesPaused.by}` : "Running", state.releasesPaused ? "look" : "ok",
      pauseEvidence(state.releasesPaused),
      state.releasesPaused
        ? run("Resume", "/control/emergency/resume-releases", () => sure("Let updates go out to shops again?", "Resume updates"), "Updates can go out again.", "primary")
        : run("Pause", "/control/emergency/pause-releases", () => sure("Stop every update to shops? One already running stops before its next shop.", "Pause updates", true), "Updates are paused.", "danger")));
    const shopPick = el("select", { className: "rp-select" }, el("option", { value: "", textContent: "Pick a shop" }),
      ...allShops.map((shop) => el("option", { value: shop.shopId, textContent: shop.pressName ?? shop.shopId })));
    shopPick.setAttribute("aria-label", "Shop to roll back");
    const version = el("input", { className: "rp-input", placeholder: "Release, like 1.4.0" });
    version.setAttribute("aria-label", "Release to go back to");
    if (state.rollbackAvailable) parts.push(card("Roll one shop back", "Puts one shop back on an earlier release. It's written in the shop's history.",
      "No shop rolled back", "ok",
      opener("Choose shop…", shopPick, version,
        run("Roll this shop back", "/control/emergency/roll-back", async () => {
          if (!shopPick.value || !version.value.trim()) { (shopPick.value ? version : shopPick).focus(); return null; }
          const name = shopPick.selectedOptions[0]?.textContent ?? shopPick.value;
          const yes = await sure(`Put ${name} back on release ${version.value.trim()}?`, "Roll it back", true);
          return yes ? { shopId: shopPick.value, version: version.value.trim() } : null;
        }, "Rolled back. It's in the shop's history.", "danger"))));
    const note = el("textarea", { className: "rp-textarea", maxLength: 500, value: state.statusNote?.text ?? "", placeholder: "What shops and shoppers see on the status page" });
    note.setAttribute("aria-label", "Note on the status page");
    const posted = Boolean(state.statusNote?.text);
    parts.push(card("Note on the status page", posted ? state.statusNote.text : "Tell shops and shoppers something is wrong, and when it's fixed.",
      posted ? "Showing now" : "Nothing posted", posted ? "look" : "ok",
      opener(posted ? "Change the note…" : "Write a note…", note,
        el("div", { className: "cr-actions" },
          posted ? run("Take it down", "/control/emergency/status-note", () => ({ text: "" }), "The note is down.", "ghost") : null,
          run("Post on the status page", "/control/emergency/status-note", () => (note.value.trim() ? { text: note.value } : (note.focus(), null)), "The status page shows the note.", "primary")))));
  }
  $("#emergency").replaceChildren(...parts);
  toolChip("runbook", state.releasesPaused ? "Updates paused" : "Updates running", state.releasesPaused ? "apricot" : null);
  return state;
}


// ── Sign-ups and the waitlist (plan 9.5): invite someone and they skip the daily line; Try again for a stuck shop. ──
const when = (at) => (at ? new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");
const MAKING_TONE = { queued: "info", making: "info", failed: "danger", stopped: "danger" };

async function invite(address, clicked) {
  if (clicked) clicked.disabled = true;
  try {
    const { email, sent } = await api("POST", "/control/invite", { email: address });
    await loadWaitlist();
    status.textContent = sent ? `Invite sent to ${email}.` : `${email} was already invited. Nothing new was sent.`;
  } catch (failure) {
    status.textContent = failure.message;
    if (clicked) clicked.disabled = false;
  }
}

async function loadOpeningDoctor() {
  const doctorHost = $("#opening-doctor");
  const rescueHost = $("#opening-rescue");
  if (!doctorHost) return;
  try {
    const data = await api("GET", "/control/opening-doctor");
    doctorHost.replaceChildren(renderOpeningDoctor({ data, el, button, pill, onRefresh: loadOpeningDoctor }));
    if (rescueHost) {
      const stuckNode = renderStuckSignups({
        stuckSignups: data.stuckSignups ?? [],
        el,
        button,
        pill,
        onForceResume: async (shopId) => {
          try {
            await api("POST", "/control/opening-rescue/force-resume", { shopId });
            status.textContent = `${shopId} re-queued to finish opening.`;
            await loadOpeningDoctor();
            await loadWaitlist();
          } catch (failure) {
            status.textContent = failure.message;
          }
        },
        onResendWelcome: async (shopId) => {
          try {
            const res = await api("POST", "/control/opening-rescue/resend-welcome", { shopId });
            status.textContent = `Welcome email resent to ${res.to ?? shopId}.`;
          } catch (failure) {
            status.textContent = failure.message;
          }
        },
      });
      rescueHost.replaceChildren(...(stuckNode ? [stuckNode] : []));
    }
  } catch (failure) {
    doctorHost.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message }));
  }
}

// Shops › Getting started: the board (gettingStarted.js, ui/shopsUi.js), read when its tab opens and on Refresh.
let startingRead = false;
async function loadStarting(fresh = false) {
  if (startingRead && !fresh) return;
  startingRead = true;
  const host = $("#starting-board");
  if (!host.childElementCount) host.replaceChildren(el("div", { className: "cr-board", ariaHidden: "true" }, ...Array.from({ length: 4 }, () => el("div", { className: "cr-board-col cr-wait" }, el("i"), el("i")))));
  try {
    const [board, { people }] = await Promise.all([api("GET", "/control/getting-started"), api("GET", "/control/waitlist")]);
    const waiting = people.filter((person) => !person.invited);
    const coming = board.setup.length;
    $("#starting-line").textContent = coming ? `${plural(coming, "shop")} on ${coming === 1 ? "its" : "their"} way to opening` : "Nobody is on their way to opening right now";
    fill(host, renderBoard({ el, button, waiting, board,
      onInvite: async (person, clicked) => { await invite(person.email, clicked); loadStarting(true); },
      onHelp: (card) => writeTo(card, (owner, me) => ({ subject: "Can I help you open your shop?", body: `Hi${owner ? ` ${owner}` : ""},\n\nYou’re part-way through setting up ${card.name}. Is anything in the way? Tell me where you’re stuck and I’ll help you get it open.\n\n${me}` })) }),
    board.unread.length ? el("p", { className: "cr-foot-note", textContent: `Couldn’t read ${board.unread.join(", ")} just now.` }) : null);
  } catch (failure) {
    startingRead = false;
    const again = button("Try again", "secondary");
    again.addEventListener("click", () => loadStarting(true));
    host.replaceChildren(emptyState("The board couldn’t be read", failure.message), el("div", { className: "cr-state-act" }, again));
  }
}

let waitlistCount = 0;
async function loadWaitlist() {
  loadOpeningDoctor();
  try {
    const { waiting, people, inTheMaking } = await api("GET", "/control/waitlist");
    waitlistCount = waiting;
    if (lastToday && !lastToday.faces?.length) renderToday();
    $("#waitlist-summary").textContent = `${waiting === 1 ? "One person is" : `${waiting} people are`} waiting for an invite, and ${plural(inTheMaking.length, "shop")} ${inTheMaking.length === 1 ? "is" : "are"} being made.`;
    const retryAllBtn = $("#retry-all-stuck");
    const stuckIds = inTheMaking.filter((s) => s.canRetry && s.status !== "plan-change-stopped").map((s) => s.shopId);
    if (retryAllBtn) {
      retryAllBtn.hidden = !stuckIds.length;
      retryAllBtn.textContent = `Retry all stuck (${stuckIds.length})`;
      retryAllBtn.onclick = async () => {
        retryAllBtn.disabled = true;
        try {
          const res = await api("POST", "/control/bulk", { action: "retry-signups", shopIds: stuckIds });
          status.textContent = `Retried ${res.succeeded} stuck sign-up(s)${res.failed ? ` (${res.failed} failed)` : ""}.`;
          await loadWaitlist();
        } catch (failure) { status.textContent = failure.message; }
        retryAllBtn.disabled = false;
      };
    }
    $("#making").replaceChildren(...(inTheMaking.length ? inTheMaking.map((shop) => {
      const retry = button("Try again", "primary", { hidden: ["queued", "making"].includes(shop.status) });
      retry.addEventListener("click", async () => {
        retry.disabled = true;
        try {
          await api("POST", "/control/retry", { shopId: shop.shopId });
          status.textContent = `${shop.pressName}: trying again.`;
          await loadWaitlist();
        } catch (failure) {
          status.textContent = failure.message;
          retry.disabled = false;
        }
      });
      return sheet({
        title: shop.pressName,
        tone: shop.canRetry ? "danger" : shop.waitingSince ? (shop.waitedTooLong ? "warning" : "info") : MAKING_TONE[shop.status] ?? "warning",
        pillWords: shop.status === "plan-change-stopped" ? "plan change stopped" : shop.waitingSince ? "waiting on its web address" : shop.status,
        metaParts: [shop.shopId, shop.ownerEmail, `started ${when(shop.createdAt)}`, shop.waitingSince ? `waiting since ${when(shop.waitingSince)}${shop.waitedTooLong ? ", over a day" : ""}` : null].filter(Boolean),
        body: shop.message ? [el("p", { className: "cr-body", textContent: shop.message })] : [],
        actions: el("div", { className: "cr-actions" }, retry.hidden ? null : retry),
      });
    }) : [emptyState("No shop is being made right now.", "A new press's shop shows here while the shop maker builds it, usually for about a minute.")]));
    $("#waitlist").replaceChildren(people.length ? table({
      caption: "The waitlist",
      rows: people,
      columns: [
        { header: "Shop", lead: true, render: (person) => el("div", {}, el("p", { className: "cr-title", textContent: person.press || person.name || person.email }), person.press && person.name ? meta(person.name) : null) },
        { header: "Email", render: (person) => person.email },
        { header: "Wants", render: (person) => PLAN_WORDS[person.plan] ?? person.plan ?? "?" },
        { header: "Joined", render: (person) => el("span", { className: "rp-mono", textContent: when(person.joinedAt) }) },
        { header: "", end: true, render: (person) => {
          if (person.invited) return pill("success", "Invited");
          const send = button("Invite", "secondary");
          send.addEventListener("click", () => invite(person.email, send));
          return send;
        } },
      ],
    }) : emptyState("Nobody is on the waitlist yet.", "People who join from the waitlist page show here, oldest first."));
  } catch (failure) {
    status.textContent = failure.message;
  }
}

$("#invite-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  await invite(form.email.value, form.querySelector("button"));
  form.reset();
});

// ── Platform settings (plan 9.4): sign-up, the daily cap, prices, trial, founding offer, pay as you sell. ──
// Money shows in dollars and the pay-as-you-sell share as a percent; the server keeps cents and hundredths of a percent.
const toShown = (field, value) => (field.kind === "cents" ? (value / 100).toFixed(2) : field.kind === "basisPoints" ? String(value / 100) : String(value));
const fromShown = (field, text) => (field.kind === "cents" || field.kind === "basisPoints" ? Math.round(Number(text) * 100) : Number(text));
let settingsFields = [];

async function loadSettings() {
  try {
    const { fields, values, defaults, updatedAt, updatedBy } = await api("GET", "/control/settings");
    settingsFields = fields;
    // The switches stack first, then the number boxes in a grid, so a short tick box never sits in a column beside a tall field.
    const rendered = fields.map((field) => {
      const changed = values[field.path] !== defaults[field.path];
      const normally = changed ? `Normally ${field.kind === "yesNo" ? (defaults[field.path] ? "on" : "off") : toShown(field, defaults[field.path])}.` : "";
      // Who a change reaches (services/settings.js `reach`), so a fee or trial length that leaves today's shops alone doesn't look failed.
      const words = [field.reach, normally].filter(Boolean).join(" ");
      const note = words ? el("span", { className: "rp-hint", textContent: words }) : null;
      if (field.kind === "yesNo") {
        // A switch is named by a short phrase; what each side means goes in the line under it.
        const paren = /^(.*?)\s*\((.*)\)$/.exec(field.label);
        const colon = !paren && field.label.indexOf(": ") > 0 ? [field.label, field.label.slice(0, field.label.indexOf(": ")), field.label.slice(field.label.indexOf(": ") + 2)] : null;
        const [, short, detail] = paren ?? colon ?? [field.label, field.label, ""];
        const detailWords = detail ? `${detail[0].toUpperCase()}${detail.slice(1)}` : "";
        return el("div", { className: "rp-field" }, el("label", { className: "rp-check" }, el("input", { type: "checkbox", name: field.path, checked: values[field.path] }), short),
          detailWords ? el("span", { className: "rp-hint", textContent: detailWords }) : null, note);
      }
      // A fee's label already names its currency (CAD, USD); a share's says "percent". Only a bare amount gets a unit.
      const unit = field.kind === "cents" && !/\b(CAD|USD)\b/.test(field.label) ? " ($)" : field.kind === "basisPoints" && !/percent/i.test(field.label) ? " (%)" : "";
      const step = field.kind === "whole" ? "1" : "0.01";
      const id = `setting-${field.path.replace(/[^\w]+/g, "-")}`;
      return el("div", { className: "rp-field" }, el("label", { className: "rp-label", htmlFor: id, textContent: `${field.label}${unit}` }),
        el("input", { id, className: "rp-input", type: "number", name: field.path, value: toShown(field, values[field.path]), step, min: toShown(field, field.min), max: toShown(field, field.max), required: true, inputMode: "decimal" }),
        note);
    });
    const switches = rendered.filter((_, i) => fields[i].kind === "yesNo");
    const numbers = rendered.filter((_, i) => fields[i].kind !== "yesNo");
    $("#settings-fields").replaceChildren(el("div", { className: "cr-switch-list" }, ...switches), el("div", { className: "cr-form-grid" }, ...numbers));
    $("#settings-updated").textContent = updatedAt ? `Last changed ${when(updatedAt)} by ${updatedBy}` : "Nothing changed yet: these are the platform's defaults.";
  } catch (failure) {
    status.textContent = failure.message;
  }
}

$("#settings-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(settingsFields.map((field) => [field.path, field.kind === "yesNo" ? form.elements[field.path].checked : fromShown(field, form.elements[field.path].value)]));
  const save = form.querySelector("button[type=submit]");
  save.disabled = true;
  try {
    const { changed } = await api("POST", "/control/settings", { values });
    await loadSettings();
    await loadActivity();
    status.textContent = changed.length ? `Saved: ${changed.map((c) => settingsFields.find((f) => f.path === c.path)?.label ?? c.path).join("; ")}.` : "Nothing had changed, so nothing was saved.";
  } catch (failure) {
    status.textContent = failure.message;
  }
  save.disabled = false;
});

// ── Activity log (plan 9.9): read only. ──
const ACTIVITY_WORDS = {
  "settings-changed": "changed the platform settings", "waitlist-invite": "invited someone from the waitlist", "payment-reminder": "sent a payment reminder", "saved-replies": "changed the saved replies", "first-sale-tips": "sent first-sale tips", "today-note": "wrote a note on Today", "switch-set": "set a switch", "time-zone-set": "changed a shop's time zone",
  "act-as": "opened the shop's admin as support", "two-step-reset": "turned off two-step sign-in for someone", "test-shop-reset": "reset the test shop's sample data", "test-shop-scenario": "switched the test shop's mode", "google-run-again": "ran a Google step again", "shop-closed": "closed the shop", "shop-reopened": "opened the shop again",
  "newsletter-resumed": "turned the newsletter back on", "fee-change-scheduled": "changed the fee on each order (starts in 30 days)",
  "fee-change-cancelled": "cancelled a waiting fee change", "new-shop-switch": "changed what new shops start with", "signup-retry": "tried making the shop again", "plan-change-retry": "tried the plan change again",
  "access-asked": "asked the press for a yes to make changes",

  "note-added": "added a private note", "note-deleted": "deleted a private note", "tags-set": "changed the shop's tags", "job-run": "ran a job by hand",
  "drift-snoozed": "snoozed a drifting press", "drift-woken": "ended a drifting press's snooze",
  "test-shop-open": "opened a test shop's admin", "bookings-set": "switched Bookings on or off", "ways-set": "switched a way to sell on or off",
  "newsletter-paused": "paused the newsletter", "payments-moved": "moved card payments", "roll-back": "rolled a shop back to an earlier version", "plan-changed": "changed a shop's plan", "trial-started": "started a free trial", "address-live": "put a web address live", "member-deleted-account": "deleted their account", "repair-opened": "opened a repair",
  "address-checked": "checked a web address", "free-address-used": "switched the shop to its free address for now",
  "today-snoozed": "put a line on Today aside", "today-woken": "put a line back on Today",
  "opening-force-resume": "force-resumed a stuck shop opening", "opening-resend-welcome": "resent a shop's welcome email",
};

let lastActivityEntries = [];
/** Security's "Admin sign-ins and actions" (mockup 1j): the newest six lines of the activity log. */
function paintRecentActions(entries) {
  const host = $("#recent-actions");
  if (!host) return;
  if (!entries.length) return host.replaceChildren(el("p", { className: "rp-hint", textContent: "Nothing yet. Every sign-in and change shows here." }));
  host.replaceChildren(el("ul", { className: "cr-recent" }, ...entries.slice(0, 6).map((entry) => el("li", {},
    el("span", { className: "cr-recent-when", textContent: dayOrTime(entry.at) }),
    el("span", { textContent: `${entry.by ?? "The platform"} ${ACTIVITY_WORDS[entry.what] ?? entry.what}${entry.shopId ? ` · ${entry.shopId}` : ""}` })))));
}
const dayOrTime = (at) => {
  const date = new Date(at);
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return `Today ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, days < 7 ? { weekday: "short" } : { month: "short", day: "numeric" });
};

async function loadActivity() {
  try {
    const form = $("#activity-form");
    const shopId = form.shopId.value.trim();
    const by = form.by?.value.trim() ?? "";
    const what = form.what?.value.trim() ?? "";
    const win = form.window?.value ?? "";
    const winHours = { "24h": 24, "7d": 24 * 7, "30d": 24 * 30 }[win] ?? 0;
    const since = winHours ? new Date(Date.now() - winHours * 3_600_000).toISOString() : "";
    const { entries } = await api("POST", "/control/activity", {
      ...(shopId ? { shopId } : {}),
      ...(by ? { by } : {}),
      ...(what ? { what } : {}),
      ...(since ? { since } : {}),
    });
    lastActivityEntries = entries;
    if (!shopId && !by && !what && !since) paintRecentActions(entries);
    $("#activity").replaceChildren(entries.length ? table({
      caption: "Activity log",
      rows: entries,
      columns: [
        { header: "When", render: (entry) => el("span", { className: "rp-mono", textContent: when(entry.at) }) },
        { header: "What", lead: true, render: (entry) => el("div", {}, el("p", { className: "cr-title", textContent: `${entry.by ?? "the platform"} ${ACTIVITY_WORDS[entry.what] ?? entry.what}` }),
          meta(entry.detail?.reason ? `why: ${entry.detail.reason}` : null, ...(entry.detail?.changes ?? []).map((c) => `${c.path}: ${c.from} → ${c.to}`), entry.detail?.email ?? null)) },
        { header: "Shop", render: (entry) => (entry.shopId ? el("span", { className: "rp-mono", textContent: entry.shopId }) : el("span", { className: "rp-hint", textContent: "every shop" })) },
      ],
    }) : emptyState("Nothing yet.", shopId || by || what || since ? "No activity matches these filters." : "What anyone does in the control room is written here."));
  } catch (failure) {
    status.textContent = failure.message;
  }
}

$("#activity-export-csv")?.addEventListener("click", () => {
  downloadCsv("control-room-activity.csv", ["At", "By", "What", "Shop ID", "Detail"],
    lastActivityEntries.map((e) => [e.at, e.by ?? "", e.what, e.shopId ?? "", JSON.stringify(e.detail ?? {})]));
});
$("#activity-export-json")?.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(lastActivityEntries, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: "control-room-activity.json" });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("#activity-form").addEventListener("submit", (event) => {
  event.preventDefault();
  loadActivity();
});

// ── The shell: six places, one page at a time, by the address's #. ──
// Every old address still works: a group's id (#onboarding), a page's own name (#support), or an element id (#test-shop).
const ALIASES = {
  offer: "starters",
  run: "jobs",
  inbox: "support",
  onboarding: "signups",
  churn: "brands-leaving",
  websites: "starters",
  seo: "search",
  features: "shop-types",
  pricing: "settings",
  health: "jobs",
  emails: "emails",
  comms: "messages",
  security: "runbook",
  platform: "jobs",
  "test-shop": "test-lab",
  "at-risk": "brands-leaving",
  "save-list": "brands-leaving",
  "opening-doctor": "signups",
};
const PAGES = [...document.querySelectorAll("[data-page]")];
let shellRole = null;

// Every page of a place gets that place's tabs under its header; a tab with several pages adds a row of pills.
for (const page of PAGES) {
  const id = page.dataset.page;
  const { group, tab } = placeOf(id);
  if (group.tabs.length < 2 || !page.querySelector(".rp-page-header")) continue; // one shop's page has its own top
  const only = id === "runbook" ? { dataset: { admin: "" } } : {}; // the backup person sees this one page and no tabs
  const tabs = el("nav", { className: "cr-tabs", ariaLabel: group.name, ...only },
    ...group.tabs.map((t) => el("a", { href: `#${t.pages[0][0]}`, ...(t === tab ? { ariaCurrent: "page" } : {}) }, t.words, el("span", { className: "cr-tab-count", dataset: { tabTotal: t.pages[0][0] } }))));
  const [first] = tab.pages;
  // Under a hub (Getting started), the pages it leads to show the way back to it.
  const back = tab.hub && id !== first[0] ? el("a", { className: "cr-back-link", href: `#${first[0]}` }, icon("back", 18), first[1]) : null;
  const pills = tab.pages.length > 1 && !tab.hub ? el("nav", { className: "cr-subtabs", ariaLabel: tab.words, ...only },
    ...tab.pages.map(([to, words]) => el("a", { href: `#${to}`, ...(to === id ? { ariaCurrent: "page" } : {}) }, words, el("span", { className: "cr-tab-count", dataset: { tabCount: to } })))) : null;
  page.querySelector(".rp-page-header").after(...[tabs, back, pills].filter(Boolean));
}
for (const [id, n] of Object.entries(pageCounts)) setBadge(id, n);

const RECENT_KEY = "cr:recent-pages";
function readRecentPages() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function recordRecentPage(pageId) {
  if (!pageId) return;
  try {
    const next = [pageId, ...readRecentPages().filter((id) => id !== pageId)].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // storage blocked
  }
}

function inspectShop(shopId, tab = "") {
  if (!shopId || shellRole !== "admin") return;
  openShop({ shopId }, tab);
}

/** Draws the shop in the address on its page. Already there: left as it is, unless `fresh` (the shops were read again). */
function syncShopRoute(fresh = false) {
  const match = shopRoute(location.hash, shellRole, allShops, shopsLoaded);
  if (!match) return;
  const host = $("#shop-page");
  if (match.waiting) { host.replaceChildren(el("div", { className: "cr-tile" }, renderStoryWaiting({ el }))); return; }
  if (match.shop) {
    if (fresh || shopPage?.shopId !== match.shopId || !shopPage.trouble) showShopPage(match.shop);
    return;
  }
  shopPage = null;
  const retry = button("Refresh shops", "secondary");
  const note = el("p", { role: "status", textContent: "Check the link or refresh the list." });
  retry.addEventListener("click", async () => {
    retry.disabled = true;
    note.textContent = "Refreshing…";
    try { await loadShops(); }
    catch { note.textContent = "Could not refresh shops. Try again."; }
    finally { retry.disabled = false; }
  });
  host.replaceChildren(el("a", { className: "cr-back-link", href: "#shops" }, icon("back", 18), "Shops"),
    el("div", { className: "cr-tile cr-empty" }, el("h1", { className: "cr-todo-title", textContent: "Shop unavailable" }), el("p", { className: "cr-todo-why", textContent: `No shop goes by “${match.shopId}”.` }), note, retry));
}

function pageFor(hash) {
  let id = routeId(hash);
  if (!id) return null;
  if (id === "shop") id = "shops";
  if (id.startsWith("shop/")) id = "shop";
  if (id.startsWith("ticket/")) id = "support";
  id = ALIASES[id] ?? id;
  const page = PAGES.find((p) => p.dataset.page === id) ?? document.getElementById(id)?.closest("[data-page]");
  return page && (shellRole !== "backup" || page.dataset.page === "runbook") ? page : null;
}
function route() {
  if (!shellRole) return;
  const fallback = PAGES.find((p) => p.dataset.page === (shellRole === "backup" ? "runbook" : "today"));
  const page = pageFor(location.hash) ?? fallback;
  for (const p of PAGES) p.hidden = p !== page;
  if (shellRole === "admin" && page.dataset.page !== "shop") recordRecentPage(page.dataset.page);
  const { group } = placeOf(page.dataset.page);
  for (const item of document.querySelectorAll("[data-nav]")) {
    if (item.dataset.nav === group.id) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  }
  $("#topbar-title").textContent = `Colophon · ${page.querySelector(".rp-page-title")?.textContent ?? group.name}`;
  setMenu(false);
  closePalette();
  closeDrawer();
  if (page.dataset.page === "starting") loadStarting();
  // From shops reads every live shop's log, so only once its tab is opened.
  if (page.dataset.page === "shop-emails" && !shopEmailsRead) loadShopEmails();
  // A shared link to one shop (#shop/<id>) opens its page; #ticket/<id> opens one question.
  const id = routeId(location.hash);
  if (id.startsWith("ticket/")) {
    inboxPick.tickets = id.slice("ticket/".length);
    if (ticketStatus === "open") loadTickets();
    else $('#ticket-filters [data-status="open"]').click();
  }
  syncShopRoute();
  // A link to something on the page (the test shop, the stuck sign-ups) scrolls to it, opening "More on Today" if it is in it.
  const target = id === page.dataset.page || /^(shop|ticket)\//.test(id) ? null : document.getElementById(id);
  if (target && target !== page && page.contains(target)) {
    const fold = target.closest("details");
    if (fold) fold.open = true;
    target.scrollIntoView({ block: "start" });
    if (target.matches("form")) target.querySelector("input, textarea")?.focus({ preventScroll: true });
  } else {
    // The browser may already have scrolled to an element that shares the page's name.
    $("#rp-main").scrollTop = 0;
    window.scrollTo(0, 0);
  }
  // On a phone the tabs scroll sideways: the open one comes into view.
  for (const tab of page.querySelectorAll(":is(.cr-tabs, .cr-subtabs) [aria-current]")) {
    const row = tab.parentElement;
    row.scrollLeft = tab.offsetLeft - row.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }
}
window.addEventListener("hashchange", route);

function showShell(role) {
  shellRole = role;
  $("#gate").hidden = true;
  $("#shell").hidden = false;
  $("#view-shops").hidden = role === "backup";
  for (const item of document.querySelectorAll("[data-admin]")) item.hidden = role === "backup";
  for (const item of document.querySelectorAll("[data-backup]")) item.hidden = role !== "backup";
  $("#tabbar").hidden = role === "backup";
  $("#find").hidden = role === "backup";
  const email = auth.currentUser?.email ?? "";
  $("#who").textContent = myName() || email;
  $("#who-email").textContent = email;
  $("#who-face").textContent = (myName() || email).slice(0, 1).toUpperCase();
  route();
}

/** The sign-in card with one step showing, and its own message under the title (empty: none). */
function showGate(id, note = "") {
  shellRole = null;
  shopsLoaded = false;
  allShops = [];
  closeDrawer();
  $("#shell").hidden = true;
  $("#gate").hidden = false;
  for (const view of ["#view-wait", "#view-signin"]) $(view).hidden = view !== id;
  gateNote(note);
}
function gateNote(words = "") {
  $("#gate-note-words").textContent = words;
  $("#gate-note").hidden = !words;
}

// The menu is a drawer below desktop widths.
function setMenu(open) {
  $("#sidebar").dataset.open = String(open);
  $("#scrim").hidden = !open;
  $("#menu-open").setAttribute("aria-expanded", String(open));
  if (open) $("#sidebar .rp-nav-item")?.focus();
}
$("#menu-open").addEventListener("click", () => setMenu(true));
$("#menu-close").addEventListener("click", () => { setMenu(false); $("#menu-open").focus(); });
$("#scrim").addEventListener("click", () => setMenu(false));
$("#sidebar").addEventListener("keydown", (event) => { if (event.key === "Escape" && $("#sidebar").dataset.open === "true") { setMenu(false); $("#menu-open").focus(); } });
$("#sign-out").addEventListener("click", () => signOut(auth));
$("#shortcuts").addEventListener("click", () => openShortcutsModal({ el, button, rootHost: $("#room") }));
$("#tabbar-more").addEventListener("click", () => setMenu(true));

// ── The find bar (Ctrl K or ⌘K): shops, pages and actions; arrow keys and Enter; Esc closes. ──
let palette = null;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
$("#find-key").textContent = isMac ? "⌘K" : "Ctrl K";
function closePalette() {
  if (!palette) return;
  const { root, opener } = palette;
  palette = null;
  root.remove();
  opener?.focus?.();
}
function runFound(item) {
  closePalette();
  if (item.kind === "shop") location.hash = `shop/${encodeURIComponent(item.shopId)}`;
  else if (item.run === "act-as") openPalette("shops");
  else if (item.run === "invite") inviteSomeone();
  else if (item.run === "refresh") load();
  else if (item.run === "appearance") $("#appearance").click();
  else if (item.run === "shortcuts") openShortcutsModal({ el, button, rootHost: $("#room") });
  else if (item.run === "sign-out") signOut(auth);
  else if (location.hash === `#${item.go}`) route();
  else location.hash = item.go;
}
function openPalette(mode = "all") {
  if (shellRole !== "admin") return;
  const opener = palette?.opener ?? document.activeElement;
  closePalette();
  const input = el("input", { className: "cr-palette-input", type: "search", autocomplete: "off", spellcheck: false,
    placeholder: mode === "shops" ? "Which shop?" : "Find a shop, person or page" });
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-controls", "palette-list");
  input.setAttribute("aria-label", mode === "shops" ? "Which shop?" : "Find a shop, person or page");
  const list = el("ul", { className: "cr-palette-list", id: "palette-list", role: "listbox" });
  let found = [];
  let active = 0;
  const KIND_LABEL = { shop: "Shop", recent: "Recent", action: "Do", place: "Go" };
  const show = () => {
    found = findResults(input.value, { shops: allShops, tags: shopTags, recent: readRecentPages(), mode });
    active = Math.min(active, Math.max(found.length - 1, 0));
    fill(list, ...(found.length ? found.map((item, i) => {
      const option = el("li", { id: `palette-${i}`, role: "option", className: "cr-palette-item", dataset: { kind: item.kind } },
        el("span", { className: "cr-palette-kind", textContent: KIND_LABEL[item.kind] ?? "Go" }),
        el("span", { className: "cr-palette-words", textContent: item.words }),
        item.detail ? el("span", { className: "cr-palette-detail", textContent: item.detail }) : null);
      option.setAttribute("aria-selected", String(i === active));
      option.addEventListener("mousedown", (event) => { event.preventDefault(); runFound(item); });
      option.addEventListener("mousemove", () => { if (active !== i) { active = i; show(); } });
      return option;
    }) : [el("li", { className: "cr-palette-none", textContent: "Nothing matches." })]));
    if (found.length) input.setAttribute("aria-activedescendant", `palette-${active}`);
    else input.removeAttribute("aria-activedescendant");
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  };
  input.addEventListener("input", () => { active = 0; show(); });
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); active = (active + 1) % Math.max(found.length, 1); show(); }
    else if (event.key === "ArrowUp") { event.preventDefault(); active = (active - 1 + found.length) % Math.max(found.length, 1); show(); }
    else if (event.key === "Enter" && found[active]) { event.preventDefault(); runFound(found[active]); }
  });
  const box = el("div", { className: "cr-palette", role: "dialog", ariaModal: "true", ariaLabel: "Find" },
    el("div", { className: "cr-palette-field" }, input, el("kbd", { className: "cr-kbd", textContent: "Esc" })), list);
  const scrim = el("div", { className: "cr-palette-scrim" });
  scrim.addEventListener("click", closePalette);
  const root = el("div", { className: "cr-palette-root" }, scrim, box);
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); closePalette(); }
    // Focus stays in the find bar: Tab goes nowhere else while it is open.
    if (event.key === "Tab") { event.preventDefault(); input.focus(); }
  });
  palette = { root, opener };
  $("#room").append(root);
  show();
  input.focus();
}
$("#find").addEventListener("click", () => openPalette());
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !event.altKey && !event.shiftKey) {
    event.preventDefault();
    if (palette) closePalette();
    else openPalette();
  }
});
// Day or night (the Colophon look, colophon.css). Kept in this browser only.
const remember = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { /* storage blocked */ } return null; };
function applyAppearance(appearance) {
  $("#room").dataset.rpAppearance = appearance;
  $("#appearance").setAttribute("aria-pressed", String(appearance === "dark"));
  $("#appearance").textContent = appearance === "dark" ? "Day colours" : "Night colours";
}
let appearance = remember("colophon-control-appearance") ?? (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
applyAppearance(appearance);
$("#appearance").addEventListener("click", () => {
  appearance = appearance === "dark" ? "light" : "dark";
  remember("colophon-control-appearance", appearance);
  applyAppearance(appearance);
});

// Messages show as a toast, and a quiet one goes after a while.
let statusTimer = null;
new MutationObserver(() => {
  clearTimeout(statusTimer);
  if (status.textContent && status.textContent !== "Loading…") statusTimer = setTimeout(() => { status.textContent = ""; }, 10_000);
}).observe(status, { childList: true, characterData: true, subtree: true });

// ── Signing in: Google alone. The server checks it is Google, a listed account and under 12 hours old. ──
// Every failure says what happened in the card itself (signInSteps.js).
const showOnly = showGate;

function googleFailed(error) {
  const words = googleProblem(error?.code);
  if (words) gateNote(words);
}

const googleButton = $("#google");
// Always ask which Google account, so a wrong or old one is never picked silently.
const google = () => { const provider = new GoogleAuthProvider(); provider.setCustomParameters({ prompt: "select_account" }); return provider; };
googleButton.addEventListener("click", async () => {
  gateNote("");
  googleButton.disabled = true;
  googleButton.setAttribute("aria-busy", "true");
  try {
    await signInWithPopup(auth, google());
  } catch (error) {
    googleFailed(error);
  } finally {
    googleButton.disabled = false;
    googleButton.removeAttribute("aria-busy");
  }
});

$("#refresh").addEventListener("click", load);
onAuthStateChanged(auth, (user) => {
  if (user) {
    // Signed in (or kept from last time): "Checking your sign-in…" until the room answers, never the Google button.
    if (!shellRole) showOnly("#view-wait");
    load();
  } else {
    showOnly("#view-signin", $("#view-wait").hidden ? $("#gate-note-words").textContent : "");
  }
});

// ── Support asks before making changes (plan 19.6): "Ask the press", their answer, then "Open their admin" once. ──
const ACCESS_STATE = {
  waiting: ["warning", "Waiting for the press"], approved: ["success", "The press said yes"], declined: ["danger", "The press said no"],
  expired: ["neutral", "Ran out after 24 hours"], used: ["neutral", "Yes used for a visit"],
};

async function showAccess(shop, slot) {
  try {
    const { requests } = await api("POST", "/control/access-requests", { shopId: shop.shopId });
    const latest = requests[0];
    if (!latest) {
      slot.replaceChildren(el("p", { className: "rp-hint", style: "margin-top: 12px", textContent: "To make changes in this shop, ask the press first. They get an email and say yes or no on their account page." }));
      return;
    }
    const [tone, words] = ACCESS_STATE[latest.status] ?? ["neutral", latest.status];
    const open = latest.status === "approved" ? button("Open their admin", "primary") : null;
    open?.addEventListener("click", async () => {
      if (!(await askYes(`Anything you change is changed in ${shop.pressName}'s real shop, and the press sees it in their log.`, { yes: "Open their admin", danger: true }))) return;
      open.disabled = true;
      try {
        const { url } = await api("POST", "/control/act-as", { shopId: shop.shopId, mode: "edit", requestId: latest.id });
        window.open(url, "_blank", "noopener");
        status.textContent = `Logged. ${shop.pressName}'s admin opened in a new tab for 30 minutes, able to make changes. Their yes is used.`;
      } catch (failure) {
        status.textContent = failure.message;
      }
      await showAccess(shop, slot);
    });
    slot.replaceChildren(el("div", { style: "margin-top: 12px" },
      el("div", { className: "cr-row" }, pill(tone, words)),
      meta(`asked by ${latest.by} on ${when(latest.askedAt)}`, latest.reason ? `why: ${latest.reason}` : null, latest.status === "waiting" || latest.status === "approved" ? `until ${when(latest.expiresAt)}` : null),
      open ? el("div", { className: "cr-actions", style: "margin-top: 8px" }, open) : null));
  } catch (failure) {
    slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message }));
  }
}

async function askThePress(shop, clicked, slot) {
  if (!(await askYes(`Ask ${shop.pressName} to let you make changes in their admin for 30 minutes? They get an email and answer on their account page.`, { yes: "Email the press" }))) return;
  clicked.disabled = true;
  try {
    const { emailed } = await api("POST", "/control/act-as", { shopId: shop.shopId, mode: "edit" });
    status.textContent = emailed
      ? `Asked. ${shop.pressName}'s owner has an email; "Open their admin" shows here once they say yes.`
      : `Asked, but the email to ${shop.pressName}'s owner didn't go. They can still answer on their account page.`;
  } catch (failure) {
    status.textContent = failure.message;
  }
  clicked.disabled = false;
  await showAccess(shop, slot);
}

// ── The business side of Today (plan 19.7-19.9): income over time, failed plan payments, why presses leave. Each part
// shows its own trouble in its own place, so one that can't load never hides the others. ──
async function loadBusiness() {
  await Promise.all([loadAtRisk(), loadFairMonths(), loadPaymentTrouble(), loadLeaving(), loadAppsClosing()]);
}

const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  node.append(...children.filter(Boolean));
  return node;
}
const monthWords = (month, style = "short") => new Date(`${month}-15T12:00:00Z`).toLocaleDateString(undefined, { month: style, ...(style === "long" ? { year: "numeric" } : {}), timeZone: "UTC" });
const wholeMoney = (cents, currency) => new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(cents / 100);

/** A tidy top for the income axis: 1, 2 or 5 times a power of ten, in whole currency units. */
function axisTop(cents) {
  const units = Math.max(10, cents / 100);
  const power = 10 ** Math.floor(Math.log10(units));
  const step = [1, 2, 5, 10].find((m) => m * power >= units);
  return step * power * 100;
}

/** The 12 months as bars in inline SVG (mockup 1h): mint bars, this month's in ink, a month's initial under each. */
function incomeChart(months, currency, wide = 720) {
  // Drawn at the width it is shown, so its words keep their size on a phone.
  const width = Math.max(300, Math.round(wide)), height = 240, top = 28, bottom = 28, side = 4;
  const points = months.map((m, i) => ({ ...m, i }));
  const known = points.filter((m) => m.incomeCents !== null);
  const topCents = axisTop(Math.max(...known.map((p) => p.incomeCents), 0));
  const slot = (width - side * 2) / Math.max(1, months.length);
  const barWidth = Math.min(48, slot * 0.72);
  const x = (i) => side + slot * i + (slot - barWidth) / 2;
  const y = (cents) => top + (height - top - bottom) * (1 - cents / topCents);
  const last = known.at(-1);
  const titleId = "income-chart-title";
  const descId = "income-chart-desc";
  const chart = svg("svg", { class: "cr-chart", viewBox: `0 0 ${width} ${height}`, role: "img", "aria-labelledby": `${titleId} ${descId}` },
    svg("title", { id: titleId }, "Monthly income, last 12 months"),
    svg("desc", { id: descId }, last ? `Now ${wholeMoney(last.incomeCents, currency)} a month, from ${last.paying} paying shop${last.paying === 1 ? "" : "s"}.` : "No income recorded yet."),
    ...points.map((p) => {
      const label = svg("text", { class: "cr-chart-axis", x: x(p.i) + barWidth / 2, y: height - 6, "text-anchor": "middle" });
      label.textContent = monthWords(p.month, "narrow");
      if (p.incomeCents === null) return label;
      const isLast = p === last;
      const hover = svg("title");
      hover.textContent = `${monthWords(p.month, "long")}${isLast && p.i === months.length - 1 ? " so far" : ""}: ${wholeMoney(p.incomeCents, currency)} a month, ${p.paying} paying`;
      const h = Math.max(2, y(0) - y(p.incomeCents));
      const value = isLast ? svg("text", { class: "cr-chart-label", x: x(p.i) + barWidth / 2, y: y(0) - h - 8, "text-anchor": "middle" }) : null;
      if (value) value.textContent = wholeMoney(p.incomeCents, currency);
      return svg("g", {},
        svg("rect", { class: isLast ? "cr-chart-bar cr-chart-now" : "cr-chart-bar", x: x(p.i), y: y(0) - h, width: barWidth, height: h, rx: Math.min(8, barWidth / 4) }),
        value, label, hover);
    }));
  // The same numbers as a table, for screen readers.
  const rows = known.map((p) => el("tr", {}, el("th", { scope: "row", textContent: monthWords(p.month, "long") }), el("td", { textContent: wholeMoney(p.incomeCents, currency) }), el("td", { textContent: String(p.paying) })));
  const tableView = el("table", { className: "rp-sr-only" }, el("caption", { textContent: "Monthly income by month" }),
    el("thead", {}, el("tr", {}, el("th", { scope: "col", textContent: "Month" }), el("th", { scope: "col", textContent: "Income a month" }), el("th", { scope: "col", textContent: "Paying shops" }))),
    el("tbody", {}, ...rows));
  return [chart, tableView];
}

/** One of Money's four tiles (mockup 1h): a mono label, the figure, a line under it; tone tints it. */
function fillTile(id, label, value, foot, tone = null) {
  const tile = document.getElementById(id);
  if (!tile) return;
  if (tone) tile.dataset.tone = tone; else delete tile.dataset.tone;
  tile.replaceChildren(
    el("div", { className: "rp-metric-label", textContent: label }),
    el("div", { className: "rp-metric-value", textContent: value }),
    foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);
}

let lastIncome = null;
const chartWidth = () => $("#income-chart").clientWidth || 720;
let resizing = null;
window.addEventListener("resize", () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    const body = $("#income-chart .rp-card-body");
    if (lastIncome?.started && body) body.replaceChildren(...incomeChart(lastIncome.months, lastIncome.currency ?? "CAD", chartWidth()));
  }, 150);
});

async function loadIncome() {
  const box = $("#income-chart");
  try {
    const income = await api("GET", "/control/income");
    const currency = income.currency ?? "CAD";
    fillTile("tile-kept", "Kept this month", wholeMoney(income.kept.cents, currency), `Added by ${income.kept.newPaying} new paying, ${income.kept.upgrades} bigger plan${income.kept.upgrades === 1 ? "" : "s"}`);
    fillTile("tile-lost", "Lost this month", wholeMoney(income.lost.cents, currency), `${income.lost.lost} stopped paying, ${income.lost.downgrades} smaller plan${income.lost.downgrades === 1 ? "" : "s"}`, income.lost.cents ? "alert" : null);
    lastIncome = income;
    renderToday();
    box.replaceChildren(income.started
      ? el("div", { className: "rp-card-body", style: "padding-top: 16px" }, ...incomeChart(income.months, currency, chartWidth()))
      : emptyState("The line starts the first night the platform runs.", "Each night the platform writes down its monthly income; the line grows from there."));
    if (lastRevenueIntel) paintMoneyNumbers();
  } catch (failure) {
    fillTile("tile-kept", "Kept this month", "—", "Couldn't read the income.");
    box.replaceChildren(emptyState(failure.message));
  }
}

// One press's drift watch in its record: the level and reasons, the check-in email, and the snooze with its button.
function driftSection(shop) {
  const d = shop.drift;
  const words = { drifting: "Drifting away", watch: "To watch", fine: "Selling and signing in as usual" };
  return el("div", {},
    el("div", { className: "cr-row" }, pill(d.level === "drifting" ? "danger" : d.level === "watch" ? "warning" : "success", words[d.level] ?? d.level),
      d.snoozedUntil ? pill("neutral", `snoozed until ${dateOnly(d.snoozedUntil)}${d.snoozedBy ? ` by ${d.snoozedBy}` : ""}`) : null),
    meta(...d.reasons, d.checkedInAt ? `check-in email ${dateOnly(d.checkedInAt)}` : null, d.at ? `checked ${dateOnly(d.at)}` : null),
    d.level !== "fine" || d.snoozedUntil ? el("div", { className: "cr-actions" }, snoozeButton(shop.shopId, shop.pressName ?? shop.shopId, d.snoozedUntil ? 0 : 30)) : null,
    shop.moveStuck ? el("p", { className: "rp-hint", textContent: `Their move from the old shop stopped ${shop.moveStuck.days} days ago: still to do ${shop.moveStuck.left.map((t) => t.toLowerCase()).join(", ")}.` }) : null);
}

// Drifting presses: snooze one for a while (it leaves Today and gets no check-in email), or end the snooze.
function snoozeButton(shopId, name, days) {
  const snooze = button(days ? `Snooze ${days} days` : "End snooze", "secondary");
  snooze.addEventListener("click", async () => {
    snooze.disabled = true;
    try {
      await api("POST", "/control/drift-snooze", { shopId, days });
      snooze.textContent = days ? `Snoozed for ${days} days` : "Snooze ended";
      await Promise.all([loadToday(), loadAtRisk(), loadShops()]);
    } catch (failure) {
      snooze.disabled = false;
      window.alert(failure.message);
    }
  });
  return snooze;
}

// Fair till sales by month across every press with the stockroom: is the fair till worth showing new presses?
async function loadFairMonths() {
  const target = $("#fair-months");
  if (!target) return;
  try {
    const { months, presses, unread } = await api("GET", "/control/fair-months");
    const cad = (n) => money(Math.round(n * 100), "CAD");
    const sold = months.filter((m) => m.sales);
    fill(target,
      unread.length ? el("p", { className: "rp-hint", textContent: `Couldn't read ${unread.map((u) => u.pressName).join(", ")}; their sales are left out.` }) : null,
      sold.length ? table({
        caption: `Fair till sales by month, ${plural(presses, "press", "presses")} with the stockroom`,
        columns: [
          { header: "Month", lead: true, render: (m) => monthWords(m.month, "long") },
          { header: "Sales", render: (m) => String(m.sales) },
          { header: "Copies", render: (m) => String(m.copies) },
          { header: "Money", render: (m) => cad(m.amount) },
          { header: "Presses selling", render: (m) => String(m.presses) },
        ],
        rows: [...months].reverse(),
      }) : emptyState("No fair till sales in the last 12 months.", "A press's sales show here once they ring one up at a fair."));
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
  }
}

// Presses at risk: the paying presses drifting or to watch, and the monthly income they bring in.
async function loadAtRisk() {
  const target = $("#at-risk");
  if (!target) return;
  try {
    const [{ presses, drifting, watch, currency }, income] = await Promise.all([api("GET", "/control/at-risk"), api("GET", "/control/income").catch(() => null)]);
    // The nightly income record keeps the money at risk too: each month's last night, oldest first.
    const past = (income?.months ?? []).filter((m) => m.atRisk);
    const trend = past.length > 1
      ? el("p", { className: "rp-hint", textContent: `Money at risk at each month's end: ${past.map((m) => `${m.month} ${money(m.atRisk.cents, currency)} (${plural(m.atRisk.count, "press", "presses")})`).join(" · ")}.` })
      : null;
    const figure = (label, value, foot, tone) => el("div", { className: "rp-card rp-metric" },
      el("div", { className: "rp-metric-label", textContent: label }),
      el("div", { className: "rp-metric-value", textContent: String(value), dataset: tone ? { tone } : {} }),
      foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);
    const numbers = el("div", { className: "rp-kpi-grid", ariaLabel: "Presses at risk in numbers" },
      figure("Drifting away", drifting.count, `${money(drifting.monthlyCents, currency)} a month`, drifting.count ? "danger" : null),
      figure("To watch", watch.count, `${money(watch.monthlyCents, currency)} a month`, watch.count ? "warn" : null));
    fill(target, numbers, trend, presses.length ? table({
      caption: "Presses at risk, most at risk first",
      columns: [
        { header: "Shop", lead: true, render: (p) => el("div", {}, el("p", { className: "cr-title", textContent: p.pressName }), meta(p.shopId, p.ownerEmail)) },
        { header: "Risk", render: (p) => el("div", {}, pill(p.level === "drifting" ? "danger" : "warning", p.level === "drifting" ? "drifting" : "to watch"), p.snoozedUntil ? meta(`snoozed until ${dateOnly(p.snoozedUntil)}`) : null) },
        { header: "Why", render: (p) => meta(...p.reasons, p.checkedInAt ? `check-in email ${dateOnly(p.checkedInAt)}` : null) },
        { header: "A month", render: (p) => el("span", { className: "rp-mono", textContent: money(p.monthlyCents, currency) }) },
        { header: "", render: (p) => snoozeButton(p.shopId, p.pressName, p.snoozedUntil ? 0 : 30) },
      ],
      rows: presses,
    }) : emptyState("No paying press is drifting.", "Every paying press is selling and signing in as usual."));
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
  }
}

async function loadPaymentTrouble() {
  const target = $("#payment-trouble");
  try {
    const { shops } = await api("GET", "/control/payment-trouble");
    setBadge("failed-payments", shops.length);
    if (!shops.length) {
      target.replaceChildren(emptyState("No failed plan payments.", "Every paying shop's card is going through."));
      return;
    }
    const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
    target.replaceChildren(table({
      caption: "Failed plan payments, most urgent first",
      columns: [
        { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.shopId, s.ownerEmail)) },
        { header: "What's wrong", render: (s) => pill(s.open ? "danger" : "warning", s.state) },
        { header: "Since", render: (s) => (s.daysSince === null ? "Not known" : `${days(s.daysSince)} (${dateOnly(s.since)})`) },
        { header: "Time left", render: (s) => (s.daysLeft === null ? "Open while the card is tried again" : `${days(s.daysLeft)}: closes ${dateOnly(s.closesAt)}`) },
        { header: "Reminder", render: (s) => el("div", { className: "cr-remind" }, s.remindedAt && !sameDay(s.remindedAt) ? el("p", { className: "cr-meta", textContent: reminderWords(s.remindedAt) }) : null, reminderControl(s)) },
      ],
      rows: shops,
      open: (s) => inspectShop(s.shopId),
    }));
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
  }
}

async function loadAppsClosing() {
  const target = $("#apps-closing");
  try {
    const { moving = [], shops, closed, retained = [] } = await api("GET", "/control/apps-closing");
    const days = (n) => `${n} day${n === 1 ? "" : "s"}`;
    const shopCell = (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.shopId, s.ownerEmail));
    const bounced = (s) => (s.bounced ? pill("danger", "Email bounced") : null);
    const openRow = (s) => inspectShop(s.shopId);
    // Every shop gets everything (10 November 2026): the shops still being moved, then anything an older plan change
    // left closing (the move keeps it open, so this empties on the first nightly run).
    const movingList = moving.length
      ? table({
        caption: "Shops getting the rest, alphabetical",
        columns: [
          { header: "Shop", lead: true, render: shopCell },
          { header: "Gets", render: (s) => el("div", { className: "cr-tags" }, pill("info", s.gets)) },
          { header: "Where it's at", render: (s) => s.step },
        ],
        rows: moving,
        open: openRow,
      })
      : emptyState("Every shop has everything.", "All shops have the website and the stockroom.");
    const closing = shops.length
      ? table({
        caption: "Apps closing, soonest first",
        columns: [
          { header: "Shop", lead: true, render: shopCell },
          { header: "Closing", render: (s) => el("div", { className: "cr-tags" }, pill("warning", s.apps), bounced(s)) },
          { header: "Closes", render: (s) => `${dateOnly(s.closesAt)} (${days(s.daysLeft)})` },
          { header: "Reminder", render: (s) => (s.reminded ? `Emailed ${dateOnly(s.reminded)}` : "Goes out a week before") },
        ],
        rows: shops,
        open: openRow,
      })
      : null;
    const records = closed.length
      ? table({
        caption: "Closed apps still holding records, stuck ones first",
        columns: [
          { header: "Shop", lead: true, render: shopCell },
          { header: "App", render: (s) => el("div", { className: "cr-tags" }, pill(s.overdue ? "danger" : "neutral", s.app), bounced(s)) },
          { header: "Download until", render: (s) => (s.overdue ? `${dateOnly(s.downloadUntil)} (over)` : `${dateOnly(s.downloadUntil)} (${days(s.daysLeft)})`) },
          { header: "What's next", render: (s) => (s.overdue ? `Waiting to be deleted${s.problem ? `: ${s.problem}` : ""}` : s.warnedAt ? `Last email sent ${dateOnly(s.warnedAt)}` : "Last email 3 days before") },
        ],
        rows: closed,
        open: openRow,
      })
      : null;
    const review = retained.length ? table({
      caption: "Closed shops holding records · " + retained.filter(s => s.attention).length + " need review",
      columns: [
        { header: "Shop", lead: true, render: shopCell },
        { header: "Download until", render: s => s.downloadUntil ? dateOnly(s.downloadUntil) : "Unknown" },
        { header: "Earliest removal", render: s => s.deleteAfter ? dateOnly(s.deleteAfter) : "Unknown" },
        { header: "Warnings", render: s => s.notices.map(n => n.days + " days · " +
          (n.sent ? dateOnly(n.sent) : n.missing ? "Missing" : "No record yet")).join(" / ") },
        { header: "Next step", render: s => el("div", {}, s.shared ? pill("info", "Shared project") : null,
          el("p", { textContent: s.action })) },
      ],
      rows: retained,
      open: openRow,
    }) : null;
    target.replaceChildren(...(review ? [review] : []), movingList, ...(closing ? [closing] : []), ...(records ? [records] : []));
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
  }
}

async function loadLeaving() {
  const target = $("#leaving");
  const saves = $("#save-list");
  try {
    const answer = await api("GET", "/control/leaving");
    const countList = (counts) => el("dl", { className: "cr-facts cr-counts" }, ...answer.reasons.flatMap((r) => [el("dt", { textContent: r.label }), el("dd", { textContent: String(counts[r.id] ?? 0) })]));
    const total = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);
    target.replaceChildren(
      sheet({ title: "This month", tone: "neutral", pillWords: `${total(answer.thisMonth)} answer${total(answer.thisMonth) === 1 ? "" : "s"}`, body: [countList(answer.thisMonth), answer.stayedThisMonth ? el("p", { className: "rp-hint", textContent: `${answer.stayedThisMonth} answered, then kept their plan.` }) : null] }),
      sheet({ title: "The last 6 months", tone: "neutral", pillWords: `${total(answer.lastSixMonths)} answer${total(answer.lastSixMonths) === 1 ? "" : "s"}`, body: [countList(answer.lastSixMonths), answer.stayedLastSixMonths ? el("p", { className: "rp-hint", textContent: `${answer.stayedLastSixMonths} answered, then kept their plan.` }) : null] }),
      sheet({ title: "In their words", tone: "neutral", body: answer.latest.length
        ? answer.latest.map((a) => el("blockquote", { className: "cr-quote" }, meta(a.pressName, a.label, dateOnly(a.at), a.stayed ? "kept their plan" : null), a.words))
        : [el("p", { className: "rp-hint", textContent: "Nobody has left a few words yet." })] }),
    );
    saves.replaceChildren(answer.saveList.length
      ? table({
        caption: "Shops whose plan is set to end, soonest first",
        columns: [
          { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.shopId, s.ownerEmail)) },
          { header: "Why it ends", render: (s) => pill(s.why === "cancelled" ? "warning" : "danger", s.why === "cancelled" ? "Cancelled" : "No card") },
          { header: "Ends", render: (s) => (s.endsAt ? `${dateOnly(s.endsAt)} (${s.daysLeft} day${s.daysLeft === 1 ? "" : "s"})` : "Not known") },
          { header: "What they said", render: (s) => (s.label ? `${s.label}${s.words ? `: ${s.words}` : ""}` : "Nothing") },
        ],
        rows: answer.saveList,
        open: (s) => inspectShop(s.shopId),
      })
      : emptyState("No plan is set to end.", "Nobody has cancelled, and no shop is waiting for a card."));
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
    saves.replaceChildren();
  }
}

// ── Payments and email delivery (plan 19.12): the last 7 days, on the shop's record. ──
function deliveryView(delivery) {
  if (!delivery) return [];
  const { payments, email } = delivery;
  return [
    el("h3", { className: "cr-section", textContent: "Payments and email, last 7 days" }),
    el("dl", { className: "cr-facts" },
      el("dt", { textContent: "Payments" }), el("dd", { textContent: `${payments.received} message${payments.received === 1 ? "" : "s"} from Stripe or Square, ${payments.failed} not passed on` }),
      el("dt", { textContent: "Email" }), el("dd", { textContent: `${email.sent} sent, ${email.bounced} bounced, ${email.complained} marked as spam` })),
  ];
}

// ── Notes and tags (plan 19.13): private to the platform, never in the shop's own log. ──
function tagPills(tags) {
  return tags?.length ? el("div", { className: "cr-tags" }, ...tags.map((tag) => pill("neutral", tag))) : null;
}

async function loadTags() {
  try {
    shopTags = (await api("POST", "/control/notes", {})).tagsByShop ?? {};
    showShops();
  } catch (failure) {
    status.textContent = failure.message;
  }
}

function notesSection(shop) {
  const slot = el("div", { className: "cr-list" }, el("p", { className: "rp-hint", textContent: "Opening the notes…" }));
  const draw = async () => {
    let found;
    try {
      found = await api("POST", "/control/notes", { shopId: shop.shopId });
    } catch (failure) {
      slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message }));
      return;
    }
    const list = found.notes.length
      ? el("ul", { className: "cr-own-notes" }, ...found.notes.map((note) => {
        const remove = button("Delete", "ghost");
        remove.addEventListener("click", async () => {
          if (!(await askYes(`Delete this note on ${shop.pressName}?`, { yes: "Delete", danger: true }))) return;
          remove.disabled = true;
          try {
            await api("POST", "/control/notes/delete", { shopId: shop.shopId, id: note.id });
            status.textContent = "Note deleted. It's in the activity log.";
            await draw();
          } catch (failure) {
            status.textContent = failure.message;
            remove.disabled = false;
          }
        });
        return el("li", {}, el("div", {}, el("p", { textContent: note.words }), meta(when(note.at), note.by)), remove);
      }))
      : null;
    const words = el("textarea", { className: "rp-textarea", maxLength: 1000, rows: 2, placeholder: "Something to remember about this shop. Only your team sees it.", ariaLabel: `New note on ${shop.pressName}` });
    const add = button("Add note", "secondary");
    add.addEventListener("click", async () => {
      if (!words.value.trim()) { status.textContent = "Write the note first."; return; }
      add.disabled = true;
      try {
        await api("POST", "/control/notes/add", { shopId: shop.shopId, words: words.value });
        status.textContent = "Note added.";
        await draw();
      } catch (failure) {
        status.textContent = failure.message;
        add.disabled = false;
      }
    });
    const tagsField = el("input", { className: "rp-input", value: found.tags.join(", "), autocomplete: "off", placeholder: "Tags, with commas between them", ariaLabel: `Tags for ${shop.pressName}` });
    const saveTags = button("Save tags", "secondary");
    saveTags.addEventListener("click", async () => {
      const tags = tagsField.value.split(",").map((t) => t.trim()).filter(Boolean);
      saveTags.disabled = true;
      try {
        const done = await api("POST", "/control/tags", { shopId: shop.shopId, tags });
        shopTags[shop.shopId] = done.tags;
        showShops();
        status.textContent = done.changed ? "Tags saved." : "Those are already the tags.";
        await draw();
      } catch (failure) {
        status.textContent = failure.message;
        saveTags.disabled = false;
      }
    });
    slot.replaceChildren(
      ...(list ? [list] : []),
      el("div", { className: "cr-own-row" }, words, add),
      el("div", { className: "cr-own-row" }, tagsField, saveTags));
  };
  draw();
  return slot;
}

// ── One timeline per shop (plan 19.10): everything recorded about it, newest first, by kind, with Show older. ──
const TIMELINE_WORDS = { billing: "Billing", release: "Releases", health: "Health", support: "Support", switch: "Switches", visit: "Visits", email: "Email", security: "Sign-in safety", other: "Other" };
function timelineSection(shop) {
  let kind = null;
  let next = null;
  const list = el("ul", { className: "cr-history" });
  const more = button("Show older", "secondary", { hidden: true, className: "rp-btn rp-btn-secondary rp-btn-sm cr-timeline-more" });
  const chips = el("div", { className: "rp-tabs cr-toolbar", role: "group", ariaLabel: "Which kind of entries" },
    ...[["", "All"], ...Object.entries(TIMELINE_WORDS)].map(([value, words]) => el("button", { type: "button", className: "rp-tab", textContent: words, dataset: { kind: value } })));
  const page = async (fresh) => {
    if (fresh) { next = null; list.replaceChildren(el("li", { textContent: "Loading…" })); }
    try {
      const found = await api("POST", "/control/timeline", { shopId: shop.shopId, ...(kind ? { kinds: [kind] } : {}), ...(next ? { before: next } : {}) });
      const lines = found.entries.map((e) => el("li", { textContent: `${when(e.at)} · ${TIMELINE_WORDS[e.kind] ?? e.kind} · ${e.words}${e.by ? ` · ${e.by}` : ""}` }));
      if (fresh) list.replaceChildren(...(lines.length ? lines : [el("li", { textContent: "Nothing recorded yet." })]));
      else list.append(...lines);
      next = found.next;
      more.hidden = !next;
    } catch (failure) {
      list.replaceChildren(el("li", { textContent: failure.message }));
      more.hidden = true;
    }
  };
  for (const chip of chips.querySelectorAll("button")) {
    const pressed = chip.dataset.kind === "";
    chip.setAttribute("aria-pressed", String(pressed));
    chip.setAttribute("aria-selected", String(pressed));
    chip.addEventListener("click", () => {
      for (const other of chips.querySelectorAll("button")) {
        other.setAttribute("aria-pressed", String(other === chip));
        other.setAttribute("aria-selected", String(other === chip));
      }
      kind = chip.dataset.kind || null;
      page(true);
    });
  }
  more.addEventListener("click", async () => {
    more.disabled = true;
    await page(false);
    more.disabled = false;
  });
  page(true);
  return el("div", {}, chips, list, more);
}

/** When a shop gets each update: with everyone, a little earlier, or held where it is (fleetRelease.js rings). */
function ringSection(shop, box) {
  if (shop.testShop) return null;
  const sel = el("select", { className: "rp-select", ariaLabel: `When ${shop.pressName} gets updates` },
    ...[["general", "With everyone else"], ["canary", "Early, before the others"], ["pinned", "Hold it where it is"]].map(([v, label]) =>
      el("option", { value: v, textContent: label, selected: (shop.ring || "general") === v })));
  sel.addEventListener("change", async () => {
    sel.disabled = true;
    try {
      await api("POST", "/control/fleet/ring", { shopId: shop.shopId, ring: sel.value });
      await Promise.all([loadShops(), loadFleet()]);
      status.textContent = `Saved. ${shop.pressName} gets updates: ${sel.selectedOptions[0].textContent.toLowerCase()}.`;
    } catch (failure) { status.textContent = failure.message; }
    sel.disabled = false;
  });
  return box("When it gets updates", el("div", { className: "rp-field" }, sel));
}

// ── Enterprise Ops Loaders (E2 Fleet, E3 Revenue Intel, E4 Flags, E6 Team & Incidents) ──
async function loadFleet() {
  const host = $("#fleet-release");
  if (!host) return;
  try {
    const fleet = await api("GET", "/control/fleet");
    paintFleetTiles(fleet);
    fill(host, renderFleetPanel({
      el, pill, fleet,
      onFilterVersion: (ver) => {
        const q = $("#shop-q");
        if (q) q.value = ver === "none" ? "" : ver;
        location.hash = "shops";
        showShops();
      },
    }));
  } catch { host.replaceChildren(); }
}

let lastRevenueIntel = null;
async function loadRevenueIntel() {
  try {
    lastRevenueIntel = await api("GET", "/control/revenue-intel");
    paintMoneyNumbers();
  } catch (failure) {
    fillTile("tile-billed", "Plans billed", "—", failure.message);
  }
}

/** Money's two middle tiles, the folded "More numbers", and the More menu (send the weekly summary now). */
function paintMoneyNumbers() {
  const data = lastRevenueIntel;
  const cur = data.currency || "CAD";
  fillTile("tile-billed", "Plans billed", money(data.mrrCents, cur), `${data.payingCount} paying · ${data.trialCount} on trial`);
  const margin = data.grossMarginPct;
  fillTile("tile-costs", "Running costs", money(data.totalCostCents, cur),
    margin == null ? "Margin unavailable" : `${margin}% kept after costs`,
    margin != null && margin < 60 ? "apricot" : null);
  const income = lastIncome;
  const trials = income?.trials;
  const rows = [
    ["Average per paying shop (" + cur + " plans)", money(data.arpuCents, cur)],
    ["Trials that became paying", trials ? (trials.ended ? `${trials.converted} of ${trials.ended}, last ${trials.days} days` : `none ended in the last ${trials.days} days`) : `${data.trialConversionPct}%`],
    ["Started, last 30 days", String(data.newPaid30d)],
    ["Left, last 30 days", String(data.churned30d)],
    ["Live shops", String(data.liveCount)],
    ["Started this week", data.weeklyDigest?.started?.length ? data.weeklyDigest.started.join(", ") : "none"],
    ["Leaving this week", data.weeklyDigest?.leaving?.length ? data.weeklyDigest.leaving.join(", ") : "none"],
  ];
  const low = data.lowMarginShops ?? [];
  fill($("#revenue-intel"), el("div", { className: "rp-card" },
    el("h2", { className: "cr-card-title", textContent: "This month in numbers" }),
    el("dl", { className: "cr-facts cr-facts-card" }, ...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })])),
    low.length ? el("h3", { className: "cr-card-sub", textContent: "Shops costing 40% or more of their plan" }) : null,
    ...low.map((shop) => el("div", { className: "cr-cost-row" },
      el("span", { textContent: shop.pressName }),
      el("span", { className: "rp-mono", dataset: { tone: shop.marginPct < 20 ? "alert" : "warn" }, textContent: `${money(shop.costCents, cur)} of ${money(shop.revenueCents, cur)}` })))));
  const waiting = data.weeklyDigest?.waiting ?? 0;
  $("#money-more").replaceChildren(moreMenu("money", [{ words: "Download these numbers (CSV)", run: () => $("#revenue-export").click() }, {
    words: waiting ? `Send weekly summary now (${waiting} waiting)` : "Send weekly summary now",
    run: async () => {
      try {
        await api("POST", "/control/jobs/run", { name: "weekly-summary" });
        status.textContent = "Weekly owner summary emailed.";
      } catch (failure) { status.textContent = failure.message; }
    },
  }]));
}
$("#revenue-export")?.addEventListener("click", () => {
  if (!lastRevenueIntel) return;
  downloadCsv("colophon-revenue-intel.csv",
    ["Currency", "MRR", "Paying Shops", "Trials", "ARPU", "Trial Conversion %", "Gross Margin %", "Total Cost"],
    [[lastRevenueIntel.currency, (lastRevenueIntel.mrrCents / 100).toFixed(2), lastRevenueIntel.payingCount, lastRevenueIntel.trialCount, (lastRevenueIntel.arpuCents / 100).toFixed(2), lastRevenueIntel.trialConversionPct, lastRevenueIntel.grossMarginPct ?? "", (lastRevenueIntel.totalCostCents / 100).toFixed(2)]]);
});

async function loadFlags() {
  const host = $("#flags-board");
  if (!host) return;
  try {
    const data = await api("GET", "/control/flags");
    fill(host, renderFlagsPage({
      el, pill, button, data,
      onSetScope: async (flag, scope) => {
        const who = { off: "no shop", test: "the test shops only", canary: "the test shops and canary shops", all: "every shop" }[scope] ?? scope;
        if (!(await askYes(`Set ${flag.label} to ${who}?`, { yes: "Yes, change it", danger: scope === "off" }))) return;
        try {
          const out = await api("POST", "/control/flags/set", { id: flag.id, scope });
          const moved = out.turnedOn ? ` Turned on in ${out.turnedOn.length} shop${out.turnedOn.length === 1 ? "" : "s"}, off in ${out.turnedOff.length}.` : "";
          const stuck = out.problems?.length ? ` ${out.problems.length} couldn't be changed: ${out.problems.map((p) => `${p.pressName} (${p.problem})`).join("; ")}` : "";
          status.textContent = `${flag.label} now reaches ${who}.${moved}${stuck}`;
          await loadFlags();
          // The Bookings and Ways to sell tabs list each shop's switches: show the rollout's change there at once.
          if (flag.id === "bookings") await loadBookingsBeta();
          if (flag.id === "ways-to-sell") await loadWaysBeta();
        } catch (failure) { status.textContent = failure.message; }
      },
      onToggleKillSwitch: async (ks, paused) => {
        if (!(await askYes(paused ? `Pause ${ks.label} for every shop now?` : `Resume ${ks.label} for every shop?`, { yes: paused ? "Pause now" : "Resume", danger: paused }))) return;
        try {
          await api("POST", "/control/flags/set", { id: ks.id, paused });
          status.textContent = `${ks.label} ${paused ? "paused" : "resumed"}.`;
          await loadFlags();
        } catch (failure) { status.textContent = failure.message; }
      },
    }));
  } catch (failure) { host.replaceChildren(emptyState(failure.message)); }
}

async function loadTeam() {
  const host = $("#team-matrix");
  if (!host) return;
  try {
    const { members } = await api("GET", "/control/team");
    fill(host, renderTeamMatrix({ el, pill, members }));
  } catch { host.replaceChildren(); }
}

async function loadIncidents() {
  const host = $("#incidents-box");
  const banner = $("#incident-banner");
  try {
    const data = await api("GET", "/control/incidents");
    if (banner) {
      const top = data.active?.[0];
      banner.hidden = !top;
      if (top) banner.textContent = `Incident (${top.severity}): ${top.title}`;
    }
    if (host) {
      fill(host, renderIncidentConsole({
        el, pill, button, data,
        onOpen: async (payload) => {
          try {
            const opened = await api("POST", "/control/incidents/open", payload);
            status.textContent = opened.told ? `Incident opened. ${opened.told} ${opened.told === 1 ? "shop" : "shops"} emailed; it's on the status page.` : "Incident opened. It's on the status page.";
            await loadIncidents();
          } catch (failure) { status.textContent = failure.message; }
        },
        onUpdate: async (id, state, note) => {
          try {
            const updated = await api("POST", "/control/incidents/update", { id, state, note });
            status.textContent = state === "resolved" ? `Incident resolved.${updated.told ? ` ${updated.told} ${updated.told === 1 ? "shop" : "shops"} told it's fixed.` : ""}` : `Incident marked ${state}.`;
            await loadIncidents();
          } catch (failure) { status.textContent = failure.message; }
        },
      }));
    }
  } catch {
    if (banner) banner.hidden = true;
  }
}

async function loadDomainsFleet() {
  const host = $("#domains-fleet-board");
  if (!host) return;
  try {
    const data = await api("GET", "/control/domains-fleet");
    setBadge("domains-watch", (data.counts?.down ?? 0) + (data.counts?.expiringSoon ?? 0));
    fill(host, renderDomainsFleet({
      el, pill, button, data,
      onInspect: inspectShop,
      onDiagnose: async (d) => {
        try {
          const res = await api("POST", "/control/domain-diagnostics", { shopId: d.shopId, domain: d.domain });
          status.textContent = res.summary || `Checked ${d.domain}.`;
        } catch (failure) { status.textContent = failure.message; }
      },
    }));
  } catch { host.replaceChildren(); }
}

async function loadBackups() {
  const host = $("#backups-board");
  if (!host) return;
  try {
    const data = await api("GET", "/control/backups");
    setBadge("backups", data.counts?.needsReview ?? data.counts?.failingOrStale ?? 0);
    fill(host, renderBackupRadar({
      el, pill, button, data,
      onInspect: inspectShop,
      onRunDrill: async () => {
        try {
          if (!(await askYes("Test one eligible shop backup in an isolated database? The monthly limit still applies.", { yes: "Run restore drill" }))) return;
          const { run } = await api("POST", "/control/jobs/run", { name: "restore-drill" });
          status.textContent = "Restore drill · " + (run.ok ? run.summary || "Check the latest evidence below." : run.error || run.summary || "Failed");
          await loadBackups();
        } catch (failure) { status.textContent = failure.message; }
      },
      onExportCsv: rows => {
        downloadCsv("colophon-backups-dr.csv", ["Shop ID", "Press", "Test", "Backup OK", "Checked", "Website copy", "Stockroom copy", "Oldest age (h)", "Last drill", "Drill OK"],
          rows.map(s => [s.shopId, s.pressName, s.testShop ? "yes" : "no", s.backupOk ? "yes" : "no", s.checkedAt ?? "",
            ...["shop", "stockroom"].map(app => s.copies?.find(copy => copy.app === app)?.at ?? ""),
            s.backupAgeHours ?? "", s.drillAt ?? "", s.drillOk == null ? "" : s.drillOk ? "yes" : "no"]));
      },
    }));
  } catch {
    const retry = button("Retry backup status", "secondary");
    retry.addEventListener("click", () => { retry.disabled = true; loadBackups(); });
    host.replaceChildren(el("p", { role: "alert", textContent: "Backup status is unavailable." }), retry);
  }
}

async function loadDeliverability() {
  const host = $("#deliverability-board");
  if (!host) return;
  try {
    const data = await api("GET", "/control/deliverability");
    setBadge("deliverability", data.pausedCount ?? 0);
    fill(host, renderDeliverabilityDesk({
      el, pill, button, data,
      onInspect: inspectShop,
      onResumeNewsletter: async (s) => {
        if (!(await askYes(`Turn ${s.pressName}'s newsletter back on? Make sure they cleaned their subscriber list first.`, { yes: "Resume newsletter" }))) return;
        try {
          await api("POST", "/control/newsletter/resume", { shopId: s.shopId });
          status.textContent = `${s.pressName}'s newsletter resumed.`;
          await loadDeliverability();
        } catch (failure) { status.textContent = failure.message; }
      },
    }));
  } catch { host.replaceChildren(); }
}

async function loadPricingAudit() {
  const host = $("#pricing-audit");
  if (!host) return;
  try {
    const data = await api("GET", "/control/pricing-audit");
    fill(host, renderPricingAudit({
      el, pill, button, data,
      onInspect: inspectShop,
    }));
  } catch { host.replaceChildren(); }
}

// Global keyboard shortcuts (`g` chord navigation + `?` shortcuts cheatsheet).
let gPrefixAt = 0;
const CHORD_ROUTES = { t: "today", s: "shops", i: "inbox", l: "test-lab", h: "health", f: "flags" };
document.addEventListener("keydown", (event) => {
  if (shellRole !== "admin" || palette || drawer) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target?.isContentEditable) return;
  if (event.key === "?") {
    event.preventDefault();
    openShortcutsModal({ el, button, rootHost: $("#room") });
    return;
  }
  const k = event.key.toLowerCase();
  if (k === "g") { gPrefixAt = Date.now(); return; }
  if (Date.now() - gPrefixAt <= 1000 && CHORD_ROUTES[k]) {
    event.preventDefault();
    gPrefixAt = 0;
    location.hash = CHORD_ROUTES[k];
  }
});

// ── Jobs (plan 19.11): every scheduled job, its last run, and Run now. ──
const everyWords = (minutes) => (minutes < 60 ? `${minutes} min` : minutes < 1440 ? `${minutes / 60} h` : minutes % 1440 === 0 && minutes > 1440 ? `${minutes / 1440} days` : "day");
const tookWords = (ms) => (ms == null ? "" : ms < 1000 ? `${ms} ms` : ms < 60_000 ? `${Math.round(ms / 100) / 10} s` : `${Math.round(ms / 6000) / 10} min`);

/** The service tiles on Health & jobs (mockup 1i): a dot, a name and one mono line each, problems first. */
const HEALTH_ORDER = ["pages", "speed", "errors", "jobs", "repairs", "release", "window", "versions"];
const healthTiles = {};
function healthTile(key, name, level, words) {
  healthTiles[key] = { name, level, words };
  const host = $("#service-status");
  if (!host) return;
  const rank = { problem: 0, look: 1, ok: 2 };
  const keys = HEALTH_ORDER.filter((k) => healthTiles[k]).sort((a, b) => rank[healthTiles[a].level] - rank[healthTiles[b].level] || HEALTH_ORDER.indexOf(a) - HEALTH_ORDER.indexOf(b));
  host.replaceChildren(...keys.map((k) => {
    const t = healthTiles[k];
    return el("div", { className: "cr-status-tile", dataset: { level: t.level } },
      el("span", { className: "cr-dot", dataset: { level: t.level }, ariaHidden: "true" }),
      el("div", {}, el("p", { className: "cr-status-name", textContent: t.name }), el("p", { className: "cr-status-words", textContent: t.words }), t.level === "ok" ? null : el("span", { className: "rp-sr-only", textContent: t.level === "problem" ? "Problem." : "Worth a look." })));
  }));
}
function paintFleetTiles(fleet) {
  const win = fleet?.window ?? {};
  healthTile("window", "Release window", win.open ? "ok" : "look", win.open ? "Open" : `Closed for ${win.reason ?? "quiet hours"}`);
  healthTile("versions", "Shops up to date", fleet?.laggingCount ? "look" : "ok", fleet?.laggingCount ? `${plural(fleet.laggingCount, "shop")} behind` : "All current");
}

async function loadSlo() {
  const host = $("#slo-desk");
  const platformSummary = $("#platform-slo-summary");
  if (!host && !platformSummary) return;
  try {
    const slo = await api("GET", "/control/slo");
    const routes = Array.isArray(slo.routes) ? slo.routes : [];
    const summaryText = `Last ${slo.windowMinutes} min: ${slo.availabilityPct}% available · ${slo.total} requests · p95 ${slo.p95Ms} ms · ${slo.errors5xx} server errors`;
    healthTile("pages", "Shop pages", slo.availabilityPct >= 99.5 ? "ok" : slo.availabilityPct >= 98 ? "look" : "problem", `${slo.availabilityPct}% up, last ${slo.windowMinutes} min`);
    healthTile("speed", "Speed", slo.p95Ms > 2000 ? "look" : "ok", slo.total ? `Most pages under ${slo.p95Ms} ms` : "No visits yet");
    healthTile("errors", "Server errors", slo.errors5xx ? "problem" : "ok", slo.errors5xx ? `${slo.errors5xx} in the last ${slo.windowMinutes} min` : "None");
    if (platformSummary && false) {
      platformSummary.replaceChildren(
        el("div", { className: "rp-card" },
          el("div", { className: "rp-card-body", style: "padding-top: 14px" },
            el("div", { className: "cr-row" },
              el("strong", { className: "cr-grow", textContent: "Platform health & speed" }),
              pill(slo.errors5xx > 0 ? "warning" : "success", `${slo.availabilityPct}% available`)),
            el("p", { className: "rp-hint", textContent: summaryText, style: "margin: 6px 0 0" }))),
      );
    }
    if (!host) return;
    host.replaceChildren(
      el("h2", { className: "cr-card-title", textContent: "Speed and availability" }),
      el("p", { className: "rp-hint", textContent: summaryText }),
      routes.length
        ? table({
            caption: "Speed and availability by address",
            columns: [
              { header: "Address", lead: true, render: (r) => el("span", { className: "rp-mono", textContent: r.route }) },
              { header: "Requests", end: true, render: (r) => String(r.count) },
              { header: "p95 (ms)", end: true, render: (r) => String(r.p95Ms) },
              { header: "Server errors", end: true, render: (r) => String(r.errors5xx) },
            ],
            rows: routes.slice(0, 10),
          })
        : el("p", { className: "rp-hint", textContent: "No requests recorded yet in this window." }),
    );
  } catch (err) {
    if (host) host.replaceChildren(el("p", { className: "rp-hint", textContent: err.message }));
  }
}

async function loadJobs() {
  loadSlo();
  try {
    const { jobs } = await api("GET", "/control/jobs");
    const lateJobs = jobs.filter((j) => j.late).length;
    setBadge("jobs", lateJobs);
    toolChip("jobs", lateJobs ? `${lateJobs} late` : "All on time", lateJobs ? "alert" : "mint");
    const failedJobs = jobs.filter((j) => j.lastRun && !j.lastRun.ok).length;
    healthTile("jobs", "Scheduled jobs", lateJobs || failedJobs ? "problem" : "ok", lateJobs ? `${lateJobs} late` : failedJobs ? `${failedJobs} failed last time` : "All on time");
    renderToday();
    $("#jobs").replaceChildren(jobs.length ? table({
      caption: "Scheduled jobs",
      rows: jobs,
      columns: [
        { header: "Job", lead: true, render: (job) => el("div", {}, el("p", { className: "cr-title", textContent: job.words, title: job.name })) },
        { header: "When", render: (job) => el("span", { className: "rp-mono cr-job-when", textContent: `Every ${everyWords(job.every)}${job.lastRun ? ` · last ${when(job.lastRun.startedAt)}` : ""}${job.lastRun?.ms != null ? ` · took ${tookWords(job.lastRun.ms)}` : ""}` }) },
        { header: "Result", render: (job) => el("div", {},
          job.late ? pill("danger", "Late") : job.never ? el("span", { className: "rp-hint", textContent: "Not run yet" }) : job.lastRun.ok ? pill("success", "Passed") : pill("danger", "Failed"),
          meta(job.lastRun?.ok ? null : job.lastRun?.error ?? null, job.lastSuccessAt && !job.lastRun?.ok ? `last worked ${when(job.lastSuccessAt)}` : null)) },
        { header: "", end: true, render: (job) => {
          if (!job.canRun) return el("span", { className: "cr-job-server", textContent: "Automatic", title: "Runs by itself on the server" });
          const run = button("Run now", "secondary");
          run.classList.add("cr-link-btn");
          run.addEventListener("click", async () => {
            if (!(await askYes(`Run "${job.words}" now?`, { yes: "Run now" }))) return;
            run.disabled = true;
            try {
              const done = await api("POST", "/control/jobs/run", { name: job.name });
              status.textContent = done.run.ok ? `${job.words}: done${done.run.summary ? ` (${done.run.summary})` : ""}.` : `${job.words} failed: ${done.run.error}`;
              await loadJobs();
            } catch (failure) {
              status.textContent = failure.message;
              run.disabled = false;
            }
          });
          return run;
        } },
      ],
    }) : emptyState("No jobs yet."));
  } catch (failure) {
    $("#jobs").replaceChildren(emptyState(failure.message));
  }
}

// ── Shared releases (services/release-runner/shared.js): each run, project by project, and the shops' own pages. ──
const PROJECT_RESULT = {
  shipped: ["success", "Shipped"], "already-on": ["success", "Already on it"], "rolled-back": ["warning", "Went back"],
  "rollback-failed": ["danger", "Couldn't go back"], failed: ["danger", "Failed"], "not-run": ["neutral", "Not run"],
};
async function loadSharedReleases() {
  const target = $("#shared-releases");
  try {
    const { runs } = await api("GET", "/control/shared-releases");
    const newest = runs[0];
    healthTile("release", "Last release", !newest ? "ok" : newest.ok ? "ok" : "problem", !newest ? "None yet" : `${newest.version ?? "?"} ${newest.ok ? "reached every project" : "stopped"}`);
    if (!runs.length) return target.replaceChildren();
    target.replaceChildren(el("h2", { className: "cr-card-title", textContent: "Past updates, project by project" }),
      ...runs.map((run) => sheet({
        title: `Release ${run.version ?? "?"}${run.kind === "shared-first-release" ? " (first)" : ""}`,
        tone: run.ok ? "success" : "danger",
        pillWords: run.ok ? "reached every project" : "stopped",
        metaParts: [when(run.startedAt), plural(run.projects.length, "project")],
        body: [
          run.error ? el("p", { className: "cr-body", textContent: run.error }) : null,
          el("ul", { className: "cr-history" }, ...run.projects.map((p) => {
            const [tone, words] = PROJECT_RESULT[p.status] ?? ["neutral", p.status];
            return el("li", {}, pill(tone, words), el("span", { className: "rp-mono", textContent: ` ${p.projectId}` }),
              meta(p.pagesDone ? `pages out for ${plural(p.pagesDone, "shop")}` : null,
                p.pagesFailed.length ? `pages failed for ${p.pagesFailed.map((f) => `${f.shopId} (${f.error})`).join(", ")}` : null,
                p.error && p.error !== run.error ? p.error : null));
          })),
        ].filter(Boolean),
      })));
  } catch (failure) {
    target.replaceChildren(el("p", { className: "rp-hint", textContent: `Couldn't read the shared releases: ${failure.message}` }));
  }
}

// ── Messages to presses (plan 19.14): a note at the top of shop admins, until its end date. ──
Object.assign(ACTIVITY_WORDS, {
  "press-message-added": "sent a message to presses", "press-message-ended": "ended a message to presses", "data-export": "made a copy of the press's data",
});
const MESSAGE_STATE = { showing: ["success", "Showing"], upcoming: ["info", "Starts later"], ended: ["neutral", "Ended"] };
const audienceWords = (audience) => (audience.all ? "every shop" : audience.plan ? `the ${PLAN_WORDS[audience.plan] ?? audience.plan} plan` : `only ${audience.shopId}`);

async function loadMessages() {
  try {
    const { messages, notices = [] } = await api("GET", "/control/messages");
    const live = messages.filter((m) => m.state === "showing").length;
    toolChip("messages", live ? `${live} showing` : "None showing", live ? "sky" : null);
    $("#messages").replaceChildren(messages.length ? table({
      caption: "Messages to presses",
      rows: messages,
      columns: [
        { header: "Message", lead: true, render: (m) => el("div", {}, el("p", { className: "cr-title", textContent: m.words }), meta(`by ${m.by}`, m.reason ? `why: ${m.reason}` : null, m.notice ? `promised notice: ${NOTICE_WORDS[m.notice.kind] ?? m.notice.kind}, takes effect ${when(m.notice.takesEffect)}` : null, m.endedAt ? `ended by ${m.endedBy}${m.endReason ? `: ${m.endReason}` : ""}` : null)) },
        { header: "Who", render: (m) => el("span", { textContent: `${audienceWords(m.audience)} (${m.reaches} shop${m.reaches === 1 ? "" : "s"})` }) },
        { header: "When", render: (m) => el("span", { className: "rp-mono", textContent: `${when(m.startsAt)} to ${when(m.endedAt ?? m.endsAt)}` }) },
        { header: "State", render: (m) => el("div", { className: "cr-row" }, m.level === "important" ? pill("warning", "Important") : null, pill(...MESSAGE_STATE[m.state])) },
        { header: "", end: true, render: (m) => {
          if (m.state === "ended") return el("span");
          const end = button("End now", "ghost");
          end.addEventListener("click", async () => {
            if (!(await askYes("End this message now? It leaves every shop's admin.", { yes: "End it", danger: true }))) return;
            end.disabled = true;
            try {
              await api("POST", "/control/messages/end", { id: m.id });
              status.textContent = "The message has ended.";
              await loadMessages();
            } catch (failure) {
              status.textContent = failure.message;
              end.disabled = false;
            }
          });
          return end;
        } },
      ],
    }) : emptyState("No messages yet.", "A message you send shows at the top of the shop admins it reaches."));
    $("#notices").replaceChildren(notices.length ? table({
      caption: "Promised notices sent",
      rows: notices,
      columns: [
        { header: "Change", lead: true, render: (n) => el("div", {}, el("p", { className: "cr-title", textContent: NOTICE_WORDS[n.kind] ?? n.kind }), meta(n.words)) },
        { header: "Sent", render: (n) => el("span", { className: "rp-mono", textContent: when(n.sentAt) }) },
        { header: "Takes effect", render: (n) => el("span", { className: "rp-mono", textContent: when(n.takesEffect) }) },
        { header: "Notice", render: (n) => el("span", { textContent: `${n.daysNotice} days` }) },
        { header: "Owners emailed", end: true, render: (n) => el("span", { textContent: String(n.emailed) }) },
      ],
    }) : emptyState("No promised notices yet.", "Send one from the form above before a price rise, a new helper company or a change to the terms."));
  } catch (failure) {
    $("#messages").replaceChildren(emptyState("Couldn't load the messages.", failure.message));
  }
}

const NOTICE_WORDS = { "price-rise": "a price rise", "new-helper": "a new helper company", "terms-change": "a change to the terms" };
$("#message-words").addEventListener("input", (event) => {
  const left = 400 - event.target.value.length;
  $("#message-count").textContent = `${left} character${left === 1 ? "" : "s"} left.`;
});
$("#message-audience").addEventListener("change", (event) => {
  $("#message-shop-field").hidden = event.target.value !== "shop";
  $("#message-shop").required = event.target.value === "shop";
});
$("#message-notice").addEventListener("change", (event) => {
  const promised = event.target.value !== "";
  $("#message-effect-field").hidden = !promised;
  $("#message-effect").required = promised;
  if (promised) $("#message-level").value = "important";
});
$("#message-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const pick = form.audience.value;
  const audience = pick === "all" ? { all: true } : pick === "shop" ? { shopId: form.shopId.value.trim() } : { plan: pick.slice(5) };
  const important = form.level.value === "important" || form.notice.value !== "";
  if (important && !(await askYes(`Also email this once to the owner of each shop on ${audienceWords(audience)}?`, { yes: "Send and email" }))) return;
  const submit = form.querySelector("button[type=submit]");
  submit.disabled = true;
  try {
    const { shops, emailed, failed = [] } = await api("POST", "/control/messages/add", {
      words: form.words.value, level: form.level.value, audience,
      startsAt: form.startsAt.value ? new Date(form.startsAt.value).toISOString() : undefined,
      endsAt: form.endsAt.value ? new Date(form.endsAt.value).toISOString() : undefined,
      ...(form.notice.value ? { notice: form.notice.value, takesEffect: new Date(`${form.takesEffect.value}T12:00:00`).toISOString() } : {}),
    });
    status.textContent = `Sent to ${shops} shop admin${shops === 1 ? "" : "s"}${important ? `, and emailed to ${emailed} owner${emailed === 1 ? "" : "s"}` : ""}.`
      + (failed.length ? ` ${failed.length} shop${failed.length === 1 ? "" : "s"} didn't take it yet (${failed.join(", ")}); they're tried again within the hour.` : "");
    form.reset();
    $("#message-shop-field").hidden = true;
    $("#message-effect-field").hidden = true;
    $("#message-count").textContent = "400 characters left.";
    await loadMessages();
  } catch (failure) {
    status.textContent = failure.message;
  }
  submit.disabled = false;
});

// ── Costs (plan 19.15): this month's Google bill per shop against what it pays, most losing first. ──
/** Money's "Most expensive shops to run" (mockup 1h): the five dearest this month, red when a shop costs more than it pays. */
function paintCostliest(report) {
  const host = $("#costliest");
  if (!host) return;
  const shops = (report.shops ?? []).filter((row) => row.googleCents > 0).sort((a, b) => b.googleCents - a.googleCents).slice(0, 5);
  // Nothing to rank yet: the card steps aside and the income chart takes the full width.
  host.closest(".cr-costliest").hidden = Boolean(report.empty || !shops.length);
  if (report.empty || !shops.length) return host.replaceChildren();
  host.replaceChildren(...shops.map((row) => {
    const line = el("button", { type: "button", className: "cr-cost-row" },
      el("span", { textContent: row.pressName }),
      el("span", { className: "rp-mono", dataset: row.losing ? { tone: "alert" } : {}, textContent: `${money(row.googleCents, report.currency)}${row.losing ? " (more than it pays)" : ""}` }));
    line.addEventListener("click", () => { const shop = allShops.find((s) => s.shopId === row.shopId); if (shop) openShop(shop); });
    return line;
  }));
}

async function loadCosts() {
  const target = $("#costs");
  try {
    const report = await api("GET", "/control/costs");
    paintCostliest(report);
    if (report.empty) {
      target.replaceChildren(emptyState(report.empty, "Switch it on in Google's billing settings, then it fills in by itself."));
      return;
    }
    const inPlans = (cents) => money(cents, report.currency);
    const shops = report.shops.length ? table({
      caption: `Costs per shop, ${report.month}`,
      rows: report.shops,
      open: (row) => inspectShop(row.shopId),
      columns: [
        { header: "Shop", lead: true, render: (row) => el("div", {}, el("p", { className: "cr-title", textContent: row.pressName }), meta(row.shopId, row.testShop ? "test shop" : null, row.otherCurrencies ? `also ${Object.entries(row.otherCurrencies).map(([c, n]) => money(n, c)).join(", ")}` : null)) },
        { header: "Google this month", end: true, render: (row) => el("span", { className: "rp-mono", textContent: inPlans(row.googleCents) }) },
        { header: "Running cost billed", end: true, render: (row) => el("span", { className: "rp-mono", textContent: row.runningMonth ? `${inPlans(row.runningCents)} (${row.runningMonth})` : "none yet" }) },
        { header: "Pays this month", end: true, render: (row) => el("span", { className: "rp-mono", textContent: `${inPlans(row.paidCents)}${row.feeCents ? ` (${inPlans(row.feeCents)} in sales fees)` : ""}` }) },
        { header: "Margin", end: true, render: (row) => el("span", { className: "rp-mono", textContent: row.marginCents === null ? "another currency" : inPlans(row.marginCents) }) },
        { header: "State", render: (row) => (row.losing ? pill("danger", "Losing") : row.losing === false ? pill("success", "Covered") : pill("neutral", "Can't compare")) },
      ],
    }) : emptyState("No shops yet.");
    const others = report.notShops.length ? table({
      caption: "Not a shop",
      rows: report.notShops,
      columns: [
        { header: "Project", lead: true, render: (row) => el("span", { className: "rp-mono", textContent: row.projectId ?? "no project (account charges)" }) },
        { header: "Google this month", end: true, render: (row) => el("span", { className: "rp-mono", textContent: money(row.googleCents, row.currency) }) },
      ],
    }) : null;
    target.replaceChildren(
      el("p", { className: "rp-hint", textContent: `${report.month}: ${report.losing} shop${report.losing === 1 ? "" : "s"} costing more than ${report.losing === 1 ? "it pays" : "they pay"}. Google's whole bill: ${Object.entries(report.totals).map(([c, n]) => money(n, c)).join(", ") || "nothing yet"}.` }),
      shops,
      ...(others ? [el("div", { className: "cr-head" }, el("h2", { textContent: "Not a shop" })), others] : []));
  } catch (failure) {
    target.replaceChildren(emptyState("Couldn't load the costs.", failure.message));
  }
}

// ── Each shop's use in the shared system (services/usage/meters.js): what each shop used of the one Google bill. ──
const gbWords = (n) => (n == null ? "" : n < 0.01 && n > 0 ? "under 0.01 GB" : `${Number(n.toFixed(2))} GB`);
async function loadUsage(month) {
  const target = $("#usage");
  try {
    const report = await api("POST", "/control/usage", month ? { month } : {});
    if (!report.connected) return target.replaceChildren();
    const picker = el("input", { className: "rp-input", type: "month", value: report.month });
    picker.setAttribute("aria-label", "Month");
    picker.addEventListener("change", () => picker.value && loadUsage(picker.value));
    const num = (n, words) => el("span", { className: "rp-mono", textContent: n == null ? "" : words ? words(n) : String(n) });
    target.replaceChildren(
      el("div", { className: "cr-head" }, el("h2", { textContent: "Each shop's use" }), el("div", { className: "rp-field" }, picker)),
      el("p", { className: "rp-hint", textContent: report.reconciled ? `${report.month}'s bill is split: ${money(report.totals.costCents, "CAD")} across ${plural(report.shops.length, "shop")}.` : `${report.month} so far: owners' trackers add up to ${money(report.totals.soFarCents, "CAD")}${report.totals.monthEndCents ? `, heading for about ${money(report.totals.monthEndCents, "CAD")}` : ""}. Each shop's share of the bill is worked out once Google's bill for the month is in (from the 3rd of the next month).` }),
      report.helperCeilingCents == null ? el("span") : helperCeilingLine(report, month),
      report.shops.length ? table({
        caption: `Each shop's use, ${report.month}`,
        rows: report.shops,
        open: (row) => inspectShop(row.shopId),
        columns: [
          { header: "Shop", lead: true, render: (row) => el("div", {}, el("p", { className: "cr-title", textContent: row.pressName }), meta(row.shopId, row.measured ? null : "nothing measured yet")) },
          { header: "Server work", end: true, render: (row) => el("div", {}, num(row.computeGbSeconds, (n) => `${Number(n.toFixed(1))} GB-s`), meta(row.invocations == null ? null : plural(row.invocations, "request"))) },
          { header: "Pages served", end: true, render: (row) => el("div", {}, num(row.egressGb, gbWords), meta(row.fileGb ? `${gbWords(row.fileGb)} of it downloads` : null)) },
          { header: "Files kept", end: true, render: (row) => num(row.storageGb, gbWords) },
          { header: "Emails", end: true, render: (row) => num(row.emails) },
          // Booking reminders by text: their own line on the shop's next bill, at cost (services/texts).
          { header: "Texts", end: true, render: (row) => el("div", {}, num(row.texts || null), meta(row.texts ? `${money(row.textCents, "CAD")} at cost` : null)) },
          // The shop helper (services/helper): its own line on the shop's next bill, at cost.
          { header: "Helper", end: true, render: (row) => el("div", {}, num(row.helperCalls || null), meta(row.helperCalls ? `${money(row.helperCents, "CAD")} at cost` : null)) },
          // What the owner's own tracker shows them (Settings › Billing › Running costs), in CAD.
          { header: "Owner sees so far", end: true, render: (row) => el("div", {}, num(row.soFarCents, (n) => money(n, "CAD")), meta(row.monthEndCents == null ? null : `about ${money(row.monthEndCents, "CAD")} by month end`)) },
          { header: "Share of the bill", end: true, render: (row) => (row.costCents == null ? el("span", { className: "rp-hint", textContent: "not split yet" }) : num(row.costCents, (n) => money(n, "CAD"))) },
        ],
      }) : emptyState("No shops in the shared system yet."));
  } catch (failure) {
    target.replaceChildren(el("p", { className: "rp-hint", textContent: `Couldn't read each shop's use: ${failure.message}` }));
  }
}

// The most every shop's helper may cost together in a month: past it, the helper waits everywhere.
function helperCeilingLine(report, month) {
  const input = el("input", { className: "rp-input", type: "number", min: "0", step: "1", value: String(report.helperCeilingCents / 100) });
  input.id = "helper-ceiling";
  const save = button("Save ceiling", "secondary");
  save.addEventListener("click", async () => {
    const cents = Math.round(Number(input.value) * 100);
    save.disabled = true;
    try {
      await api("POST", "/control/helper-ceiling", { ceilingCents: cents });
      status.textContent = `The shop helper may now cost all shops up to ${money(cents, "CAD")} a month.`;
      await loadUsage(month);
    } catch (failure) {
      status.textContent = failure.message;
      save.disabled = false;
    }
  });
  return el("div", { className: "rp-card cr-helper-ceiling" },
    el("div", {},
      el("h3", { className: "cr-card-title", textContent: "Shop helper" }),
      el("p", { className: "rp-hint", textContent: `${money(report.totals.helperCents, "CAD")} of ${money(report.helperCeilingCents, "CAD")} used this month, all shops together.` })),
    el("div", { className: "cr-helper-ceiling-field" },
      el("div", { className: "rp-field" }, el("label", { className: "rp-label", htmlFor: "helper-ceiling", textContent: "Monthly ceiling, CA$" }), input),
      save));
}

// ── A press's data, on request (plan 19.16): every file of the shop and stockroom, a link emailed to the owner. ──
function exportButton(shop) {
  const b = button("Email the press its data", "secondary");
  b.addEventListener("click", async () => {
    if (!(await askYes(`Make a copy of everything in ${shop.pressName}'s shop and stockroom, and email the owner a link that works 7 days?`, { yes: "Email the data" }))) return;
    b.disabled = true;
    try {
      const { emailedTo } = await api("POST", "/control/export", { shopId: shop.shopId });
      status.textContent = `Logged. The link to ${shop.pressName}'s data is emailed to ${emailedTo}.`;
    } catch (failure) {
      status.textContent = failure.message;
    }
    b.disabled = false;
  });
  return b;
}

// ── Setting up (front door, plan 18.2-18.8): presses in setup mode or opening, before they are shops. Read only. ──
const SETUP_STAGE = {
  making: ["info", "Store being made"], "not-open": ["warning", "Not open yet"], open: ["success", "Open to shoppers"],
  setup: ["neutral", "In setup mode"], expired: ["neutral", "Removed"],
};
const MOVING_WORDS = { yes: "bringing a shop over", fresh: "starting fresh" };
const LANGUAGE_CHOICE_WORDS = { fr: "emails in French", en: "emails in English" };
/** "riso-press" -> "Riso press"; "" -> "Not chosen yet". */
const lookWords = (id) => (id ? id.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Not chosen yet");
const daysWords = (n) => (n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);

function setupStatusCell(press) {
  const [tone, words] = SETUP_STAGE[press.stage] ?? ["neutral", press.stage ?? press.status];
  const shown = pill(tone, words);
  const flag = press.flag === "stuck" ? pill("danger", "Stuck being made") : press.flag === "going-soon" ? pill("warning", `Removed ${dateOnly(press.removesOn)}`) : null;
  return el("div", { className: "cr-row" }, shown, flag);
}

async function loadSetup() {
  try {
    const { counts, looks, presses } = await api("GET", "/control/presses");
    setBadge("setting-up", counts.stuck);
    const figure = (label, value, foot, tone) => el("div", { className: "rp-card rp-metric" },
      el("div", { className: "rp-metric-label", textContent: label }),
      el("div", { className: "rp-metric-value", textContent: String(value), dataset: tone ? { tone } : {} }),
      foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);
    // Since sign-up makes the store (10 Nov 2026), setup mode only holds older presses: its figures show while any remain.
    fill($("#setup-numbers"),
      figure("Being made", counts.making, `${counts.signedUpThisWeek} signed up this week`, counts.stuck ? "danger" : null),
      figure("Not open yet", counts.notOpenYet, "made, not open to shoppers"),
      figure("Open to shoppers", counts.openToShoppers, "since signing up"),
      counts.inSetup ? figure("Still in setup mode", counts.inSetup, "signed up before stores were made at once") : null,
      counts.designed ? figure("Designed early", counts.designed, "saved a shop design before the store was made") : null,
      counts.goingSoon ? figure("Removed soon", counts.goingSoon, "not visited in 45 days", "warn") : null,
    );
    const needs = [];
    if (counts.stuck) needs.push(["danger", `${counts.stuck} press${counts.stuck === 1 ? "'s store has" : "es' stores have"} been in the making for over a day. Check Sign-ups › Shops being made.`, "#making"]);
    if (counts.goingSoon) needs.push(["warning", `${counts.goingSoon} press${counts.goingSoon === 1 ? " hasn't" : "es haven't"} been back to setup in 45 days; their setup is removed at 60.`, "#setup-presses"]);
    $("#setup-needs").replaceChildren(needs.length ? el("div", { className: "rp-alerts" }, ...needs.map(([tone, words, go]) => el("a", { className: "rp-alert", href: go, dataset: { tone } },
      el("span", { className: "rp-alert-glyph", ariaHidden: "true", textContent: tone === "danger" ? "✕" : "!" }),
      el("span", { className: "rp-alert-text" }, el("strong", { className: "rp-alert-title", textContent: words }))))) : el("span"));
    $("#setup-presses").replaceChildren(presses.length ? table({
      caption: "Every press setting up",
      rows: presses,
      open: (press) => {
        const shop = press.shopId && allShops.find((s) => s.shopId === press.shopId);
        if (shop) openShop(shop);
      },
      columns: [
        { header: "Shop", lead: true, render: (p) => el("div", {}, el("p", { className: "cr-title", textContent: p.pressName || "No name yet" }), meta(p.ownerEmail, p.sells ? `sells ${p.sells.toLowerCase()}` : null, p.country || null)) },
        { header: "Plan", render: (p) => (p.plan ? PLAN_WORDS[p.plan] ?? p.plan : el("span", { className: "rp-hint", textContent: "not picked" })) },
        { header: "Looks", render: (p) => el("div", {}, el("span", { textContent: lookWords(p.look) }),
          meta(p.design ? `designed their shop${p.design.look ? `, from ${p.design.lookName || lookWords(p.design.look)}` : ""}` : null)) },
        { header: "Cards", render: (p) => (p.plan === "stockroom" ? el("span", { className: "rp-hint", textContent: "no website" })
          : p.cardProvider ? el("span", { textContent: p.cardProvider === "square" ? "Square" : "Stripe" }) : el("span", { className: "rp-hint", textContent: "Stripe (not picked)" })) },
        { header: "Moving in", render: (p) => el("div", {}, el("span", { textContent: MOVING_WORDS[p.moving] ?? "not answered" }),
          meta(p.import ? `product file: ${p.import.rows ?? "?"} rows` : null, LANGUAGE_CHOICE_WORDS[p.language] ?? null)) },
        { header: "Last visit", render: (p) => el("div", {}, el("span", { className: "rp-mono", textContent: p.idleDays == null ? "" : daysWords(p.idleDays) }), meta(p.createdAt ? `signed up ${dateOnly(p.createdAt)}` : null)) },
        { header: "Where", render: (p) => el("div", {}, setupStatusCell(p),
          meta(p.status === "setup" && p.guide ? `setup guide ${p.guide.done} of ${p.guide.total}${p.guide.next ? `, next: ${p.guide.next.toLowerCase()}` : ""}` : null,
            p.webAddress?.choice === "own" ? `own address${p.webAddress.domain ? ` ${p.webAddress.domain}` : ", domain not added yet"}${p.webAddress.seller ? ` (${p.webAddress.seller})` : ""}` : null,
            p.webAddress?.choice === "free" ? `free address${p.webAddress.freeName ? ` (picked “${p.webAddress.freeName}”)` : ""}` : null,
            p.stillToDo.length ? `still to add: ${p.stillToDo.join(", ")}` : null, p.shopId ? `shop ${p.shopId}` : null, p.shopMessage || null,
            Object.keys(p.warned).length ? `emailed ${Object.keys(p.warned).sort((a, b) => b - a).map((d) => `${d} days`).join(" and ")} before removal` : null,
            p.expiredAt ? `cleared ${dateOnly(p.expiredAt)}` : null)) },
      ],
    }) : emptyState("No presses setting up.", "A press shows here as soon as it signs up at the front door."));
    const lookSheet = (title, rows) => sheet({
      title,
      metaParts: [`${rows.reduce((n, r) => n + r.count, 0)} presses`],
      body: [rows.length ? el("ul", { className: "cr-history" }, ...rows.map((r) => el("li", { textContent: `${lookWords(r.id)}: ${r.count}` }))) : emptyState("None yet.")],
    });
    // How far new shops got, stage by stage (control-room/signupFunnel.js, sign-up to open shop plan, move 5).
    $("#setup-funnel").replaceChildren(el("p", { className: "rp-hint", textContent: "Counting each new shop's steps…" }));
    api("GET", "/control/signup-funnel").then(({ days, shops, stages, unread }) => {
      $("#setup-funnel").replaceChildren(sheet({
        title: "How far new shops got",
        metaParts: [`${plural(shops, "shop")} made in the last ${days} days`, unread.length ? `${unread.length} couldn't be read` : null].filter(Boolean),
        body: [shops ? el("ol", { className: "cr-bars", ariaLabel: "Shops at each step" }, ...stages.map((s) => el("li", {},
          el("span", { textContent: `${s.words} · ${s.percent}%` }),
          el("span", { className: "cr-bar-track", ariaHidden: "true" }, el("span", { className: "cr-bar", style: `width: ${s.percent}%`, ...(s.count ? {} : { dataset: { none: "" } }) })),
          el("span", { className: "rp-mono", textContent: String(s.count) }))))
          : emptyState("No new shops yet.", "Each shop shows here from the moment it's made.")],
      }));
    }).catch((failure) => $("#setup-funnel").replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
    $("#setup-looks").replaceChildren(lookSheet("Website looks", looks.website)); // One admin look (Colophon) now, so no admin-look counts.
    // The looks live shops wear now (control-room/shopLooks.js), read from each shop: after the setup looks, not before.
    api("GET", "/control/live-looks").then(({ looks: worn, templates, shops, waiting, withSamples, welcome, unread }) => {
      $("#setup-looks").append(sheet({
        title: "Websites live shops use",
        metaParts: [plural(shops, "live shop"), welcome.picked || welcome.skipped ? `Choose your website: ${welcome.picked} picked, ${welcome.skipped} skipped` : null, waiting ? `${waiting} picked a website but haven't published it` : null, withSamples ? `${withSamples} still show a starter's sample words` : null, unread.length ? `${unread.length} couldn't be read` : null].filter(Boolean),
        body: [worn.length ? el("ul", { className: "cr-history" }, ...worn.map((r) => el("li", { textContent: `${r.id ? r.name : "Their own design"}: ${r.count}` }))) : emptyState("No live shops yet.")],
      }), sheet({
        title: "Templates live shops show",
        metaParts: [plural(shops, "live shop")],
        body: [templates.length ? el("ul", { className: "cr-history" }, ...templates.map((r) => el("li", { textContent: `${r.id ? lookWords(r.id) : "No full template"}: ${r.count}` }))) : emptyState("No live shops yet.")],
      }));
    }).catch((failure) => $("#setup-looks").append(el("p", { className: "rp-hint", textContent: failure.message })));
  } catch (failure) {
    $("#setup-presses").replaceChildren(emptyState(failure.message));
  }
}

// ── Websites › Starter websites (control-room/starterSites.js, shopLooks.js; control room Starter websites and Search
// plan, 8 December 2026): which starters shops are offered in Choose your website and on Online store, in what order,
// which carry a New tag, who wears each and what changed in it. Nothing reaches shops until Save. ──
const STARTER_STATE = { shown: ["success", "showing"], hidden: ["neutral", "hidden"], waiting: ["warning", "new, waiting for you"] };
const SHOP_KINDS = [["products", "A product shop"], ["services", "A services shop"], ["both", "Products and services"]];
/** The starter as a live sample shop on the platform site (/demo/, apps/shop demoShop/main.ts). */
const starterPreview = (starter, style, kind) => `/demo/?${new URLSearchParams({ starter, style, kind })}`;
const RELEASES_SHOWN = 4;

/** "72 · 95": a starter's speed and accessibility out of 100, or a dash before the first weekly test. */
const scoreWords = (score) => (score && (score.speed != null || score.access != null) ? `${score.speed ?? "–"} · ${score.access ?? "–"}` : "–");

/** The weekly scores of one starter, page by page (control-room/starterScores.js), against the bar. */
function starterQuality(score, scores) {
  if (!score?.pages?.length) return [emptyState("Not tested yet.", "Google tests every starter's sample shop each Sunday morning.")];
  const cell = (n, bar) => (n == null ? el("span", { className: "rp-hint", textContent: "–" }) : n < bar ? pill("warning", String(n)) : el("span", { className: "rp-mono", textContent: String(n) }));
  const rows = scores.pages.flatMap((page) => scores.devices.map((device) => {
    const found = score.pages.find((p) => p.page === page.id && p.device === device.id) ?? {};
    return { page, device, speed: found.speed ?? null, access: found.access ?? null, error: found.error ?? null };
  }));
  // A short list, not a table: four lines read calmly in the drawer on a phone too.
  return [
    el("ul", { className: "cr-scores", ariaLabel: "Speed and accessibility, page by page" }, ...rows.map((r) => el("li", {},
      el("div", { className: "cr-scores-page" }, el("p", { className: "cr-title", textContent: `${r.page.words}, ${r.device.words.toLowerCase()}` }), r.error ? meta(`Google couldn't test it: ${r.error}`) : null),
      el("span", { className: "cr-scores-num" }, el("span", { className: "rp-hint", textContent: "Speed" }), cell(r.speed, scores.bar.speed)),
      el("span", { className: "cr-scores-num" }, el("span", { className: "rp-hint", textContent: "Access" }), cell(r.access, scores.bar.access))))),
    el("p", { className: "rp-hint", textContent: `Tested by Google ${dateOnly(scores.at)}. The bar, as on Shopify's theme store: ${scores.bar.speed} for speed and ${scores.bar.access} for accessibility, on average.` }),
  ];
}

/** One starter beside the list: a preview, how it scores, the live shops on it, and what changed in each version. */
function openStarter(starter, wearers, scores = null) {
  const newest = starter.releases?.[0];
  const style = el("select", { className: "rp-select", ariaLabel: "Colour version" }, ...starter.styles.map((x) => el("option", { value: x.id, textContent: x.shown ? x.name : `${x.name} (hidden from shops)` })));
  const kind = el("select", { className: "rp-select", ariaLabel: "Shown as" }, ...SHOP_KINDS.map(([value, words]) => el("option", { value, textContent: words })));
  const open = outLink(starterPreview(starter.id, style.value, kind.value), "Open preview", "primary");
  const sync = () => { open.href = starterPreview(starter.id, style.value, kind.value); };
  style.addEventListener("change", sync);
  kind.addEventListener("change", sync);
  const release = (r) => el("li", { className: "cr-release" },
    el("p", { className: "cr-title", textContent: `Version ${r.version} · ${dayOnly(r.date)}` }), el("p", { className: "cr-release-note", textContent: r.note }));
  const releases = starter.releases ?? [];
  const older = releases.slice(RELEASES_SHOWN);
  const behind = wearers.filter((w) => w.version < starter.version).length;
  openDrawer(starter.name, [
    `version ${starter.version}${newest ? ` · ${dayOnly(newest.date)}` : ""}`,
    plural(wearers.length, "live shop"),
    STARTER_STATE[starter.state]?.[1] ?? null,
  ].filter(Boolean).join(" · "), [
    el("div", { className: "cr-starter-preview" },
      el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Colour version" }), style),
      el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Shown as" }), kind),
      open),
    el("h3", { className: "cr-section", textContent: "Speed and accessibility" }),
    ...(scores ? starterQuality(scores.starters[starter.id], scores) : [el("p", { className: "rp-hint", textContent: "Couldn't read the scores." })]),
    el("h3", { className: "cr-section", textContent: "Live shops on it" }),
    wearers.length
      ? el("ul", { className: "cr-starter-shops" }, ...wearers.map((w) => {
        const shop = allShops.find((s) => s.shopId === w.shopId);
        const name = shop
          ? el("button", { type: "button", className: "cr-link-btn", textContent: w.pressName, onclick: () => openShop(shop) })
          : el("span", { textContent: w.pressName });
        return el("li", {}, name, meta(
          w.version < starter.version ? `on version ${w.version}, ${plural(starter.version - w.version, "version")} behind` : "on the newest version",
          w.samples ? `${plural(w.samples, "section")} still in the starter's sample words` : null));
      }))
      : emptyState(`No live shop wears ${starter.name} yet.`, "A shop shows here once it publishes a website made from it."),
    behind ? el("p", { className: "rp-hint", textContent: `Shops choose when to take a new version: Studio offers it, and nothing changes until they press Update and Publish.` }) : null,
    el("h3", { className: "cr-section", textContent: "What changed" }),
    releases.length ? el("ol", { className: "cr-releases" }, ...releases.slice(0, RELEASES_SHOWN).map(release)) : emptyState("No release notes yet."),
    older.length ? el("details", { className: "cr-more" }, el("summary", { textContent: `Older versions (${older.length})` }), el("ol", { className: "cr-releases" }, ...older.map(release))) : null,
  ], "Starter website");
}

async function loadStarters() {
  const slot = $("#starters-list");
  slot.replaceChildren(el("p", { className: "rp-hint", textContent: "Reading the starters…" }));
  try {
    const [{ starters, saved, updatedAt, by }, worn, scores] = await Promise.all([
      api("GET", "/control/starters"),
      api("GET", "/control/live-looks").catch(() => null),
      api("GET", "/control/starter-scores").catch(() => null),
    ]);
    const scoreOf = (id) => scores?.starters?.[id] ?? null;
    const below = scores?.at ? starters.filter((s) => scoreOf(s.id)?.below?.length) : null;
    // Only shops on one of today's starters: an older ready-made look or their own design isn't counted here.
    const wearers = worn?.wearers ? worn.wearers.filter((w) => starters.some((s) => s.id === w.starter)) : null;
    const wearersOf = (id) => (wearers ?? []).filter((w) => w.starter === id);
    const newestOf = (id) => starters.find((s) => s.id === id)?.version ?? 0;
    const figure = (label, value, foot, tone) => el("div", { className: "rp-card rp-metric", dataset: tone ? { tile: tone } : {} },
      el("div", { className: "rp-metric-label", textContent: label }),
      el("div", { className: "rp-metric-value", textContent: String(value) }),
      foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);
    const waiting = starters.filter((s) => s.state === "waiting").length;
    const behind = wearers ? wearers.filter((w) => w.version < newestOf(w.starter)).length : null;
    fill($("#starters-numbers"),
      figure("Showing to shops", `${starters.filter((s) => s.state === "shown").length} of ${starters.length}`, waiting ? `${waiting} new, waiting for your yes` : "new shops pick from these", "mint"),
      figure("Live shops on a starter", wearers ? wearers.length : "?", worn ? `of ${plural(worn.shops, "live shop")}` : "couldn't read the shops"),
      figure("On an older version", behind ?? "?", "Studio offers them the new one", behind ? "apricot" : null),
      figure("Under the quality bar", below ? below.length : "–", below ? (below.length ? below.map((s) => s.name).join(", ") : `all pass, tested ${dateOnly(scores.at)}`) : "tested each Sunday by Google", below?.length ? "apricot" : null));
    setBadge("starters", waiting);

    // What the page holds until Save: the order, and for each starter whether it shows and is marked New.
    let rows = starters.map((s) => ({ ...s, shown: s.state === "shown" }));
    const snapshot = () => JSON.stringify(rows.map((r) => [r.id, r.shown, r.fresh, (r.styles || []).map((x) => x.shown)]));
    const first = snapshot();
    const note = el("p", { className: "rp-hint", role: "status" });
    const save = button("Save for every shop", "primary");
    const draw = () => {
      const changed = snapshot() !== first;
      save.disabled = !changed || !rows.some((r) => r.shown);
      const move = (i, step) => { const next = [...rows]; [next[i], next[i + step]] = [next[i + step], next[i]]; rows = next; draw(); };
      const was = (r) => starters.find((s) => s.id === r.id);
      const unsaved = (r) => r.shown !== (was(r).state === "shown") || r.fresh !== was(r).fresh
        || (r.styles || []).some((x, j) => x.shown !== was(r).styles[j].shown);
      fill(slot,
        el("p", { className: "rp-hint", textContent: saved
          ? `Shops see the ticked starters, in this order. Last saved ${dateOnly(updatedAt)}${by ? ` by ${by}` : ""}. Click a starter to preview it and see its shops.`
          : rows.some((r) => r.state === "waiting") ? "Shops see the ticked starters, in this order. New starters wait for your yes: tick Show and save to offer them." : "Every starter shows to shops, in this order, until you save a choice. Click a starter to preview it and see its shops." }),
        table({
          caption: "Starter websites",
          rows: rows.map((r, i) => ({ ...r, i })),
          open: (r) => openStarter(starters.find((s) => s.id === r.id), wearersOf(r.id), scores),
          columns: [
            { header: "Starter", lead: true, render: (r) => el("div", {}, el("p", { className: "cr-title cr-whole-words", textContent: `${r.i + 1}. ${r.name}` }),
              meta(`version ${r.version}${r.releases?.[0] ? ` · ${dayOnly(r.releases[0].date)}` : ""}`)) },
            // Show and its state in one place: the tick is the choice, the words say what shops see now.
            { header: "Shown to shops", render: (r) => el("div", {},
              el("label", { className: "rp-check cr-switch-check" }, el("input", { type: "checkbox", checked: r.shown, ariaLabel: `Show ${r.name} to shops`, onchange: (e) => { rows[r.i] = { ...rows[r.i], shown: e.target.checked }; draw(); } }), "Show"),
              unsaved(r) ? meta("not saved yet") : r.state === "shown" ? null : meta(STARTER_STATE[r.state][1])) },
            // Each starter's named styles: its own always shows; the others can be hidden from shops.
            { header: "Colour versions", render: (r) => el("div", { className: "cr-actions", style: "justify-content: flex-start" }, ...(r.styles || []).map((x, j) => x.own
              ? el("span", { className: "rp-hint", textContent: `${x.name} (its own)` })
              : el("label", { className: "rp-check cr-chip-check" },
                el("input", { type: "checkbox", checked: x.shown, ariaLabel: `Show ${r.name} ${x.name} to shops`, onchange: (e) => {
                  rows[r.i] = { ...rows[r.i], styles: rows[r.i].styles.map((y, k) => (k === j ? { ...y, shown: e.target.checked } : y)) }; draw();
                } }), x.name))) },
            { header: "New tag", render: (r) => el("label", { className: "rp-check cr-chip-check" },
              el("input", { type: "checkbox", checked: r.fresh, ariaLabel: `Mark ${r.name} New`, onchange: (e) => { rows[r.i] = { ...rows[r.i], fresh: e.target.checked }; draw(); } }), "New") },
            // How many live shops wear it, and how many are on its newest version (studio/starterVersions.ts).
            { header: "Live shops", render: (r) => {
              const on = wearersOf(r.id);
              const older = on.filter((w) => w.version < r.version).length;
              return el("div", {}, el("span", { className: "rp-mono", textContent: wearers ? String(on.length) : "?" }),
                on.length ? meta(older ? `${older} on an older version` : "all on the newest", on.some((w) => w.samples) ? `${on.filter((w) => w.samples).length} with sample words` : null) : null);
            } },
            // Speed · accessibility from Google's weekly test; under the bar reads as a warning, never hides the starter.
            { header: "Speed · access", render: (r) => {
              const score = scoreOf(r.id);
              return score?.below?.length ? el("div", {}, pill("warning", scoreWords(score)), meta(score.below.length > 1 ? "both low" : score.below[0] === "speed" ? "slow" : "access low"))
                : el("span", { className: "rp-mono", textContent: scoreWords(score) });
            } },
            { header: "Order", end: true, render: (r) => el("div", { className: "cr-actions" },
              button("Up", "ghost", { disabled: r.i === 0, ariaLabel: `Move ${r.name} up`, onclick: () => move(r.i, -1) }),
              button("Down", "ghost", { disabled: r.i === rows.length - 1, ariaLabel: `Move ${r.name} down`, onclick: () => move(r.i, 1) })) },
          ],
        }),
        el("div", { className: "cr-actions" }, save, rows.some((r) => r.shown) ? null : el("span", { className: "rp-hint", textContent: "Keep at least one showing." })),
        note,
        worn?.unread?.length ? el("p", { className: "rp-hint", textContent: `Couldn't read ${worn.unread.map((u) => u.pressName).join(", ")}; their starters aren't counted.` }) : null);
    };
    save.addEventListener("click", async () => {
      save.disabled = true;
      note.textContent = "Saving…";
      try {
        const result = await api("POST", "/control/starters/save", { starters: rows.map((r) => ({ id: r.id, shown: r.shown, fresh: r.fresh, hiddenStyles: (r.styles || []).filter((x) => !x.own && !x.shown).map((x) => x.id) })) });
        await loadStarters();
        $("#starters-list").append(el("p", { className: "rp-hint", role: "status", textContent: `Saved. ${plural(result.shops, "live shop")} ${result.shops === 1 ? "has" : "have"} it now${result.failed.length ? `; couldn't reach ${result.failed.map((f) => f.pressName).join(", ")} (tried again tonight)` : ""}. New shops get it when they're made.` }));
      } catch (failure) {
        save.disabled = false;
        note.textContent = failure.message;
      }
    });
    draw();
  } catch (failure) {
    $("#starters-numbers").replaceChildren();
    slot.replaceChildren(emptyState("Couldn't read the starters.", failure.message));
  }
}

// ── Emails › From Colophon and From shops (control-room/emailsDesk.js; control room Emails plan, 8 December 2026): every
// automatic email, with when it goes, who gets it, how many went out in 30 days, and the real email drawn with sample
// words. Only the friendly extras can pause; the words change through code. Shops' emails are counts only. ──
/** Filter chips: one per section, then Other for anything not listed (shown only when something is). */
const EMAIL_CHIPS = { colophon: [["signing-up", "Signing up"], ["bills", "Trial & bills"], ["address", "Web address"], ["safety", "Account safety"], ["notices", "Notices"], ["tips", "Tips"], ["you", "To you"]],
  shops: [["orders", "Orders"], ["payments", "Payments & gift cards"], ["bookings", "Bookings"], ["ways", "Ways to sell"], ["customers", "Customers & news"], ["team", "To the shop's team"]] };
const SHOP_CHANGE = {
  wording: "Shops can turn it off and write their own words (Settings › Notifications).",
  alert: "Shops can switch it off (Settings › Notifications › Alerts). The words are Colophon's.",
  fixed: "Always sends, in Colophon's words: shops can't turn it off.",
};

/** The figure tiles of a page: label, number, a short line under it, and a tint for the one that needs you. */
const emailFigure = (label, value, foot, tone) => el("div", { className: "rp-card rp-metric", dataset: tone ? { tile: tone } : {} },
  el("div", { className: "rp-metric-label", textContent: label }),
  el("div", { className: "rp-metric-value", textContent: String(value) }),
  foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);

/**
 * The list of emails: chips by section (with Other), a search, then one table with a heading row per section. Clicking
 * a row opens it beside the list. `columns` as for table(), with an optional shorter `label` for phone cards; `words(row)`
 * is what the search looks through.
 */
function emailList({ caption, sections, chips, rows, columns, words, open, empty }) {
  let pick = "all";
  let typed = "";
  const listed = new Set(chips.map(([id]) => id));
  const inPick = (row, id) => (id === "all" ? true : id === "other" ? !listed.has(row.section) : row.section === id);
  const allChips = [["all", "All"], ...chips, ...(rows.some((r) => !listed.has(r.section)) ? [["other", "Other"]] : [])];
  const chipRow = el("div", { className: "cr-chips cr-email-chips", role: "group", ariaLabel: `${caption} by kind` });
  const search = el("input", { className: "rp-input", type: "search", placeholder: "Search emails…", ariaLabel: `Search ${caption.toLowerCase()}`, autocomplete: "off" });
  const slot = el("div");
  const draw = () => {
    fill(chipRow, ...allChips.map(([id, label]) => {
      const n = rows.filter((r) => inPick(r, id)).length;
      return el("button", { type: "button", className: "cr-chip-btn", ariaPressed: String(pick === id), onclick: () => { pick = id; draw(); } },
        label, el("span", { className: "cr-chip-n", textContent: String(n) }));
    }));
    const needle = typed.trim().toLowerCase();
    const shown = rows.filter((r) => inPick(r, pick) && (!needle || words(r).toLowerCase().includes(needle)));
    if (!shown.length) return fill(slot, emptyState(needle ? `No email matches “${typed.trim()}”.` : empty, needle ? "Try another word: the list looks through names, subjects and when each goes." : null));
    const head = el("tr", {}, ...columns.map((c) => el("th", { scope: "col", textContent: c.header, className: c.end ? "cr-end" : "" })));
    const groups = sections.map((s) => [s, shown.filter((r) => r.section === s.id)]).filter(([, list]) => list.length);
    const bodies = groups.map(([section, list]) => el("tbody", {},
      el("tr", { className: "cr-email-group" }, el("th", { scope: "rowgroup", colSpan: columns.length, textContent: `${section.words} · ${list.length}` })),
      ...list.map((row) => {
        const tr = el("tr", { dataset: { clickable: "true" }, tabIndex: 0, ariaLabel: `${row.name}: open` },
          ...columns.map((c) => el("td", { className: [c.lead && "rp-lead", c.end && "cr-end"].filter(Boolean).join(" "), dataset: c.header ? { label: c.label ?? c.header } : {} }, c.render(row))));
        tr.addEventListener("click", (event) => { if (!event.target.closest("a,button,input,select,textarea,label")) open(row); });
        tr.addEventListener("keydown", (event) => { if (event.key === "Enter" && event.target === tr) open(row); });
        return tr;
      })));
    fill(slot, el("div", { className: "rp-table-wrap cr-email-table", tabIndex: 0, role: "region", ariaLabel: caption, dataset: { stack: "phone" } },
      el("table", { className: "rp-table" }, el("caption", { className: "rp-sr-only", textContent: caption }), el("thead", {}, head), ...bodies)));
  };
  search.addEventListener("input", () => { typed = search.value; draw(); });
  draw();
  return el("div", { className: "cr-email-list" },
    el("div", { className: "cr-toolbar cr-shop-toolbar cr-email-toolbar" }, chipRow, el("label", { className: "cr-search" }, search)),
    slot);
}

/** Two or three choices side by side (Desktop | Phone, English | French): the pressed one is the current one. */
function emailToggle(label, options, current, onPick) {
  const group = el("div", { className: "cr-email-seg", role: "group", ariaLabel: label });
  const draw = (value) => fill(group, ...options.map(([id, words]) => el("button", { type: "button", ariaPressed: String(id === value), textContent: words,
    onclick: () => { draw(id); onPick(id); } })));
  draw(current);
  return group;
}

/** The real email in a frame of its own: no scripts run in it, and its height follows the email. */
function emailFrame(html, width) {
  const frame = el("iframe", { className: "cr-email-frame", title: "The email, as owners see it", srcdoc: html });
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.dataset.width = width;
  frame.addEventListener("load", () => {
    const doc = frame.contentDocument;
    if (doc?.documentElement) frame.style.height = `${Math.min(Math.max(doc.documentElement.scrollHeight, 240), 1600)}px`;
  });
  return frame;
}

const emailFact = (label, value) => el("div", { className: "cr-email-fact" }, el("dt", { textContent: label }), el("dd", {}, value));

function colophonEmailState(row, sending) {
  if (row.paused) return pill("warning", "Paused by you");
  if (!sending) return pill("neutral", "Waiting on mailbox");
  if (row.failed) return pill("danger", `${row.failed} didn't go out`);
  return pill("success", "Sending");
}

/** One Colophon email beside the list: what it is, the real email in sample words, a test to yourself, and its pause. */
function openColophonEmail(row, page) {
  const me = auth.currentUser?.email ?? "you";
  let language = "en";
  let width = "desktop";
  const view = el("div", { className: "cr-email-preview" }, el("p", { className: "rp-hint", textContent: "Drawing the email…" }));
  const subject = el("span", { textContent: row.subject ?? "" });
  const drawPreview = async () => {
    try {
      const mail = await api("POST", "/control/emails/preview", { kind: row.kind, language });
      subject.textContent = mail.subject;
      fill(view, emailFrame(mail.html, width));
    } catch (failure) {
      fill(view, emptyState("Couldn't draw this email.", failure.message));
    }
  };
  const note = el("p", { className: "rp-hint", role: "status" });
  const test = button("Send a test to me", "primary", { disabled: !page.sending });
  test.addEventListener("click", async () => {
    test.disabled = true;
    note.textContent = "Sending…";
    try {
      const { sentTo } = await api("POST", "/control/emails/test", { kind: row.kind, language });
      note.textContent = `Sent to ${sentTo}, marked [Test]. It isn't counted with the real ones.`;
    } catch (failure) {
      note.textContent = failure.message;
    }
    test.disabled = false;
  });
  const pause = row.pausable ? button(row.paused ? "Start sending again" : "Pause this email", "secondary") : null;
  pause?.addEventListener("click", async () => {
    const yes = row.paused || await askYes(`Pause “${row.name}”? Owners stop getting it until you start it again. Nothing else changes.`, { yes: "Pause it" });
    if (!yes) return;
    pause.disabled = true;
    try {
      await api("POST", "/control/emails/pause", { kind: row.kind, paused: !row.paused });
      const fresh = await loadEmails();
      const again = fresh?.emails.find((e) => e.kind === row.kind);
      if (again) openColophonEmail(again, fresh);
    } catch (failure) {
      pause.disabled = false;
      note.textContent = failure.message;
    }
  });
  openDrawer(row.name, [page.sections.find((s) => s.id === row.section)?.words, row.pausable ? "can pause" : "always sends"].filter(Boolean).join(" · "), [
    el("div", { className: "cr-row" }, colophonEmailState(row, page.sending)),
    el("dl", { className: "cr-email-facts" },
      emailFact("When it goes", row.when),
      emailFact("To", row.toWords),
      emailFact("Subject", subject),
      emailFact(`Sent · ${page.days} days`, `${row.sent}${row.failed ? `, ${row.failed} didn't go out` : ""}`),
      emailFact("Last sent", row.lastAt ? when(row.lastAt) : "Never")),
    el("div", { className: "cr-email-controls" },
      emailToggle("Width", [["desktop", "Desktop"], ["phone", "Phone"]], width, (value) => { width = value; const frame = view.querySelector("iframe"); if (frame) frame.dataset.width = value; }),
      row.french ? emailToggle("Language", [["en", "English"], ["fr", "French"]], language, (value) => { language = value; drawPreview(); }) : el("span", { className: "rp-hint", textContent: "English only" })),
    view,
    el("p", { className: "rp-hint", textContent: "Filled with sample words for a made-up shop, Moth Press. The words change through the code, French too." }),
    el("div", { className: "cr-mail-test" },
      el("div", { className: "cr-actions" }, test, pause),
      el("p", { className: "rp-hint", textContent: page.sending ? `Goes to ${me}, marked [Test].` : "Tests go out once the notifications mailbox is switched on." }),
      row.pausable ? null : el("p", { className: "rp-hint", textContent: "Money, sign-in, safety and terms emails always send. Only tips, check-ins and the weekly summary can pause." }),
      note),
  ], "From Colophon");
  drawPreview();
}

/** Emails › From Colophon. Returns what it read, for the drawer to reopen with. */
async function loadEmails() {
  const slot = $("#emails-list");
  if (!slot) return null;
  if (!slot.childElementCount) slot.replaceChildren(el("p", { className: "rp-hint", textContent: "Reading Colophon's emails…" }));
  try {
    const page = await api("GET", "/control/emails");
    const french = page.emails.filter((e) => e.french).length;
    fill($("#emails-banner"), page.sending ? (page.stopped ? el("div", { className: "cr-banner cr-release-stop", role: "status" },
      el("div", { className: "cr-grow" },
        el("p", { className: "cr-banner-title", textContent: "Colophon's emails have stopped going out" }),
        el("p", { className: "cr-banner-words", textContent: `${plural(page.stopped.failed, "email")} didn't go out since ${when(page.stopped.since)}, and none has gone out since. They're tried again by themselves.` })),
      el("a", { className: "rp-btn rp-btn-primary rp-btn-sm", href: "#deliverability", textContent: "See email health" })) : null)
      : el("div", { className: "cr-banner cr-email-off", role: "status" },
        el("div", { className: "cr-grow" },
          el("p", { className: "cr-banner-title", textContent: "Colophon's emails aren't going out yet" }),
          el("p", { className: "cr-banner-words", textContent: "Switch on the notifications mailbox. Sign-in codes and bills wait until then." })),
        el("a", { className: "rp-btn rp-btn-primary rp-btn-sm", href: "#launch", textContent: "How to switch it on" })));
    const failedKinds = page.emails.filter((e) => e.failed).length;
    const pausable = page.emails.filter((e) => e.pausable).length;
    fill($("#emails-numbers"),
      emailFigure("Automatic emails", page.totals.kinds, `${french} also in French`, "mint"),
      emailFigure(`Sent · ${page.days} days`, page.totals.sent.toLocaleString(), page.sending ? `${plural(page.emails.filter((e) => e.sent).length, "kind")} of email` : "none until the mailbox is on"),
      emailFigure("Didn't go out", page.totals.failed.toLocaleString(), page.totals.failed ? `${plural(failedKinds, "kind")}, tried again by themselves` : "nothing failed", page.totals.failed ? "apricot" : null),
      emailFigure("Paused by you", `${page.totals.paused} of ${pausable}`, "only friendly extras can pause", page.totals.paused ? "apricot" : null));
    todayExtras.emails = page.stopped ? [{ kind: "emails", words: `Colophon's emails have stopped going out: ${plural(page.stopped.failed, "email")} didn't go out since ${when(page.stopped.since)}`, go: "#emails" }] : [];
    renderToday();
    setBadge("emails", page.stopped ? 1 : 0);
    fill(slot, emailList({
      caption: "Colophon's emails",
      sections: page.sections,
      chips: EMAIL_CHIPS.colophon,
      rows: page.emails,
      words: (r) => `${r.name} ${r.subject ?? ""} ${r.when} ${r.toWords}`,
      open: (r) => openColophonEmail(r, page),
      empty: "No emails here.",
      columns: [
        { header: "Email", lead: true, render: (r) => el("div", {}, el("p", { className: "cr-title cr-whole-words", textContent: r.name }), r.subject ? meta(r.subject) : null) },
        { header: "When it goes", render: (r) => el("span", { className: "cr-email-when", textContent: r.when }) },
        { header: "To", render: (r) => el("span", { textContent: r.toWords }) },
        { header: `${page.days} days`, render: (r) => el("span", { className: "rp-mono", textContent: r.sent.toLocaleString() }) },
        { header: "Status", end: true, render: (r) => colophonEmailState(r, page.sending) },
      ],
    }));
    return page;
  } catch (failure) {
    $("#emails-numbers").replaceChildren();
    slot.replaceChildren(emptyState("Couldn't read Colophon's emails.", failure.message));
    return null;
  }
}

/** One shop email beside the list: when it goes, how shops change it, and the shop's default words. */
async function openShopEmail(row, page) {
  const how = row.wording ? SHOP_CHANGE.wording : row.editable ? SHOP_CHANGE.alert : SHOP_CHANGE.fixed;
  const words = el("div", { className: "cr-email-preview" }, el("p", { className: "rp-hint", textContent: row.wording ? "Reading the default words…" : "" }));
  openDrawer(row.name, [page.sections.find((s) => s.id === row.section)?.words, row.toWords].filter(Boolean).join(" · "), [
    el("dl", { className: "cr-email-facts" },
      emailFact("When it goes", row.when),
      emailFact("To", row.toWords),
      emailFact(`Sent · ${page.days} days`, `${row.sent.toLocaleString()}${row.failed ? `, ${row.failed} didn't go out` : ""}`),
      emailFact("Turned off", row.editable ? `${plural(row.off, "shop")}${row.offUntilOn ? " (off until a shop turns it on)" : ""}` : "Can't be"),
      row.wording ? emailFact("Own words", plural(row.own, "shop")) : null),
    el("p", { className: "rp-hint", textContent: how }),
    row.wording ? el("h3", { className: "cr-section", textContent: "The default words" }) : null,
    row.wording ? words : null,
    el("p", { className: "rp-hint", textContent: "The control room never changes a shop's emails, and never shows what a shop wrote or who it went to." }),
  ], "From shops");
  if (!row.wording) return;
  try {
    const { preview } = await api("POST", "/control/emails/shop-preview", { id: row.id });
    fill(words, preview ? el("article", { className: "cr-email-plain" },
      el("p", { className: "cr-email-plain-subject", textContent: preview.subject }),
      ...preview.body.split(/\n{2,}/).map((para) => el("p", { textContent: para })),
      preview.buttonText ? el("span", { className: "cr-email-plain-button", textContent: preview.buttonText }) : null) : emptyState("No default words.", null));
  } catch (failure) {
    fill(words, emptyState("Couldn't read the words.", failure.message));
  }
}

/** Emails › From shops: read the first time its tab opens (route()), since it reads every live shop's own log. */
async function loadShopEmails() {
  shopEmailsRead = true;
  const slot = $("#shop-emails-list");
  slot.replaceChildren(el("p", { className: "rp-hint", textContent: "Reading every live shop's emails…" }));
  try {
    const page = await api("GET", "/control/emails/shops");
    const t = page.totals;
    fill($("#shop-emails-numbers"),
      emailFigure("Automatic emails", t.kinds, `${page.emails.filter((e) => e.editable).length} that shops can turn off`, "mint"),
      emailFigure(`Sent · ${page.days} days`, t.sent.toLocaleString(), `across ${plural(page.shops, "live shop")}`),
      emailFigure("Waiting to retry", t.waiting.toLocaleString(), t.waiting ? `in ${plural(t.waitingShops, "shop")}, tried again by themselves` : "nothing waiting", t.waiting ? "apricot" : null),
      emailFigure("Words changed", t.own.toLocaleString(), t.own ? `emails, in ${plural(t.ownShops, "shop")}` : "every shop uses the default words"));
    fill(slot, emailList({
      caption: "Shops' emails",
      sections: page.sections,
      chips: EMAIL_CHIPS.shops,
      rows: page.emails,
      words: (r) => `${r.name} ${r.subject ?? ""} ${r.when} ${r.toWords}`,
      open: (r) => openShopEmail(r, page),
      empty: "No emails here.",
      columns: [
        { header: "Email", lead: true, render: (r) => el("div", {}, el("p", { className: "cr-title cr-whole-words", textContent: r.name }), r.subject ? meta(r.subject) : null) },
        { header: "When it goes", render: (r) => el("span", { className: "cr-email-when", textContent: r.when }) },
        { header: "To", render: (r) => el("span", { textContent: r.toWords }) },
        { header: `${page.days} days`, render: (r) => el("span", { className: "rp-mono", textContent: r.sent.toLocaleString() }) },
        { header: "Turned off", label: "Off", render: (r) => el("span", { className: r.editable && r.off ? "rp-mono" : "rp-hint", textContent: r.editable ? (r.off ? String(r.off) : "–") : "Always" }) },
        { header: "Own words", label: "Own", end: true, render: (r) => el("span", { className: r.wording && r.own ? "rp-mono" : "rp-hint", textContent: r.wording ? (r.own ? String(r.own) : "–") : "Fixed" }) },
      ],
    }),
    el("p", { className: "rp-hint cr-email-foot", textContent: "Counts come from each shop's own email log. A shop on an older update doesn't name every email yet, so some of its counts read low until it updates." }),
    page.unread?.length ? el("p", { className: "rp-hint", textContent: `Couldn't read ${page.unread.map((u) => u.pressName).join(", ")}; not counted.` }) : null);
  } catch (failure) {
    shopEmailsRead = false;
    $("#shop-emails-numbers").replaceChildren();
    slot.replaceChildren(emptyState("Couldn't read the shops' emails.", failure.message));
  }
}


// ── Sign-in safety (plan 22.6-22.11): who on the shop's team has two-step on, and their backup codes left. ──
const SAFETY = {
  safe: ["success", "Two-step on"], low: ["warning", "Few codes left"], "no-codes": ["warning", "No backup codes"],
  off: ["danger", "Two-step off"], never: ["neutral", "Not signed in yet"],
};

function signInSafetySection(shop) {
  const slot = el("div");
  const refresh = button("Refresh sign-in details", "secondary");
  function load() {
    refresh.disabled = true;
    slot.replaceChildren(el("p", { className: "rp-hint", textContent: "Reading the shop's sign-in…" }));
    api("POST", "/control/sign-in-safety", { shopId: shop.shopId }).then(({ people, summary, words }) => {
      if (!people.length) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words ?? "No one on the team yet." }));
      slot.replaceChildren(
        el("p", { className: "rp-hint", textContent: `Team: ${summary.roles.map((r) => `${r.count} ${r.name.toLowerCase()}${r.count === 1 || r.role === "staff" ? "" : "s"}`).join(", ")}.` }),
        el("p", { className: "rp-hint", textContent: `${summary.withTwoStep} of ${summary.signedIn} signed-in people have two-step on.${summary.ownerOff ? " The owner doesn't: if their Google account is taken, so is the shop." : ""}${summary.lowOnCodes ? ` ${summary.lowOnCodes} running low on backup codes.` : ""}` }),
        table({
          caption: "Sign-in safety",
          rows: people,
          columns: [
            { header: "Person", lead: true, render: (p) => el("div", {}, el("p", { className: "cr-title", textContent: p.email }), meta(p.roleName ?? p.role)) },
            { header: "Two-step", render: (p) => pill(...SAFETY[p.state]) },
            { header: "Backup codes", render: (p) => (p.codesLeft == null ? el("span", { className: "rp-hint", textContent: p.found ? "Unknown" : "—" })
              : el("div", {}, el("span", { className: "rp-mono", textContent: `${p.codesLeft} of 10 left` }), p.codesMadeAt ? meta(`made ${dateOnly(p.codesMadeAt)}`) : null)) },
          ],
        }));
    }).catch((failure) => slot.replaceChildren(el("p", { role: "alert", className: "rp-hint", textContent: failure.message })))
      .finally(() => { refresh.disabled = false; });
  }
  refresh.addEventListener("click", load);
  load();
  return el("div", { className: "cr-list" }, slot, refresh);
}

// ── What a press brought over from its old shop (control-room/broughtOver.js), in a live shop's record. ──
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const lastOn = (kind) => (kind.lastAt ? `last ${dateOnly(kind.lastAt)}` : null);

// Bookings (beta, control-room/bookingsBeta.js): off for every shop until turned on here. A plain yes or no turns it on
// or off; turning it off keeps the shop's services and bookings for when it comes back.
function bookingsBetaSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's bookings…" }));
  const show = () => api("POST", "/control/bookings", { shopId: shop.shopId }).then(({ bookings: b, words }) => {
    if (!b) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words }));
    const flip = button(b.on ? "Turn off" : "Turn on", b.on ? "ghost" : "secondary");
    flip.addEventListener("click", async () => {
      const sure = await askBox(b.on
        ? `Turn Bookings off for ${shop.pressName ?? shop.shopId}? The Book a time page closes and the menu item goes. Their services and bookings are kept.`
        : `Turn Bookings on for ${shop.pressName ?? shop.shopId}? They'll see Bookings under Orders and can open a Book a time page.`,
      { yes: b.on ? "Turn off" : "Turn on", danger: b.on });
      if (sure === null) return;
      flip.disabled = true;
      try {
        await api("POST", "/control/bookings/set", { shopId: shop.shopId, on: !b.on });
        await show();
      } catch (failure) {
        flip.disabled = false;
        slot.append(el("p", { className: "rp-hint", role: "alert", textContent: failure.message }));
      }
    });
    const u = b.use;
    fill(slot,
      el("div", { className: "cr-actions" }, b.on ? pill("success", "on") : pill("neutral", "off"), flip,
        b.changedAt ? meta(`${b.on ? "turned on" : "turned off"} ${dateOnly(b.changedAt)}${b.changedBy ? ` by ${b.changedBy}` : ""}`) : null),
      u.services || u.lastDays || u.nextDays
        ? el("p", { className: "rp-hint", textContent: `${plural(u.services, "service")} on offer${u.hiddenServices ? ` (${u.hiddenServices} hidden)` : ""}. ${plural(u.lastDays, "booking")} in the last 30 days, ${u.nextDays} coming in the next 30${u.cancelled ? `, ${u.cancelled} cancelled` : ""}. ${u.paid} paid by card, ${u.fromWebsite} booked by customers online.` })
        : el("p", { className: "rp-hint", textContent: b.on ? "No services or bookings yet." : "Never used." }),
      b.texts ? el("p", { className: "rp-hint", textContent: `${plural(b.texts.texts, "text")} sent this month${b.texts.texts ? `, ${money(b.texts.cents, b.texts.currency)} at cost` : ""}.` }) : null);
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  show();
  return slot;
}

// Products that need a check (control-room/productApproval.js): alcohol, supplements and CBD stay drafts in a shop until
// you say yes here. A yes is a plain confirm; a no asks for one sentence the owner reads under the product.
/** A type's name inside a sentence: "wine, beer and spirits", "supplements", but "CBD and hemp" stays. */
const inSentence = (name) => name.replace(/^[A-Z][a-z]/, (m) => m.toLowerCase());
const APPROVAL_STATE = { approved: ["success", "approved"], waiting: ["warning", "waiting for you"], declined: ["danger", "not approved"], "not-asked": ["neutral", "not asked"] };
function productApprovalSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's asks…" }));
  const name = shop.pressName ?? shop.shopId;
  const decide = async (t, approve, control) => {
    const answer = approve
      ? await askBox(`Let ${name} sell ${inSentence(t.name)}? Those products can then go on sale.`, { yes: "Approve" })
      : await askBox(`Say no to ${inSentence(t.name)} for ${name}? Those products stay drafts, and the owner reads your reason under each one.`, { yes: "Say no", danger: true, field: "Why, in one sentence" });
    if (answer === null) return;
    control.disabled = true;
    try {
      await api("POST", "/control/approvals/decide", { shopId: shop.shopId, typeId: t.typeId, approve, ...(approve ? {} : { reason: answer }) });
      await show();
      loadApprovals();
    } catch (failure) {
      control.disabled = false;
      slot.append(el("p", { className: "rp-hint", role: "alert", textContent: failure.message }));
    }
  };
  const row = (t) => {
    const yes = t.state === "approved" ? null : button("Approve", "secondary");
    const no = t.state === "declined" ? null : button(t.state === "approved" ? "Take back" : "Say no", "ghost");
    yes?.setAttribute("aria-label", `Approve ${t.name} for ${name}`);
    no?.setAttribute("aria-label", `${no.textContent} ${t.name} for ${name}`);
    yes?.addEventListener("click", () => decide(t, true, yes));
    no?.addEventListener("click", () => decide(t, false, no));
    return el("div", { className: "rp-card-body", style: "padding: 8px 0", dataset: { approval: t.typeId } },
      el("div", { className: "cr-approval-row" },
        el("div", { className: "cr-actions" }, el("strong", { textContent: t.name }), pill(...APPROVAL_STATE[t.state])),
        el("div", { className: "cr-actions" }, yes, no)),
      t.note && t.state === "waiting" ? el("p", { className: "rp-hint", textContent: `Their note: “${t.note}”` }) : null,
      t.reason ? el("p", { className: "rp-hint", textContent: `Your reason: ${t.reason}` }) : null,
      meta(t.askedAt ? `asked ${dateOnly(t.askedAt)}` : null, t.answeredAt ? `answered ${dateOnly(t.answeredAt)}` : null, t.answeredBy ? `by ${t.answeredBy}` : null));
  };
  const show = () => api("POST", "/control/approvals", { shopId: shop.shopId })
    .then(({ types }) => fill(slot, ...types.map(row)))
    .catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  show();
  return slot;
}

/** Today: each shop asking for a check, oldest first. A failed read leaves Today as it was. */
async function loadApprovals() {
  try {
    const { asks } = await api("GET", "/control/approvals/waiting");
    todayExtras.approvals = asks.map((a) => ({ kind: "approval", shopId: a.shopId, words: a.typeId
      ? `${a.pressName} asks to sell ${inSentence(a.name)}: ${a.note ? `“${a.note}”` : "no note"}${a.askedAt ? `, asked ${dateOnly(a.askedAt)}` : ""}`
      : `${a.pressName}: couldn't read its product checks` }));
  } catch {
    todayExtras.approvals = [];
  }
  renderToday();
}

// Donations: tries the card-testing guard refused in 30 days. A few are normal; many mean someone is trying stolen cards.
const BLOCKED_WATCH = 20;
function blockedPill(b) {
  if (!b || !b.total) return pill("neutral", "no blocked tries in 30 days");
  const parts = [b.tooMany ? `${b.tooMany} too many` : "", b.tooSmall ? `${b.tooSmall} too small` : "", b.bot ? `${b.bot} from bots` : ""].filter(Boolean).join(", ");
  return el("span", { className: "cr-blocked" }, pill(b.total >= BLOCKED_WATCH ? "warning" : "info", `${plural(b.total, "blocked try", "blocked tries")} in 30 days`), el("span", { className: "cr-meta", textContent: parts }));
}

// Ways to sell (beta, control-room/waysBeta.js): six more things a shop can sell, each off until turned on here. A way
// that isn't built yet shows "Not built yet" and has no switch. A plain yes or no turns one on or off; turning one on
// switches it on in the shop too (the owner can switch it off in their Settings); turning it off keeps what the shop
// made with it. A way on here but off in the shop (turned on before 8 December 2026) gets a "Show it in the shop" button.
function waysBetaSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's ways to sell…" }));
  const name = shop.pressName ?? shop.shopId;
  const show = () => api("POST", "/control/ways", { shopId: shop.shopId }).then(({ ways, words }) => {
    if (!ways) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words }));
    const flipOf = (w, showInShop = false) => {
      const flip = button(showInShop ? "Show it in the shop" : w.on ? "Turn off" : "Turn on", w.on && !showInShop ? "ghost" : "secondary");
      flip.addEventListener("click", async () => {
        const sure = showInShop
          ? await askBox(`Switch ${w.label} on in ${name}'s admin? Its page appears in their menu, marked Beta. They can switch it off in Settings › Ways to sell.`, { yes: "Show it" })
          : await askBox(w.on
            ? `Turn ${w.label} off for ${name}? Its pages close and the switch leaves their Settings. What they made with it is kept.`
            : `Turn ${w.label} on for ${name}? It appears in their admin at once, marked Beta. They can switch it off in Settings › Ways to sell.`,
          { yes: w.on ? "Turn off" : "Turn on", danger: w.on });
        if (sure === null) return;
        flip.disabled = true;
        try {
          await api("POST", "/control/ways/set", { shopId: shop.shopId, way: w.id, on: showInShop || !w.on });
          await show();
        } catch (failure) {
          flip.disabled = false;
          slot.append(el("p", { className: "rp-hint", role: "alert", textContent: failure.message }));
        }
      });
      return flip;
    };
    // One line per way: its name, where it stands, the switch (only for a built way, or one to turn off) and the owner's side.
    fill(slot, ...ways.map((w) => el("div", { className: "cr-actions", dataset: { way: w.id } },
      el("strong", { textContent: w.label }),
      !w.built && !w.on ? pill("neutral", "not built yet") : w.on ? pill("success", "on") : pill("neutral", "off"),
      w.asked ? pill("info", "asked for at sign-up") : null,
      w.built || w.on ? flipOf(w) : null,
      w.on && w.built && !w.ownerOn ? flipOf(w, true) : null,
      w.use && w.id === "events" ? meta(`${w.use.events} ${w.use.events === 1 ? "event" : "events"}`, `${w.use.coming} coming`, `${w.use.ticketsSold} ${w.use.ticketsSold === 1 ? "ticket" : "tickets"} sold`) : null,
      w.use && w.id === "giving" ? meta(`${w.use.gifts} ${w.use.gifts === 1 ? "gift" : "gifts"}`, `${money(w.use.givenMinor, w.use.currency)} given`,
        w.use.receipts ? `${w.use.receipts} tax ${w.use.receipts === 1 ? "receipt" : "receipts"}` : null,
        w.use.fundraisers?.count ? `${w.use.fundraisers.live ? "a fundraiser running" : "no fundraiser running"}, ${money(w.use.fundraisers.raisedMinor, w.use.currency)} raised in all` : null) : null,
      w.use && w.id === "giving" ? blockedPill(w.use.blocked) : null,
      w.use && w.id === "memberships" ? meta(`${w.use.members} ${w.use.members === 1 ? "member" : "members"}`, w.use.trial ? `${w.use.trial} on a free trial` : null,
        `${money(w.use.monthlyMinor, w.use.currency)} a month`) : null,
      w.use && w.id === "memberships" && (w.use.gifts || w.use.paused || w.use.posts) ? meta(w.use.gifts ? `${w.use.gifts} given as ${w.use.gifts === 1 ? "a gift" : "gifts"}` : null,
        w.use.paused ? `${w.use.paused} paused` : null, w.use.posts ? `${w.use.posts} ${w.use.posts === 1 ? "post" : "posts"}` : null) : null,
      w.use && w.id === "memberships" && w.use.plans?.length ? meta(...w.use.plans.map((p) => `${p.name}: ${p.members}`)) : null,
      w.use && w.id === "memberships" && w.use.pastDue ? pill("warning", `${w.use.pastDue} ${w.use.pastDue === 1 ? "payment" : "payments"} failed`) : null,
      w.use && w.id === "rentals" ? meta(`${w.use.items} ${w.use.items === 1 ? "item" : "items"}, ${w.use.units} ${w.use.units === 1 ? "unit" : "units"}`,
        w.use.repair ? `${w.use.repair} out for repair` : null, w.use.gone ? `${w.use.gone} written off or sold` : null,
        `${w.use.coming} coming`, `${w.use.out} out now`) : null,
      w.use && w.id === "rentals" ? meta(`${w.use.cardsKept} deposit ${w.use.cardsKept === 1 ? "card" : "cards"} held`, `${w.use.held} unpaid ${w.use.held === 1 ? "hold" : "holds"}`,
        `${w.use.fees} ${w.use.fees === 1 ? "fee" : "fees"} charged, ${money(w.use.feesMinor, w.use.currency)}`, w.use.payLinks ? `${w.use.payLinks} pay ${w.use.payLinks === 1 ? "link" : "links"} waiting` : null) : null,
      w.use && w.id === "rentals" && w.use.late ? pill("warning", `${w.use.late} ${w.use.late === 1 ? "rental" : "rentals"} late`) : null,
      w.on ? meta(w.ownerOn ? "showing in the shop" : "switched off in the shop", w.changedAt ? `turned on ${dateOnly(w.changedAt)}${w.changedBy ? ` by ${w.changedBy}` : ""}` : null) : null)));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  show();
  return slot;
}

// Shops › Shop types (control-room/shopTypes.js `overview`): live shops by type, and every change an owner made in
// Settings › What you offer › Change type, newest first.
async function loadShopTypes() {
  try {
    const view = await api("GET", "/control/shop-types");
    const t = view.totals;
    const figure = (label, value, foot) => el("div", { className: "rp-card rp-metric" },
      el("div", { className: "rp-metric-label", textContent: label }), el("div", { className: "rp-metric-value", textContent: String(value) }), el("div", { className: "rp-metric-foot", textContent: foot }));
    fill($("#shop-types-numbers"),
      figure("Product shops", t.products, `${t.books} sell${t.books === 1 ? "s" : ""} books`),
      figure("Services", t.services, "take bookings only"),
      figure("Products and services", t.both, "sell and take bookings"),
      figure("Changed type", t.changed, t.switchedBack ? `${t.switchedBack} switched back` : t.unread ? `${plural(t.unread, "shop")} couldn't be read` : "since changing opened"));
    $("#shop-types-changes").replaceChildren(view.changes.length ? table({
      caption: "Every change of type, newest first",
      rows: view.changes,
      open: (row) => {
        const shop = allShops.find((s) => s.shopId === row.shopId);
        if (shop) openShop(shop);
      },
      columns: [
        { header: "Shop", lead: true, render: (c) => el("div", {}, el("p", { className: "cr-title", textContent: c.pressName }), meta(c.testShop ? "test shop" : null)) },
        { header: "Change", render: (c) => c.line },
        { header: "When", render: (c) => el("span", { className: "rp-mono", textContent: dateOnly(c.at) }) },
        { header: "Now", render: (c) => (c.undoneAt ? pill("neutral", "Switched back") : pill("success", "Kept")) },
      ],
    }) : emptyState("No shop has changed its type yet."));
  } catch (failure) {
    $("#shop-types-changes").replaceChildren(emptyState(failure.message));
  }
}

// Websites › Search (control-room/searchWatch.js, Starter websites and Search plan step 3): last night's read of what
// Google reads on every live shop's website. Shops with something stopping Google come first, under Needs you.
const SEARCH_STATE = { error: ["danger", "Hidden from Google"], warning: ["warning", "Could be better"], fine: ["success", "Google can find it"] };
const searchStateOf = (shop) => (shop.problems.some((p) => p.level === "error") ? "error" : shop.problems.length ? "warning" : "fine");
// What each finding means for the shop, in a line, under the finding in the drawer.
const SEARCH_MEANS = {
  down: "Shoppers can't open it either. The shop's web address is on its record.",
  noindex: "Google drops a website that asks this from search within days.",
  robots: "Google drops the whole website from search within days.",
  "robots-missing": "Google still finds the website, a little more slowly.",
  sitemap: "Google finds pages only by following links, so new products show up late.",
  title: "Search results show the web address instead of the shop's name.",
  description: "Search results show a line Google picks from the page.",
  "products-down": "Google reports these as broken links until they open again or leave the sitemap.",
  "products-thin": "Google has to run each page before it sees the product, so new products show up later.",
};
const hostOf = (site) => { try { return new URL(site).host; } catch { return site ?? ""; } };
// Real visitors' speed (Chrome UX Report, searchWatch.js speedOf): a word, and the three figures behind it.
const SPEED_WORDS = { fast: ["success", "Fast"], fair: ["warning", "Could be faster"], slow: ["danger", "Slow"] };
const speedLine = (speed) => [speed.lcp != null ? `page shows in ${(speed.lcp / 1000).toFixed(1)}s` : null, speed.inp != null ? `taps answer in ${Math.round(speed.inp)}ms` : null, speed.cls != null ? `${speed.cls <= 0.1 ? "steady" : "jumps"} while loading` : null].filter(Boolean).join(" · ");
const speedCell = (speed) => (speed?.rating ? pill(...SPEED_WORDS[speed.rating]) : el("span", { className: "rp-hint", textContent: speed?.few ? "too few visitors" : "–" }));
// Search Console in a few words: clicks over 28 days, or why there are none.
const consoleWords = (sc) => (!sc ? "–" : !sc.connected ? "not set up" : sc.reconnect ? "reconnect Google" : sc.error ? "couldn't read" : sc.clicks != null ? plural(sc.clicks, "click") : "set up");

function openSearchShop(shop, reload) {
  const state = searchStateOf(shop);
  const again = button("Check again", "secondary");
  const note = el("p", { className: "rp-hint", role: "status" });
  again.addEventListener("click", async () => {
    again.disabled = true;
    note.textContent = "Reading the website…";
    try {
      const fresh = await api("POST", "/control/search-watch/check", { shopId: shop.shopId });
      await reload();
      openSearchShop(fresh, reload);
    } catch (failure) {
      note.textContent = failure.message;
      again.disabled = false;
    }
  });
  const record = allShops.find((s) => s.shopId === shop.shopId);
  const p = shop.products ?? { checked: 0, open: 0, ready: 0 };
  openDrawer(shop.pressName, [hostOf(shop.site), `checked ${dateOnly(shop.at)}`].join(" · "), [
    el("div", { className: "cr-search-state" }, pill(...SEARCH_STATE[state]), el("span", { className: "rp-hint", textContent: `${plural(shop.pages ?? 0, "page")} in its sitemap` }),
      record ? el("button", { type: "button", className: "cr-link-btn", textContent: "Shop record", onclick: () => openShop(record) }) : null),
    el("h3", { className: "cr-section", textContent: "What Google sees" }),
    shop.problems.length
      ? el("ul", { className: "cr-search-problems" }, ...shop.problems.map((problem) => el("li", {},
        el("div", { className: "cr-search-problem" }, pill(problem.level === "error" ? "danger" : "warning", problem.level === "error" ? "Stops Google" : "To improve"),
          el("p", { className: "cr-title", textContent: problem.words })),
        meta(SEARCH_MEANS[problem.key] ?? null, problem.since ? `since ${dateOnly(problem.since)}` : null))))
      : emptyState("Nothing stops Google.", "The robots file, sitemap, home page and product pages all read well."),
    ...(shop.own ? [] : [
      el("h3", { className: "cr-section", textContent: "On Google search" }),
      el("p", { className: "rp-hint", textContent: !shop.searchConsole?.connected
        ? "Not set up: the shop hasn't put its website on Google search with Connect Google yet."
        : shop.searchConsole.reconnect ? "Google ended the shop's sign-in, so its figures can't be read until the shop connects Google again."
          : shop.searchConsole.error ? `Set up, but Google didn't give the figures: ${shop.searchConsole.error}`
            : shop.searchConsole.clicks != null ? `${plural(shop.searchConsole.clicks, "click")} from Google and shown ${shop.searchConsole.shown.toLocaleString()} times in the last 28 days.`
              : "Set up. Figures show here after the next night's check." }),
    ]),
    el("h3", { className: "cr-section", textContent: "Real visitors' speed" }),
    shop.speed?.rating
      ? el("div", { className: "cr-search-state" }, pill(...SPEED_WORDS[shop.speed.rating]), el("span", { className: "rp-hint", textContent: speedLine(shop.speed) }))
      : el("p", { className: "rp-hint", textContent: shop.speed?.few ? "Not enough visitors yet for Google's figures from real visits. Most new shops have none for a few months."
        : shop.speed?.error ? `Google didn't give the figures: ${shop.speed.error}` : "Not read: the server has no Google key for this yet." }),
    el("h3", { className: "cr-section", textContent: "Product pages" }),
    el("p", { className: "rp-hint", textContent: p.checked
      ? `${plural(p.checked, "product page")} from the sitemap read: ${p.open} open, ${p.ready} show Google the product straight away.`
      : "The sitemap lists no product pages yet." }),
    el("div", { className: "cr-drawer-actions" }, again, outLink(shop.site, "Open website")),
    note,
  ], "Search");
}

async function loadSearch() {
  const list = $("#search-list");
  if (!list) return;
  list.replaceChildren(el("p", { className: "rp-hint", textContent: "Reading last night's check…" }));
  try {
    const view = await api("GET", "/control/search-watch");
    const t = view.totals;
    const figure = (label, value, foot, tone) => el("div", { className: "rp-card rp-metric", dataset: tone ? { tile: tone } : {} },
      el("div", { className: "rp-metric-label", textContent: label }),
      el("div", { className: "rp-metric-value", textContent: String(value) }),
      foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);
    const hidden = view.shops.filter((s) => searchStateOf(s) === "error");
    fill($("#search-numbers"),
      figure("Google can find", view.at ? `${t.fine} of ${t.shops}` : "–", view.at ? `live shop websites, checked ${ago(view.at)} ago` : "first check tonight", "mint"),
      figure("Hidden from Google", view.at ? hidden.length : "–", hidden.length ? "listed below" : "nothing stops Google", hidden.length ? "apricot" : null),
      figure("Could be better", view.at ? t.warnings : "–", "small fixes, nothing hidden"),
      figure("Clicks from Google", view.at ? t.clicks.toLocaleString() : "–", view.at ? `last 28 days · ${t.onConsole} of ${t.shops} set up on Google search` : "read each night"));
    setBadge("search", hidden.length);
    const reload = () => loadSearch();
    $("#search-needs").replaceChildren(hidden.length ? el("div", { className: "rp-alerts", ariaLabel: "Needs you" }, ...hidden.map((shop) => {
      const first = shop.problems.find((p) => p.level === "error");
      const alert = el("a", { className: "rp-alert", href: "#search", dataset: { tone: "danger" } },
        el("span", { className: "rp-alert-glyph", ariaHidden: "true", textContent: "!" }),
        el("span", { className: "rp-alert-text" }, el("strong", { className: "rp-alert-title", textContent: shop.pressName }), el("span", { textContent: ` ${first.words}${first.since ? ` Since ${dateOnly(first.since)}.` : ""}` })));
      alert.addEventListener("click", (event) => { event.preventDefault(); openSearchShop(shop, reload); });
      return alert;
    })) : el("span"));
    list.replaceChildren(view.shops.length ? table({
      caption: "Every live website, last night",
      rows: view.shops,
      open: (shop) => openSearchShop(shop, reload),
      columns: [
        { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(hostOf(s.site), s.own ? "our own site" : s.testShop ? "test shop" : null)) },
        { header: "Google", render: (s) => {
          const state = searchStateOf(s);
          return el("div", {}, pill(...SEARCH_STATE[state]), s.problems.length ? meta(s.problems.length > 1 ? `${s.problems[0].words.replace(/\.$/, "")} · ${s.problems.length - 1} more` : s.problems[0].words) : null);
        } },
        { header: "Clicks, 28 days", render: (s) => el("span", { className: s.searchConsole?.clicks != null ? "rp-mono" : "rp-hint", textContent: consoleWords(s.searchConsole) }) },
        { header: "Real speed", render: (s) => speedCell(s.speed) },
        { header: "Pages", end: true, render: (s) => el("span", { className: "rp-mono", textContent: String(s.pages ?? 0) }) },
      ],
    }) : emptyState(view.at ? "No live websites yet." : "Not checked yet.", view.at ? "A shop shows here once its website is live." : "The platform reads every live website each night before dawn."));
  } catch (failure) {
    list.replaceChildren(emptyState("Couldn't read last night's check.", failure.message));
  }
}

// Shops › Shop types › Ready for Google (control-room/shopFeatures.js `productsForGoogle`, sizes and colours plan step 16):
// live products across every shop with a photo, described photos and search words.
async function loadProductsForGoogle() {
  const target = $("#products-for-google");
  if (!target) return;
  try {
    const { totals: t, unread } = await api("GET", "/control/products-for-google");
    const figure = (label, value, foot) => el("div", { className: "rp-card rp-metric" },
      el("div", { className: "rp-metric-label", textContent: label }), el("div", { className: "rp-metric-value", textContent: String(value) }), el("div", { className: "rp-metric-foot", textContent: foot }));
    const share = t.live ? Math.round((t.ready / t.live) * 100) : 0;
    fill(target,
      figure("Ready for Google", t.ready, t.live ? `${share}% of ${plural(t.live, "live product")} in ${plural(t.shops, "shop")}` : "no live products yet"),
      figure("Missing search words", t.missingWords, "no summary and a short description"),
      figure("Photos not described", t.photosNotDescribed, "a photo with no description or a file name"),
      figure("No photo", t.noPhoto, t.keptOff ? `${t.keptOff} kept off Google on purpose` : "Google needs one to list it"),
      figure("AI tools asked away", t.aiAway ?? 0, `of ${plural(t.shops, "shop")}, from Marketing › Search`),
      unread.length ? el("p", { className: "rp-hint", textContent: `Couldn't read ${unread.map((u) => u.pressName).join(", ")}; left out.` }) : null);
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
  }
}

// Shops › Shop types › Product features (control-room/shopFeatures.js `productFeatures`, products round two step 18):
// how many products have a product kind, and how many shops use collections, launches, limits and the product table.
async function loadProductFeatures() {
  const target = $("#product-features");
  if (!target) return;
  try {
    const { totals: t, unread } = await api("GET", "/control/product-features");
    const figure = (label, value, foot) => el("div", { className: "rp-card rp-metric" },
      el("div", { className: "rp-metric-label", textContent: label }), el("div", { className: "rp-metric-value", textContent: String(value) }), el("div", { className: "rp-metric-foot", textContent: foot }));
    const of = `of ${plural(t.shops, "shop")}`;
    fill(target,
      figure("Products with a kind", t.withKind, t.products ? `${Math.round((t.withKind / t.products) * 100)}% of ${plural(t.products, "product")}` : "no products yet"),
      figure("Use collections", t.collections, of),
      figure("Launch coming up", t.launches, of),
      figure("Use the product table", t.table, `${of} · ${t.limits} with a limit per order, ${t.tags} with tags`),
      unread.length ? el("p", { className: "rp-hint", textContent: `Couldn't read ${unread.map((u) => u.pressName).join(", ")}; left out.` }) : null);
  } catch (failure) {
    target.replaceChildren(emptyState(failure.message));
  }
}

// Shops › Ways to sell (beta) (control-room/waysBeta.js `overview`): how many shops have each way, and which.
async function loadWaysBeta() {
  try {
    const view = await api("GET", "/control/ways/overview");
    const figure = (label, value, foot) => el("div", { className: "rp-card rp-metric" },
      el("div", { className: "rp-metric-label", textContent: label }), el("div", { className: "rp-metric-value", textContent: String(value) }), el("div", { className: "rp-metric-foot", textContent: foot }));
    fill($("#ways-beta-numbers"), ...view.ways.map((w) => figure(w.label, w.built ? w.shops : "–", `${w.built ? `of ${plural(view.totals.shops, "shop")}` : "Not built yet"} · ${w.asked} asked at sign-up`)));
    $("#ways-beta-shops").replaceChildren(view.shops.length ? table({
      caption: "Every live shop with a website",
      rows: view.shops,
      open: (row) => {
        const shop = allShops.find((s) => s.shopId === row.shopId);
        if (shop) openShop(shop);
      },
      columns: [
        { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.testShop ? "test shop" : null)) },
        { header: "Asked for at sign-up", render: (s) => (s.asked.length ? s.asked.map((id) => view.ways.find((w) => w.id === id)?.label ?? id).join(", ") : "") },
        { header: "Ways turned on", render: (s) => (s.ways.length ? el("div", { className: "cr-actions" }, ...s.ways.map((id) => pill("success", view.ways.find((w) => w.id === id)?.label ?? id))) : meta("None yet")) },
      ],
    }) : emptyState("No live shops yet."));
  } catch (failure) {
    $("#ways-beta-shops").replaceChildren(emptyState(failure.message));
  }
}

// Shops › Bookings (beta) (control-room/bookingsBeta.js `overview`): every live shop with a website, this month's bookings
// for those that have it on, and one button for the test shops. The switch for one shop stays in its record.
const moneyWords = (byCurrency) => Object.entries(byCurrency).map(([cur, cents]) => money(cents, cur)).join(" + ") || money(0, "CAD");
async function loadBookingsBeta() {
  try {
    const view = await api("GET", "/control/bookings/overview");
    const t = view.totals;
    const monthName = new Date(`${view.month}-01T12:00:00Z`).toLocaleDateString(undefined, { month: "long", timeZone: "UTC" });
    setBadge("bookings-beta", view.needsLook.length);
    const figure = (label, value, foot, tone) => el("div", { className: "rp-card rp-metric" },
      el("div", { className: "rp-metric-label", textContent: label }),
      el("div", { className: "rp-metric-value", textContent: String(value), dataset: tone ? { tone } : {} }),
      foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);
    fill($("#bookings-beta-numbers"),
      figure("Shops with it on", `${t.on} of ${t.shops}`, "live shops with a website"),
      figure(`Bookings in ${monthName}`, t.bookings, `${moneyWords(t.money)} kept${t.noShows ? ` · ${plural(t.noShows, "no-show")}` : ""}`),
      figure("Needs a look", view.needsLook.length, view.needsLook.length ? "see below" : "nothing", view.needsLook.length ? "warn" : null));
    $("#bookings-beta-needs").replaceChildren(view.needsLook.length ? el("div", { className: "rp-alerts" }, ...view.needsLook.map((n) => el("a", { className: "rp-alert", href: `#shop/${encodeURIComponent(n.shopId)}`, dataset: { tone: "warning" } },
      el("span", { className: "rp-alert-glyph", ariaHidden: "true", textContent: "!" }),
      el("span", { className: "rp-alert-text" }, el("strong", { className: "rp-alert-title", textContent: n.pressName }), el("span", { textContent: ` ${n.why}` }))))) : el("span"));
    const tests = $("#bookings-beta-tests");
    tests.hidden = !view.testShops.off;
    $("#bookings-beta-shops").replaceChildren(view.shops.length ? table({
      caption: "Every live shop with a website",
      rows: view.shops,
      open: (row) => {
        const shop = allShops.find((s) => s.shopId === row.shopId);
        if (shop) openShop(shop);
      },
      columns: [
        { header: "Shop", lead: true, render: (s) => el("div", {}, el("p", { className: "cr-title", textContent: s.pressName }), meta(s.testShop ? "test shop" : null)) },
        { header: "Switch", render: (s) => (s.on ? pill("success", "On") : pill("neutral", "Off")) },
        { header: "On the website", render: (s) => (!s.on ? "" : s.problem ? pill("danger", "Couldn't read") : s.live ? "Yes" : el("span", { className: "rp-hint", textContent: "Not yet" })) },
        { header: "Bookings", render: (s) => (s.month ? el("div", {}, el("span", { className: "rp-mono", textContent: String(s.month.bookings) }), meta(Object.keys(s.month.money).length ? `${moneyWords(s.month.money)} kept` : null, s.month.cancelled ? `${s.month.cancelled} cancelled` : null)) : "") },
        { header: "No-shows", render: (s) => (s.month ? el("span", { className: "rp-mono", textContent: String(s.month.noShows) }) : "") },
        { header: "Google Calendar", render: (s) => (!s.month ? "" : s.google ? pill("success", "On") : el("span", { className: "rp-hint", textContent: "Off" })) },
      ],
    }) : emptyState("No live shops with a website yet."));
  } catch (failure) {
    $("#bookings-beta-shops").replaceChildren(emptyState(failure.message));
  }
}
$("#bookings-beta-tests").addEventListener("click", async (event) => {
  const sure = await askBox("Turn Bookings on for every test shop? Each one gets Bookings under Orders and can open a Book a time page. Real shops are left alone.", { yes: "Turn on" });
  if (sure === null) return;
  event.currentTarget.disabled = true;
  try {
    await api("POST", "/control/bookings/test-shops", { on: true });
  } catch (failure) {
    $("#bookings-beta-needs").append(el("p", { className: "rp-hint", role: "alert", textContent: failure.message }));
  }
  event.currentTarget.disabled = false;
  await loadBookingsBeta();
});

// Newsletters the press sent, its morning emails (orders digest, running low) and orders shipped in parts or added to.
const ISSUE_WORDS = { queued: "waiting to send", sending: "sending", sent: "sent", paused: "stopped part-way", cancelled: "cancelled", failed: "failed" };
function shopFeaturesSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's records…" }));
  api("POST", "/control/shop-features", { shopId: shop.shopId }).then(({ features, words }) => {
    if (!features) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words }));
    const { newsletters: n, alerts: a, orders: o, blog: b, productFields: pf, appBlocks: ab, forms: fm, passwordPages: pp, comingSoon: cs, choices: ch, google: gg, productsRound2: pr } = features;
    fill(slot, ...factLines(
      ...(n?.paused ?? []).map((p) => el("p", { className: "rp-hint", textContent: `Newsletter stopped part-way: "${p.subject}" after ${plural(p.sent, "person", "people")}. ${p.lastError ?? ""}` })),
      el("p", { className: "rp-hint", textContent: n
        ? `Newsletters: ${plural(n.sentIssues, "sent")} of ${n.issues}, reaching ${plural(n.people, "person", "people")} in all${n.lastSentAt ? `, the last on ${dateOnly(n.lastSentAt)}` : ""}.`
        : "Newsletters: none written yet." }),
      el("p", { className: "rp-hint", textContent: `Morning emails: orders needing them ${a.ordersDigest ? "on" : "off"}; running low ${a.lowStock ? "on" : "off"}${a.low || a.out ? ` (${a.low} running low, ${a.out} sold out right now)` : ""}.` }),
      el("p", { className: "rp-hint", textContent: b
        ? `Blog: ${plural(b.live, "post")} showing${b.latest ? ` (newest "${b.latest.title}", ${dateOnly(`${b.latest.day}T12:00:00Z`)})` : ""}${b.scheduled ? `, ${b.scheduled} dated ahead and waiting for ${b.scheduled === 1 ? "its" : "their"} day` : ""}${b.drafts ? `, ${plural(b.drafts, "draft")}` : ""}. ${b.takingComments || b.waiting || b.approved ? `${plural(b.takingComments, "post")} ${b.takingComments === 1 ? "takes" : "take"} comments: ${b.waiting} waiting for approval in Reviews, ${b.approved} published${b.lastCommentAt ? `, the last on ${dateOnly(b.lastCommentAt)}` : ""}.` : "No post takes comments."}`
        : "Blog: no posts yet." }),
      el("p", { className: "rp-hint", textContent: pf
        ? `Own product details: ${pf.fields.map((f) => `${f.label} (${f.kind}${f.groups ? `, for ${plural(f.groups, "kind")} of product` : ""}${f.details ? ", in the Details tab" : ""}${f.badge ? ", as a badge" : ""}): ${f.answered} of ${plural(pf.products, "product")} answered`).join("; ")}.`
        : "Own product details: none yet." }),
      el("p", { className: "rp-hint", textContent: ch
        ? `Sizes and colours: ${plural(ch.products, "product")} with ${plural(ch.combinations, "combination")}${ch.notMade ? ` (${ch.notMade} not made)` : ""}, shown as ${ch.shownAs}. ${ch.ownSalePrice} with their own sale price, ${ch.ownWeight} with their own weight; ${plural(ch.photoPerColour, "product")} with a photo per colour, ${ch.ownDots} with their own colour dots. Biggest: "${ch.biggest.title}" (${ch.biggest.combinations}).`
        : "Sizes and colours: no product has them." }),
      el("p", { className: "rp-hint", textContent: pr
        ? `Products: ${pr.withKind} of ${plural(pr.products, "product")} with a product kind (${pr.kindPicked} picked by the owner). ${pr.collections ? `${plural(pr.collections, "collection")}${pr.selfFilling ? ` (${pr.selfFilling} self-filling)` : ""}${pr.hiddenCollections ? `, ${pr.hiddenCollections} hidden` : ""}${pr.emptyCollections ? `, ${pr.emptyCollections} empty` : ""}.` : "No collections."} ${pr.tags ? `${plural(pr.tags, "tag")} on ${plural(pr.tagged, "product")}.` : "No tags."} Goes well with picked by hand on ${plural(pr.goesWellWithPicked, "product")}. ${pr.launchesAhead ? `${plural(pr.launchesAhead, "launch", "launches")} ahead, next "${pr.nextLaunch.title}" on ${dateOnly(pr.nextLaunch.at)}` : "No launch ahead"}${pr.launchesPassed ? ` (${pr.launchesPassed} launch time passed, still marked coming soon until the morning check)` : ""}. ${plural(pr.limited, "product")} with a limit per order, ${pr.ownLowPoint} with their own running-low point. Table saves: ${pr.tableSaves}${pr.lastTableSave ? ` (last ${dateOnly(pr.lastTableSave)})` : ""}, quick changes from the list: ${pr.quickSaves}.`
        : "Products: none yet." }),
      el("p", { className: "rp-hint", textContent: gg
        ? `Ready for Google: ${gg.ready} of ${plural(gg.live, "live product")}${gg.missingWords ? `; ${gg.missingWords} missing search words` : ""}${gg.photosNotDescribed ? `; ${gg.photosNotDescribed} with photos not described` : ""}${gg.noPhoto ? `; ${gg.noPhoto} with no photo` : ""}${gg.keptOff ? `; ${gg.keptOff} kept off Google on purpose` : ""}.`
        : "Ready for Google: no live products yet." }),
      el("p", { className: "rp-hint", textContent: features.aiCrawlers === false
        ? "AI tools: the shop asked them not to read it (Marketing › Search), so its summary for them (agent-commerce.json) is off too. Google is not affected."
        : "AI tools: welcome to read the shop (Marketing › Search); its summary for them (agent-commerce.json) goes out with its pages." }),
      el("p", { className: "rp-hint", textContent: `Visits from AI tools in the last 30 days: ${features.aiVisits}. Search engines last told about changed pages: ${features.indexNowAt ? dateOnly(features.indexNowAt) : "not yet"}.` }),
      el("p", { className: "rp-hint", textContent: ab?.length
        ? `App blocks the website may show: ${ab.map((x) => `${x.name} (${x.appName}), placed in ${plural(x.placed, "section")}`).join("; ")}.`
        : "App blocks: none." }),
      el("p", { className: "rp-hint", textContent: fm?.forms.length
        ? `Forms on the website: ${fm.forms.map((f) => `${f.name} (${plural(f.questions, "question")}), ${plural(f.answers, "answer")} in the newest messages`).join("; ")}${fm.elsewhere ? `; ${plural(fm.elsewhere, "answer")} from forms no longer on the website` : ""}.`
        : fm?.elsewhere ? `Forms: none on the website now; ${plural(fm.elsewhere, "answer")} from earlier forms.` : "Forms: none." }),
      el("p", { className: "rp-hint", textContent: pp ? `Pages behind a password: ${pp}.` : "Pages behind a password: none." }),
      el("p", { className: "rp-hint", textContent: cs?.on
        ? `Coming-soon page: up, in the ${cs.look === "shop" ? "shop's own look" : "poster look"}${cs.date ? `, opening ${cs.date}` : ""}${cs.signup ? ", with the Tell me box" : ""}.`
        : "Coming-soon page: off (the website is open)." }),
      el("p", { className: "rp-hint", textContent: `Last 90 days: ${plural(o.partShipped, "order")} shipped in parts (${plural(o.parts, "parcel")}${o.partRefunded ? `, ${o.partRefunded} refunded with the sent copies kept off the shelf` : ""}), ${plural(o.itemsAdded, "order")} of items added after payment (${o.paidAdded} paid${o.byCustomer ? `; ${o.byCustomer} added by customers from their order page, ${o.byCustomerPaid} paid` : ""}).` }),
      n?.latest.length ? table({
        caption: "Latest newsletters",
        rows: n.latest,
        columns: [
          { header: "Newsletter", lead: true, render: (i) => el("div", {}, el("p", { className: "cr-title", textContent: i.subject || "(no subject)" }), i.status === "paused" ? pill("warning", "needs a look") : null) },
          { header: "Where it stands", render: (i) => ISSUE_WORDS[i.status] ?? i.status },
          { header: "Sent to", render: (i) => el("span", { className: "rp-mono", textContent: String(i.sent) }) },
          { header: "Details", render: (i) => meta(i.failed ? `${i.failed} couldn't be sent` : null, i.skipped ? `${i.skipped} skipped` : null, i.finishedAt ? `finished ${dateOnly(i.finishedAt)}` : i.createdAt ? `written ${dateOnly(i.createdAt)}` : null) },
        ],
      }) : null));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

// The look a live website wears (control-room/shopLooks.js): what shoppers see, a different look waiting unpublished,
// and what the press picked in Choose your look.
function sellReadySection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's settings…" }));
  api("POST", "/control/sell-ready", { shopId: shop.shopId }).then(({ ready, words }) => {
    if (!ready) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words }));
    const tax = { rates: [pill("success", "tax rates set"), meta(plural(ready.rates, "rate"))], off: [pill("neutral", "doesn't collect tax yet")], none: [pill("warning", "no tax rates"), meta("checkout charges no tax")] }[ready.tax];
    fill(slot,
      el("div", {}, ...tax),
      // Settings › Sales tax (tax plan, 5 December 2026): the shop's answers in one line.
      el("p", { className: "rp-hint", textContent: ready.setup ? `Sales tax: ${ready.setup}` : "Sales tax: hasn't answered Settings › Sales tax yet." }),
      // Returns past due that the shop hasn't marked filed in its Tax centre (taxReturns.js); a nil return still counts.
      ready.unfiled?.length ? el("div", {}, pill("warning", `${plural(ready.unfiled.length, "return")} not marked filed`),
        meta(ready.unfiled.slice(0, 3).map((r) => `${r.office} ${r.label} (due ${dateOnly(`${r.due}T12:00:00`)})`).join(" · ") + (ready.unfiled.length > 3 ? ` · ${ready.unfiled.length - 3} more` : ""))) : null,
      ready.rateFiles ? el("p", { className: "rp-hint", textContent: `US local rates: ${ready.rateFiles.states} states, built ${dateOnly(ready.rateFiles.built)}${ready.rateFiles.stale ? ". Older than 40 days: the monthly build didn't run, check Deploy." : "."}` }) : null,
      el("div", {}, ready.missingPolicies.length ? pill("danger", `missing: ${ready.missingPolicies.join(", ").toLowerCase()}`) : pill("success", "all four policies written")));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

function shopLookSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's records…" }));
  api("POST", "/control/shop-look", { shopId: shop.shopId }).then(({ look, words }) => {
    if (!look) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words }));
    fill(slot,
      look.waiting ? el("p", { className: "rp-hint", textContent: `Picked ${lookWords(look.welcome.theme)} in Choose your website but hasn't published it, so shoppers still see the plain starting design. Studio › Publish puts it live.` }) : null,
      el("p", { className: "rp-hint", textContent: look.live
        ? `Shoppers see ${look.live.name}${look.template ? ` (the ${lookWords(look.template)} template)` : ""}${look.publishedAt ? `, published ${dateOnly(look.publishedAt)}` : ""}.`
        : look.publishedAt ? `Shoppers see the press's own design (not from a ready-made look), published ${dateOnly(look.publishedAt)}.` : "Nothing published from Studio yet." }),
      look.templateDetails?.length ? el("p", { className: "rp-hint", textContent: `Changed the template's ${look.templateDetails.join(", ")} in Studio (Reset template details on the Themes page puts them back).` }) : null,
      look.samples ? el("p", { className: "rp-hint", textContent: `${plural(look.samples, "section")} on the website still show the starter's sample words and pictures (marked Sample in Studio › Page layout).` }) : null,
      look.draft ? el("p", { className: "rp-hint", textContent: `Trying ${look.draft.name} in Studio, not published.` }) : null,
      look.welcome ? el("p", { className: "rp-hint", textContent: `Choose your website: ${look.welcome.skipped ? "skipped, so it took" : "picked"} ${lookWords(look.welcome.theme)}${look.welcome.at ? ` on ${dateOnly(look.welcome.at)}` : ""}.` }) : null);
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

// The platform's own emails to this press (billing receipts, trial and payment notices…), newest first, with this
// month's receipts counted so "I never got my bill" can be answered at once.
/** What one platform email said (kept since 11 November 2026): the subject, and the words behind a Show. */
function emailCopy(m) {
  if (m.withheld) return meta(`${m.subject ? `"${m.subject}". ` : ""}Its words aren't kept: it carries a way in.`);
  if (!m.text) return null;
  const copy = button("Copy", "ghost");
  copy.setAttribute("aria-label", `Copy what "${m.subject || m.words}" said`);
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(`${m.subject ? `${m.subject}\n\n` : ""}${m.text}`);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Couldn't copy";
    }
    setTimeout(() => { copy.textContent = "Copy"; }, 2000);
  });
  return el("details", { className: "cr-email-copy" },
    el("summary", { textContent: m.subject || "What it said" }),
    el("pre", { className: "cr-email-text", textContent: m.text }),
    el("div", { className: "cr-email-actions" }, copy));
}
/** Your notes from Today's lines about this shop ("called them, waiting"), so they show where you look at the shop too. */
const NOTE_KIND_WORDS = { payment: "Plan payment", drift: "Drifting", shop: "Health", google: "Google setup", move: "Moving over", newsletter: "Newsletter", domain: "Web address", search: "Google search" };
function shopTodayNotes(shop) {
  const slot = el("div", { className: "cr-shop-notes" });
  const paint = () => {
    const mine = Object.entries(todayNotes).filter(([key]) => key.endsWith(`:${shop.shopId}`));
    slot.replaceChildren(...mine.map(([key, n]) => el("p", { className: "cr-need-note", textContent: `${NOTE_KIND_WORDS[key.split(":")[0]] ?? "Today"}: ${n.words} · ${dateOnly(n.at)}` })));
  };
  paint();
  api("GET", "/control/today-notes").then((found) => { todayNotes = found.notes ?? {}; paint(); }).catch(() => {});
  return slot;
}
function shopEmailsSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the email log…" }));
  api("POST", "/control/shop-emails", { shopId: shop.shopId }).then((found) => {
    if (!found.emails) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: found.words }));
    const month = `This month: ${plural(found.receiptsThisMonth, "receipt")} sent${found.lastReceiptAt ? ` (last receipt ${dateOnly(found.lastReceiptAt)})` : ""}, ${plural(found.sentThisMonth, "email")} in all${found.failedThisMonth ? `, ${found.failedThisMonth} couldn't be sent` : ""}.`;
    if (!found.emails.length) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: "The platform hasn't emailed this press yet." }));
    fill(slot,
      el("p", { className: "rp-hint", textContent: month }),
      table({
        caption: "Emails to the press",
        rows: found.emails,
        columns: [
          { header: "Email", lead: true, render: (m) => el("div", {}, el("p", { className: "cr-title", textContent: m.words }), m.error ? meta(m.error) : null, emailCopy(m)) },
          { header: "When", render: (m) => (m.at ? when(m.at) : "?") },
          { header: "", end: true, render: (m) => (m.sent ? pill("success", "sent") : pill("danger", "not sent")) },
        ],
      }),
      found.more ? el("p", { className: "rp-hint", textContent: `${plural(found.more, "older email")} not shown. The timeline's Email filter lists them all.` }) : null);
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

// Social channels (27.8): each network the press connected, whether it still works, and the posts that didn't go out.
function shopSocialSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the social channels…" }));
  api("POST", "/control/shop-social", { shopId: shop.shopId }).then((found) => {
    if (!found.networks) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: found.words }));
    if (!found.networks.length) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: "No social channels connected." }));
    const state = (n) => {
      if (!n.connected) return pill("neutral", n.disconnectedAt ? "disconnected" : "not connected");
      return n.problem === "lost" ? pill("warning", "stopped working") : pill("success", "connected");
    };
    fill(slot,
      table({
        caption: "Social channels",
        rows: found.networks,
        columns: [
          { header: "Network", lead: true, render: (n) => el("div", {}, el("p", { className: "cr-title", textContent: n.name }), n.accountName ? meta(n.accountName) : null) },
          { header: "Posts to", render: (n) => (n.connected ? plural(n.places, "place") : "—") },
          { header: "Catalog", render: (n) => (n.catalog?.sentAt ? `sent ${dateOnly(n.catalog.sentAt)}` : n.network === "tiktok" ? "—" : "not sent") },
          { header: "", end: true, render: (n) => el("div", {}, state(n), n.problem === "lost" && n.lostAt ? meta(`since ${dateOnly(n.lostAt)}`) : null) },
        ],
      }),
      found.failedCount ? el("h4", { className: "cr-section", textContent: `Posts that didn't go out (${found.failedCount} in 30 days)` }) : null,
      found.failedCount ? history(found.failed.map((f) => `${when(f.at)} · ${f.name ?? "?"} · ${f.detail ?? "no reason given"}`)) : null);
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

// Outside apps on the shop: each app's permissions and its alerts that stopped getting through; the changes apps asked for.
const CHANGE_TONE = { done: "success", refused: "warning", waiting: "neutral" };
const CHANGE_WORDS = { done: "done", refused: "turned down", waiting: "waiting" };
function shopAppsSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's apps…" }));
  api("POST", "/control/shop-apps", { shopId: shop.shopId }).then((found) => {
    if (!found.apps.length && !found.changeCount) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: found.removed ? `No apps installed (${plural(found.removed, "app")} removed).` : "No apps installed." }));
    fill(slot,
      found.apps.length ? table({
        caption: "Apps",
        rows: found.apps,
        columns: [
          { header: "App", lead: true, render: (a) => el("div", {}, el("p", { className: "cr-title", style: "min-width: 8em", textContent: a.name }), meta(a.installedAt ? `since ${dateOnly(a.installedAt)}` : null, a.testing ? "maker's test" : null)) },
          { header: "Can", render: (a) => a.permissions.map((p) => p.words).join(", ") || "—" },
          { header: "", end: true, render: (a) => (a.failedAlerts ? el("div", {}, pill("warning", `${plural(a.failedAlerts, "alert")} not getting through`), a.lastError ? meta(a.lastError) : null) : pill("success", "alerts arriving")) },
        ],
      }) : el("p", { className: "rp-hint", textContent: "No apps installed now." }),
      found.changeCount ? el("h4", { className: "cr-section", textContent: `Changes apps asked for (${found.changeCount}${found.refused ? `, ${found.refused} turned down` : ""})` }) : null,
      found.changeCount ? table({
        caption: "Changes apps asked for",
        rows: found.changes,
        columns: [
          { header: "Change", lead: true, render: (c) => el("div", {}, el("p", { textContent: c.what }), meta(c.app, c.at ? when(c.at) : null)) },
          { header: "", end: true, render: (c) => el("div", {}, pill(CHANGE_TONE[c.state], CHANGE_WORDS[c.state]), c.reason ? meta(c.reason) : null) },
        ],
      }) : null);
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

// The shop's Chit Chats orders (Colophon's own shipping app), only when it is connected: waiting for tracking, oldest
// first and flagged once late, then the ones with a problem. The morning email names each once; this keeps them in view.
function shopChitChatsSection(shop) {
  const slot = el("div", {});
  api("POST", "/control/shop-chitchats", { shopId: shop.shopId }).then((found) => {
    if (!found.connected) return slot.remove();
    const rows = [
      ...found.problems.map((p) => ({ order: p.order, tone: "danger", state: "problem", more: [p.words, p.at ? when(p.at) : null] })),
      ...found.waiting.map((w) => ({ order: w.order, tone: w.late ? "warning" : "neutral", state: w.late ? `waiting over ${found.waitingDays} days` : "waiting for tracking", more: [w.since ? `paid ${when(w.since)}` : null] })),
    ];
    const more = found.waitingCount + found.problemCount - rows.length;
    fill(slot,
      el("h4", { className: "cr-section", textContent: `Chit Chats orders${rows.length ? ` (${found.waitingCount} waiting${found.problemCount ? `, ${found.problemCount} with a problem` : ""})` : ""}` }),
      found.lastProblem ? el("p", { className: "rp-hint", textContent: `Chit Chats stopped answering on ${dateOnly(found.lastProblem.at)}: ${found.lastProblem.words}` }) : null,
      rows.length ? table({
        caption: "Chit Chats orders",
        rows,
        columns: [
          { header: "Order", lead: true, render: (r) => el("p", { className: "cr-title", textContent: r.order ?? "—" }) },
          { header: "Details", render: (r) => meta(...r.more) },
          { header: "", end: true, render: (r) => pill(r.tone, r.state) },
        ],
      }) : el("p", { className: "rp-hint", textContent: "No orders waiting for tracking." }),
      more > 0 ? el("p", { className: "rp-hint", textContent: `${plural(more, "more order")} not shown.` }) : null);
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

// Payment links and the fair till (selling away from the website): how many sales each way, for how much, the last one.
function salesChannelsSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's records…" }));
  api("POST", "/control/sales-channels", { shopId: shop.shopId }).then(({ channels, words }) => {
    if (!channels) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words }));
    const cad = (n) => money(Math.round(n * 100), "CAD");
    const { links, fair } = channels;
    const rows = [
      channels.hasShop && (links
        ? { what: "Payment links", warn: Boolean(links.unpaid), amount: plural(links.paid, "paid sale"), more: [`${cad(links.amount)} paid`, `${links.recent} in the last 30 days`, links.waiting ? `${links.waiting} waiting to be paid` : null, links.lastPaidAt ? `last paid ${dateOnly(links.lastPaidAt)}` : `last made ${dateOnly(links.lastMadeAt)}`] }
        : { what: "Payment links", amount: "none yet", more: ["no payment link made"] }),
      channels.hasStockroom && (fair
        ? { what: "Fair till", amount: plural(fair.sales, "sale"), more: [`${plural(fair.copies, "copy", "copies")}`, `${cad(fair.amount)}`, `${plural(fair.days, "selling day")}`, `${fair.recent} in the last 30 days`, fair.lastDay ? `last ${fair.lastDay}` : null] }
        : { what: "Fair till", amount: channels.stockroom === "read" ? "none yet" : "—", more: [channels.stockroom === "read" ? "nothing rung up at a fair" : "the stockroom isn't made yet"] }),
      fair?.helpers && { what: "Fair helpers", amount: plural(fair.helpers.sales, "sale"), more: [`rung up by ${plural(fair.helpers.people, "helper")}`, fair.helpers.lastAt ? `last ${dateOnly(fair.helpers.lastAt)}` : null] },
    ].filter(Boolean);
    const unpaid = links?.unpaid;
    fill(slot,
      unpaid ? el("p", { className: "rp-hint", textContent: `${plural(unpaid.count, "payment link")} (${cad(unpaid.amount)}) still unpaid ${unpaid.count === 1 ? `${unpaid.oldestDays} days after it was made` : `after 3 days or more, the oldest ${unpaid.oldestDays} days`}${unpaid.expired ? `, ${unpaid.expired} already closed` : ""}. ${unpaid.reminded ? `The shop has reminded the customer about ${unpaid.reminded}.` : "No reminder has gone to the customer yet (the shop sends one two days before a link closes)."} The press may think the customer paid.` }) : null,
      rows.length ? table({
      caption: "Payment links and fair till",
      rows,
      columns: [
        { header: "Way", lead: true, render: (r) => el("div", {}, el("p", { className: "cr-title", textContent: r.what }), r.warn ? pill("warning", "needs a look") : null) },
        { header: "How many", render: (r) => el("span", { className: "rp-mono", textContent: r.amount }) },
        { header: "Details", render: (r) => meta(...r.more) },
      ],
    }) : el("p", { className: "rp-hint", textContent: "This plan has neither payment links nor a fair till." }));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

function tookDataSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the records…" }));
  api("POST", "/control/took-data", { shopId: shop.shopId }).then(({ downloads, emailed, unreadable }) => {
    const rows = [
      ...downloads.map((d) => ({ at: d.at, how: d.kind === "folder" ? "Backed up to a folder on their computer" : "Downloaded it themselves", state: ["success", "saved"], more: [d.words] })),
      ...emailed.map((e) => ({ at: e.at, how: `Emailed a link, asked by ${e.asked}`, state: e.status === "ready" ? ["success", "sent"] : e.status === "failed" ? ["warning", "failed"] : ["info", "being made"], more: [e.emailedTo ? `to ${e.emailedTo}` : null, e.expiresAt ? `link works until ${when(e.expiresAt)}` : null, e.problem] })),
    ].sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")));
    fill(slot,
      unreadable ? el("p", { className: "rp-hint", textContent: "Couldn't read the shop's own records, so downloads they made themselves may be missing." }) : null,
      rows.length ? table({
        caption: "Took their data",
        rows,
        columns: [
          { header: "How", lead: true, render: (r) => el("div", {}, el("p", { className: "cr-title", textContent: r.how }), pill(r.state[0], r.state[1])) },
          { header: "When", render: (r) => el("span", { className: "rp-mono", textContent: r.at ? when(r.at) : "" }) },
          { header: "Details", render: (r) => meta(...r.more) },
        ],
      }) : el("p", { className: "rp-hint", textContent: "Hasn't taken a copy of its data yet." }));
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}

/** The reads of the press's old shop address (Books › Import), newest first: what each found, or why not. */
function oldShopReads(scans) {
  if (!scans?.length) return null;
  return el("div", {}, el("h4", { className: "cr-section", textContent: "Old shop reads" }), table({
    caption: "Reads of the old shop's address",
    rows: scans,
    columns: [
      { header: "Old shop", lead: true, render: (r) => el("div", {}, el("p", { className: "cr-title", textContent: r.host }), meta(r.at ? when(r.at) : null)) },
      { header: "Result", render: (r) => (!r.ok ? pill("danger", "Didn't read") : r.partial ? pill("warning", "Part read") : pill("success", "Read")) },
      { header: "Details", render: (r) => meta(...(r.ok ? [plural(r.products, "product"), r.forSale != null && !r.stockShown ? `${r.forSale} for sale` : null, r.stockShown ? "stock counts shown" : "no public stock", r.partial ? "stopped answering part way" : null] : [r.message])) },
    ],
  }));
}

function broughtOverSection(shop) {
  const slot = el("div", {}, el("p", { className: "rp-hint", textContent: "Reading the shop's records…" }));
  api("POST", "/control/brought-over", { shopId: shop.shopId }).then(({ brought, nothing, words, scans }) => {
    if (!brought) return slot.replaceChildren(el("p", { className: "rp-hint", textContent: words }));
    const reads = oldShopReads(scans);
    if (nothing && !brought.move) return fill(slot, el("p", { className: "rp-hint", textContent: "Nothing brought over yet: no past orders, customers, gift cards, discount codes or old shop links." }), reads);
    const cad = (n) => money(Math.round(n * 100), "CAD");
    const rows = [
      brought.orders && { what: "Past orders", amount: plural(brought.orders.count, "order"), more: [`${cad(brought.orders.amount)} in sales, history only`, plural(brought.orders.runs, "file"), brought.orders.removed ? `${brought.orders.removed} taken out again` : null, brought.orders.rerated ? `rate changed on ${plural(brought.orders.rerated, "order")}` : null, brought.orders.files?.length ? `from ${brought.orders.files.map((f) => `${f.file} (${f.orders})`).join(", ")}` : null, lastOn(brought.orders)] },
      brought.customers && { what: "Customers", amount: plural(brought.customers.count, "customer"), more: [brought.customers.newsletter ? `${brought.customers.newsletter} joined the newsletter` : null, lastOn(brought.customers)] },
      brought.giftCards && { what: "Gift cards", amount: plural(brought.giftCards.count, "card"), more: [`${cad(brought.giftCards.amount)} in balances`, lastOn(brought.giftCards)] },
      brought.codes && { what: "Discount codes", amount: plural(brought.codes.count, "code"), more: [`${brought.codes.active} switched on`] },
      brought.links && { what: "Old shop links", amount: plural(brought.links.count, "link"), more: ["now lead to the imported products", lastOn(brought.links)] },
      brought.photos && { what: "Photos", amount: `${brought.photos.copied} copied`, more: [brought.photos.waiting ? `${brought.photos.waiting} still on the old shop` : "all copied", brought.photos.unreadable ? `${brought.photos.unreadable} couldn't be read` : null], warn: brought.photos.waiting > 0 || brought.photos.unreadable > 0 },
    ].filter(Boolean);
    const move = brought.move;
    fill(slot,
      move ? el("p", { className: "rp-hint", textContent: `Their move so far: ${move.done} of ${move.of} parts done${move.done < move.of ? ` (still to do: ${move.steps.filter((s) => !s.done).map((s) => s.title.toLowerCase()).join(", ")})` : ""}.${move.putAway ? " They put the list away." : ""}` }) : null,
      brought.photos?.waiting ? el("p", { className: "rp-hint", textContent: "Some photos still live on the old shop. They are copied every hour; if the press closes the old shop first, those pictures are lost." }) : null,
      rows.length ? table({
        caption: "Brought over from the old shop",
        rows,
        columns: [
          { header: "What", lead: true, render: (r) => el("div", {}, el("p", { className: "cr-title", textContent: r.what }), r.warn ? pill("warning", "needs a look") : null) },
          { header: "How many", render: (r) => el("span", { className: "rp-mono", textContent: r.amount }) },
          { header: "Details", render: (r) => meta(...r.more) },
        ],
      }) : el("p", { className: "rp-hint", textContent: "Nothing brought over yet." }),
      reads);
  }).catch((failure) => slot.replaceChildren(el("p", { className: "rp-hint", textContent: failure.message })));
  return slot;
}


function paymentReviewPanel(record) {
  const results = el("div", { role: "status" });
  const message = el("p", { className: "rp-hint", role: "alert" });
  const refresh = button("Refresh payment checks", "secondary");
  function draw(snapshot) {
    const failed = record.paymentCheckFailedAt;
    message.textContent = failed && (!snapshot || Date.parse(failed) > Date.parse(snapshot.at))
      ? "The daily check failed. Refresh to verify the current orders." : "";
    if (!snapshot) {
      results.textContent = "No completed check recorded.";
      return;
    }
    results.replaceChildren(el("p", { textContent: when(snapshot.at) + " · " + snapshot.count + " orders still marked unpaid" }),
      ...snapshot.orders.map(order => el("p", { className: "rp-mono", textContent: order.orderId + " · " + when(order.at) })));
    if (snapshot.count > snapshot.orders.length) results.append(el("p", {
      textContent: (snapshot.count - snapshot.orders.length) + " more. Review the full list in Orders." }));
  }
  draw(record.paidNoOrder);
  refresh.addEventListener("click", async () => {
    refresh.disabled = true;
    try {
      const snapshot = await api("POST", "/control/payment-review", { shopId: record.shopId });
      if (!results.isConnected) return;
      draw(snapshot);
      await loadProtection();
    } catch (error) { message.textContent = error.message; }
    finally { refresh.disabled = false; }
  });
  return el("section", { className: "cr-list" },
    el("h3", { className: "cr-section", textContent: "Payment confirmations" }),
    el("p", { className: "rp-hint", textContent: "Checks orders flagged as paid by the provider between one hour and seven days ago. Refreshing does not charge, refund or email anyone." }),
    results, message, refresh);
}


function supportMailStatus(ticket) {
  const check = button("Check support emails", "secondary");
  const output = el("div", { role: "status", className: "rp-hint" });
  check.addEventListener("click", async () => {
    check.disabled = true;
    output.textContent = "Checking…";
    try {
      const { notices } = await api("POST", "/control/support/mail", { id: ticket.id });
      const names = { receipt: "Request copy", reply: "Latest reply", team: "Latest team alert" };
      output.replaceChildren(...notices.map(n => el("p", { textContent: [names[n.type], "Message " + n.position,
        n.status === "sent" ? "Accepted by mail service" : n.status === "failed" ? "Sending failed" : "Unconfirmed",
        n.at && when(n.at)].filter(Boolean).join(" · ") })));
      const reply = notices.find(n => n.type === "reply" && Number.isInteger(n.retryRevision));
      if (reply && reply.position === ticket.messages.length) {
        const retry = button("Retry failed reply", "secondary");
        output.append(retry);
        retry.addEventListener("click", async () => {
          retry.disabled = check.disabled = true;
          try {
            if (!await askYes("Send message " + reply.position + " again to " + ticket.email + "?", { yes: "Retry email" })) return;
            await api("POST", "/control/support/retry-reply", {
              id: ticket.id, position: reply.position, revision: reply.retryRevision,
            });
            check.disabled = false;
            check.click();
          } catch {
            output.textContent = "Could not confirm delivery. Check email status again before retrying.";
          } finally {
            retry.disabled = false;
            if (output.contains(retry) || !output.children.length) check.disabled = false;
          }
        });
      }
    } catch { output.textContent = "Could not check email status. Try again."; }
    finally { check.disabled = false; }
  });
  return el("div", {}, check, output);
}
