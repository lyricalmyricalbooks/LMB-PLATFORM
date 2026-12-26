// Test shops (control-room/README.md "Redesign five"): a card per test shop with its picture, how it is, what it pretends
// to be as a row of steps, what else can be pretended as rows, and "Open as the owner" the one main button. Pure DOM.
import { ownerOf } from "../todo.js";
import { cardActions, cardHead, chips } from "./tiles.js";
import { rows } from "./rows.js";

/** The journey in order, each step's short name and tint. Ids are the scenario ids in services/test-shops/scenarios.js. */
export const JOURNEY = Object.freeze([
  { id: "day-1", words: "New", tint: "apricot" },
  { id: "mid-setup", words: "Setting up", tint: "apricot" },
  { id: "trial-ending", words: "On trial", tint: "sky" },
  { id: "live-paying", words: "Paying", tint: "mint" },
  { id: "payment-declined", words: "Declined", tint: "alert" },
  { id: "paused", words: "Paused", tint: "lilac" },
  { id: "closed", words: "Closed", tint: "line" },
]);

const PAYOUTS = [
  ["live", "Connected and live"],
  ["not_started", "Not started"],
  ["needs_details", "Needs details"],
  ["payouts_paused", "Paused"],
];

const day = (iso) => new Date(iso).toLocaleDateString("en", { month: "short", day: "numeric" });
const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** "Test purchase passed, 8 Dec, 09:41" or "… failed at check 3, …". */
export function checkWords(lastCheck) {
  if (!lastCheck) return "No test purchase yet";
  const result = lastCheck.ok ? "passed" : `failed${lastCheck.failedCheck ? ` at check ${lastCheck.failedCheck}` : ""}`;
  return `Test purchase ${result}${lastCheck.at ? `, ${when(lastCheck.at)}` : ""}`;
}

/** What the shop sells, in the words on its card. */
export function sellsWords(shop) {
  if (shop.services) return "takes bookings";
  return shop.kind === "books" ? "sells books" : "sells other things";
}

export function previousCheck(shop) {
  return Boolean(shop.version && shop.lastCheck?.version && shop.version !== shop.lastCheck.version);
}

export function releaseDetails(shop) {
  const installed = shop.version ? "Installed " + shop.version + (shop.updatedAt ? " · " + when(shop.updatedAt) : "") : "Installed version unavailable";
  const latest = shop.lastUpdate;
  const lines = [installed];
  if (latest?.version && latest.version !== shop.version) {
    lines.push("Latest recorded run " + latest.version + (latest.ok ? " · check why versions differ" : " · stopped"));
  }
  if (previousCheck(shop)) {
    lines.push("Last check was for " + shop.lastCheck.version + ". Run the purchase check on the installed version.");
  }
  return lines;
}

/** The soft red line above the cards for each test shop whose newest test purchase failed. */
export function renderTestLabBanners({ shops, el }) {
  return shops.filter((shop) => shop.lastCheck && !shop.lastCheck.ok && !previousCheck(shop)).map((shop) =>
    el("div", { className: "cr-banner", role: "status" },
      el("b", { textContent: `${shop.kindWords ?? shop.pressName} failed its test purchase` }),
      el("span", { className: "cr-mono", textContent: [
        shop.lastCheck.failedCheck ? `stopped at check ${shop.lastCheck.failedCheck}` : "see its release check",
        shop.lastCheck.at ? when(shop.lastCheck.at) : "",
        shop.version ? `release ${shop.version}` : "",
      ].filter(Boolean).join(" · ") }),
      el("a", { href: "#updates", textContent: "See the update" })));
}

