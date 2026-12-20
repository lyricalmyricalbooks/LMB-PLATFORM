// Test lab (Julian's mockup 2a, 8 December 2026): one card per test shop with its customer journey as a stepper, the
// sandbox settings apart from the tools, "Act as this shop" the one primary button. Pure DOM builders, no innerHTML.

/** The journey in order, each step's short name and tint. Ids are the scenario ids in services/test-shops/scenarios.js. */
export const JOURNEY = Object.freeze([
  { id: "day-1", words: "Day 1", tint: "apricot" },
  { id: "mid-setup", words: "Setup", tint: "apricot" },
  { id: "trial-ending", words: "Trial", tint: "sky" },
  { id: "live-paying", words: "Paid", tint: "mint" },
  { id: "payment-declined", words: "Declined", tint: "alert" },
  { id: "paused", words: "Paused", tint: "lilac" },
  { id: "closed", words: "Closed", tint: "line" },
]);

const PAYOUTS = [
  ["live", "Payouts: Connected & live"],
  ["not_started", "Payouts: Not started"],
  ["needs_details", "Payouts: Needs details"],
  ["payouts_paused", "Payouts: Paused"],
];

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
      el("a", { href: "#jobs", textContent: "See release check" })));
}

export function renderTestLabTile({
  shop,
  scenarios = [],
  el,
  button,
  pill,
  outLink,
  testShopAdminButton,
  askYes,
  onSwitchScenario,
  onPreviewEmails,
  onPreviewSignup,
  onReset,
}) {
  const live = shop.status === "live";
  const healthTone = { ok: "success", watch: "warning", problem: "danger" }[shop.health?.level] ?? "success";
  const healthLabel = { ok: "OK", watch: "Look", problem: "Problem" }[shop.health?.level] ?? "OK";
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

  const payoutSelect = el("select", { className: "cr-sandbox-select", ariaLabel: `Payouts for ${shop.pressName}`, disabled: !live },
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

  const reset = button("Reset samples", "ghost", { disabled: !live });
  reset.classList.add("cr-text-danger");
  reset.setAttribute("aria-label", `Reset samples: ${shop.pressName}`);
  reset.addEventListener("click", async () => {
    if (!(await askYes(`Put ${shop.pressName}'s sample products back as they started? Its orders and settings stay as they are.`, { yes: "Reset samples" }))) return;
    await busy(reset, () => onReset(shop))();
  });

  const domains = Array.isArray(shop.sampleDomains) ? shop.sampleDomains.length : 0;

  return el("article", { className: "cr-tile cr-test-tile", dataset: { testShop: shop.kind ?? "" } },
    el("div", { className: "cr-test-top" },
      el("h3", { className: "cr-test-name", textContent: shop.kindWords ?? shop.pressName }),
      pill(healthTone, healthLabel)),
    el("p", { className: "cr-test-meta" },
      el("span", { textContent: [shop.pressName, sellsWords(shop)].filter(Boolean).join(" · ") }),
      ...releaseDetails(shop).map(textContent => el("span", { className: "cr-mono", textContent })),
      el("span", { textContent: shop.checkout?.ready === false ? "Test checkout pending. " + shop.checkout.action : previousCheck(shop) ? "Test checkout pending" : checkWords(shop.lastCheck) })),
    el("div", { className: "cr-journey", role: "group", ariaLabel: `Customer state for ${shop.pressName}` }, ...steps),
    el("div", { className: "cr-sandbox" },
      payoutSelect,
      el("label", { className: "cr-switch" }, twoStep, el("span", { className: "cr-switch-track", ariaHidden: "true" }), "Require 2-step on billing")),
    el("p", { className: "cr-test-hint", textContent: domains ? `${domains} *.example ${domains === 1 ? "domain" : "domains"} active` : "Use any *.example domain in Settings › General" }),
    el("div", { className: "cr-test-actions" },
      testShopAdminButton(shop, "primary", "Act as this shop"),
      shop.storefrontUrl ? outLink(shop.storefrontUrl, "Open shop", "secondary") : null,
      preview,
      reset));
}
