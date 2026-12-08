// Modular Test Lab tile renderer for Control Room (Pillar C3).
// Pure DOM builder using el/button/pill/meta helpers — zero innerHTML.

export function renderTestLabTile({
  shop,
  scenarios = [],
  el,
  button,
  pill,
  meta,
  outLink,
  testShopAdminButton,
  askYes,
  onSwitchScenario,
  onPreviewEmails,
  onPreviewSignup,
  onReset,
}) {
  const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const check = shop.lastCheck
    ? `Test purchase ${shop.lastCheck.ok ? "passed" : `failed${shop.lastCheck.failedCheck ? ` at check ${shop.lastCheck.failedCheck}` : ""}`}, ${when(shop.lastCheck.at)}`
    : "No test purchase yet";
  const on = shop.version ? `On ${shop.version}${shop.updatedAt ? `, ${when(shop.updatedAt)}` : ""}` : null;
  const healthTone = { ok: "success", watch: "warning", problem: "danger" }[shop.health?.level] ?? "neutral";
  const healthLabel = { ok: "OK", watch: "Look", problem: "Problem" }[shop.health?.level] ?? "OK";

  const activeScenarioId = shop.scenario || "live-paying";
  const scenarioList = scenarios.length
    ? scenarios
    : [{ id: activeScenarioId, label: activeScenarioId }];
  const currentScenario = scenarioList.find((s) => s.id === activeScenarioId);

  const scenarioButtons = scenarioList.map((s) => {
    const active = s.id === activeScenarioId;
    const btn = el("button", {
      type: "button",
      className: `cr-scenario-pill${active ? " is-active" : ""}`,
      textContent: s.label,
      title: s.summary || s.label,
      disabled: shop.status !== "live",
      ariaPressed: active ? "true" : "false",
    });
    btn.addEventListener("click", () => {
      if (active) return;
      onSwitchScenario(shop, s.id, {});
    });
    return btn;
  });

  const payoutSelect = el("select", {
    className: "rp-select",
    ariaLabel: `Payout state for ${shop.pressName}`,
    disabled: shop.status !== "live",
  }, ...[
    ["live", "Payouts: Connected & live"],
    ["not_started", "Payouts: Not started"],
    ["needs_details", "Payouts: Needs details"],
    ["payouts_paused", "Payouts: Paused"],
  ].map(([val, label]) => el("option", { value: val, textContent: label, selected: (shop.samplePaymentsState || "live") === val })));
  payoutSelect.addEventListener("change", () => {
    onSwitchScenario(shop, activeScenarioId, { samplePaymentsState: payoutSelect.value });
  });

  const twoStepCheck = el("input", {
    type: "checkbox",
    checked: shop.requireTwoStep === true,
    disabled: shop.status !== "live",
  });
  twoStepCheck.addEventListener("change", () => {
    onSwitchScenario(shop, activeScenarioId, { requireTwoStep: twoStepCheck.checked });
  });

  const resetBtn = button("Reset sample data", "ghost", { disabled: shop.status !== "live" });
  resetBtn.setAttribute("aria-label", `Reset sample data: ${shop.pressName}`);
  resetBtn.addEventListener("click", async () => {
    if (!(await askYes(`Put ${shop.pressName}'s sample products back as they started? Its orders and settings stay as they are.`, { yes: "Reset sample data" }))) return;
    resetBtn.disabled = true;
    await onReset(shop);
    resetBtn.disabled = false;
  });

  const emailsBtn = button("Preview 6 emails", "ghost", { disabled: shop.status !== "live" });
  emailsBtn.addEventListener("click", async () => {
    emailsBtn.disabled = true;
    await onPreviewEmails(shop);
    emailsBtn.disabled = false;
  });

  const signupBtn = button("Preview sign-up", "ghost", { disabled: shop.status !== "live" });
  signupBtn.addEventListener("click", async () => {
    signupBtn.disabled = true;
    await onPreviewSignup(shop);
    signupBtn.disabled = false;
  });

  const sampleDomainsCount = Array.isArray(shop.sampleDomains) ? shop.sampleDomains.length : 0;

  return el("article", { className: "rp-card cr-test-tile", dataset: { testShop: shop.kind } },
    el("div", { className: "rp-card-body cr-test-tile-body" },
      el("div", { className: "cr-row" },
        el("h3", { className: "cr-title cr-grow", textContent: shop.kindWords }),
        currentScenario ? pill("info", currentScenario.label) : null,
        pill(healthTone, healthLabel)),
      meta(shop.pressName, shop.services ? "takes bookings" : shop.kind === "books" ? "sells books" : "sells other things", check, on),
      el("div", { className: "cr-scenario-pills", role: "group", ariaLabel: `Customer mode for ${shop.pressName}` }, ...scenarioButtons),
      el("div", { className: "cr-sandbox-row" },
        el("div", { className: "rp-field" }, payoutSelect),
        el("label", { className: "rp-check" }, twoStepCheck, "Require 2-step on billing"),
        el("span", { className: "rp-hint", textContent: sampleDomainsCount ? `${sampleDomainsCount} *.example domain(s) active` : "Use any *.example domain in Settings › General" })),
      el("div", { className: "cr-actions" },
        testShopAdminButton(shop, "primary"),
        shop.storefrontUrl ? outLink(shop.storefrontUrl, "Open shop", "secondary") : null,
        signupBtn,
        emailsBtn,
        resetBtn)));
}