export function renderTestLabTile({
  shop,
  scenarios = [],
  el,
  button,
  outLink,
  testShopAdminButton,
  askYes,
  onSwitchScenario,
  onPreviewEmails,
  onPreviewSignup,
  onReset,
  website = () => null,
}) {
  const live = shop.status === "live";
  const health = { ok: { words: "Working", tint: "mint" }, watch: { words: "Needs a look", tint: "apricot" }, problem: { words: "Has a problem", tint: "alert" } }[shop.health?.level] ?? { words: "Working", tint: "mint" };
  const newest = shop.lastUpdate?.version && shop.lastUpdate.version === shop.version;
  const activeId = shop.scenario || "live-paying";
  const summaries = Object.fromEntries(scenarios.map((s) => [s.id, s.summary || s.label]));
  const offered = new Set(scenarios.map((s) => s.id));

  // The journey stepper: equal segments in order, the current one in its tint.
  const steps = JOURNEY.filter((step) => !scenarios.length || offered.has(step.id)).map((step) => {
    const active = step.id === activeId;
    const segment = el("button", {
      type: "button",
      className: "cr-journey-step",
      textContent: step.words,
      title: summaries[step.id] ?? step.words,
      disabled: !live,
      ariaPressed: active ? "true" : "false",
      dataset: { tint: step.tint },
    });
    segment.addEventListener("click", () => {
      if (active) return;
      // Optimistic: the segment shows as current while the switch runs; the card is drawn again after.
      for (const other of segment.parentElement.children) other.setAttribute("aria-pressed", String(other === segment));
      onSwitchScenario(shop, step.id, {});
    });
    return segment;
  });

  const payoutSelect = el("select", { className: "rp-select cr-row-pick", ariaLabel: `Taking money at ${shop.pressName}`, disabled: !live },
    ...PAYOUTS.map(([value, words]) => el("option", { value, textContent: words, selected: (shop.samplePaymentsState || "live") === value })));
  payoutSelect.addEventListener("change", () => onSwitchScenario(shop, activeId, { samplePaymentsState: payoutSelect.value }));

  const twoStep = el("input", { type: "checkbox", className: "cr-switch-input", role: "switch", checked: shop.requireTwoStep === true, disabled: !live });
  twoStep.addEventListener("change", () => onSwitchScenario(shop, activeId, { requireTwoStep: twoStep.checked }));

  const busy = (control, run) => async () => {
    control.disabled = true;
    try { await run(); } finally { control.disabled = false; }
  };

  // Preview: one menu holding the sign-up page and the six emails.
  const preview = el("details", { className: "cr-menu" },
    el("summary", { className: "rp-btn rp-btn-secondary", textContent: "Preview", ariaLabel: `Preview for ${shop.pressName}` }));
  const signupItem = el("button", { type: "button", className: "cr-menu-item", textContent: "Preview sign-up", disabled: !live });
  const emailsItem = el("button", { type: "button", className: "cr-menu-item", textContent: "Preview 6 emails", disabled: !live });
  signupItem.addEventListener("click", busy(signupItem, async () => { preview.open = false; await onPreviewSignup(shop); }));
  emailsItem.addEventListener("click", busy(emailsItem, async () => { preview.open = false; await onPreviewEmails(shop); }));
  preview.append(el("div", { className: "cr-menu-list", role: "menu" }, signupItem, emailsItem));

  const reset = button("Start its samples again", "ghost", { disabled: !live });
  reset.setAttribute("aria-label", `Start the samples of ${shop.pressName} again`);
  reset.addEventListener("click", async () => {
    if (!(await askYes(`Put ${ownerOf(shop.pressName)} sample products back as they started? Its orders and settings stay as they are.`, { yes: "Start them again" }))) return;
    await busy(reset, () => onReset(shop))();
  });

  const domains = Array.isArray(shop.sampleDomains) ? shop.sampleDomains.length : 0;

  const purchase = shop.checkout?.ready === false ? { sub: shop.checkout.action.replace(/^Connect test checkout\. t/, "T").replace(/\s*\(setup step \d+\)/, ""), words: "Not yet", level: "none" }
    : previousCheck(shop) ? { sub: "The last one was on an older update", words: "Try again", level: "warn" }
    : shop.lastCheck ? { sub: checkWords(shop.lastCheck), words: shop.lastCheck.ok ? "Passed" : "Failed", level: shop.lastCheck.ok ? "good" : "bad" } : { sub: "Buy and refund something with a pretend card", words: "Not yet", level: "none" };

  return el("article", { className: "cr-tile cr-board-tile cr-test-card", dataset: { testShop: shop.kind ?? "" } },
    cardHead({ el }, { name: shop.pressName, website: website(shop), sub: sellsWords(shop).replace(/^./, (c) => c.toUpperCase()) }),
    chips({ el }, [health, !live ? { words: "Not switched on", tint: "apricot" } : null, shop.updatedAt ? { words: `${newest ? "Newest update" : "Older update"}, ${day(shop.updatedAt)}`, tint: newest ? null : "apricot" } : null]),
    el("div", {}, el("h3", { className: "cr-small-head", textContent: "Pretend this shop is" }),
      el("div", { className: "cr-journey", role: "group", ariaLabel: `What ${shop.pressName} pretends to be` }, ...steps)),
    rows({ el }, [
      { mark: "card", tint: "sky", title: "Taking money", sub: "Pretend how far its bank details are", action: payoutSelect },
      { mark: "lock", tint: "lilac", title: "Second step on billing", sub: "Ask for a code before a card changes", action: el("label", { className: "cr-switch cr-row-switch" }, twoStep, el("span", { className: "cr-switch-track", ariaHidden: "true" }), el("span", { className: "rp-sr-only", textContent: `Second step on billing at ${shop.pressName}` })) },
      { mark: "tag", tint: "apricot", title: "Test purchase", ...purchase },
      { mark: "globe", tint: "mint", title: "Its own web address", sub: domains ? `${domains} made-up ${domains === 1 ? "address" : "addresses"} in use` : "Add any address ending in .example in its settings" },
    ], { label: `What ${shop.pressName} pretends` }),
    el("details", { className: "cr-row-fold cr-fold-plain" }, el("summary", { textContent: "Which update it runs" }), ...releaseDetails(shop).map((textContent) => el("p", { className: "cr-foot-note", textContent }))),
    cardActions({ el }, testShopAdminButton(shop, "primary", "Open as the owner"), shop.storefrontUrl ? outLink(shop.storefrontUrl, "See the shop", "secondary") : null, preview, reset));
}
