// Pure-DOM Bento renderers for Domains & SSL Watch, Backups & Drills, Email Deliverability, and Founding/Fee Audit (P1-P4, P6).
// Zero innerHTML / insertAdjacentHTML.

export function renderDomainsFleet({ el, pill, button, data, onDiagnose, onInspect }) {
  if (!data) return null;
  const { counts = {}, domains = [], externalPipes = {} } = data;
  const kpi = (label, value, tile) => el("div", { className: "rp-metric", ...(tile ? { dataset: { tile } } : {}) },
    el("div", { className: "rp-metric-label", textContent: label }),
    el("div", { className: "rp-metric-value", textContent: String(value) }));

  const kpis = el("div", { className: "rp-kpi-grid" },
    kpi("Custom domains live", counts.live ?? 0, "mint"),
    kpi("Connecting / SSL", counts.pending ?? 0),
    kpi("Down", counts.down ?? 0, counts.down ? "apricot" : null),
    kpi("Expiring <= 30d", counts.expiringSoon ?? 0, counts.expiringSoon ? "apricot" : null));

  const pipesCard = el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 20px" },
      el("h2", { className: "cr-card-title", textContent: "External integrations & pipes" }),
      el("div", { className: "cr-pipes-strip" },
        pill(externalPipes.payoutsPaused ? "danger" : "success", `Stripe payouts paused: ${externalPipes.payoutsPaused ?? 0}`),
        pill(externalPipes.switchingProviders ? "warning" : "neutral", `Provider switches waiting: ${externalPipes.switchingProviders ?? 0}`),
        pill(externalPipes.downDomains ? "danger" : "success", `Domains down: ${externalPipes.downDomains ?? 0}`),
        pill(externalPipes.expiringDomains ? "warning" : "neutral", `Expiring soon: ${externalPipes.expiringDomains ?? 0}`))));

  const stateTone = { live: "success", securing: "info", connecting: "warning", down: "danger" };
  const tableCard = domains.length
    ? el("div", { className: "rp-table-wrap" },
        el("table", { className: "rp-table" },
          el("thead", {}, el("tr", {},
            el("th", { scope: "col", textContent: "Domain" }),
            el("th", { scope: "col", textContent: "Shop" }),
            el("th", { scope: "col", textContent: "SSL / State" }),
            el("th", { scope: "col", textContent: "Renewal" }),
            el("th", { scope: "col", className: "cr-end", textContent: "Actions" }))),
          el("tbody", {}, ...domains.map((d) => {
            const diagBtn = button("Check DNS", "secondary");
            diagBtn.addEventListener("click", () => onDiagnose(d));
            const inspectBtn = button("Inspect shop", "ghost");
            inspectBtn.addEventListener("click", () => onInspect(d.shopId));
            return el("tr", {},
              el("td", { className: "rp-lead rp-mono", textContent: d.domain }),
              el("td", {}, el("div", {}, el("strong", { textContent: d.pressName }), d.seller ? el("p", { className: "cr-meta", textContent: d.seller }) : null)),
              el("td", {}, pill(stateTone[d.state] ?? "neutral", d.state)),
              el("td", {}, d.daysUntilExpiry !== null
                ? pill(d.expiringSoon ? "warning" : "neutral", `${d.daysUntilExpiry}d left`)
                : el("span", { className: "rp-hint", textContent: "Not tracked" })),
              el("td", { className: "cr-end" }, el("div", { className: "cr-actions" }, diagBtn, inspectBtn)));
          }))))
    : el("div", { className: "rp-state" },
        el("p", { className: "rp-state-title", textContent: "No custom domains yet" }),
        el("p", { className: "rp-state-desc", textContent: "Connected press domains and SSL states appear here automatically." }));

  return el("div", { className: "cr-list" }, kpis, pipesCard, tableCard);
}

export function renderBackupRadar({ el, pill, button, data, onRunDrill, onExportCsv, onInspect }) {
  if (!data) return null;
  const { lastDrill, counts = {}, shops = [] } = data;
  const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Never");

  const runBtn = button("Run restore drill now", "primary");
  runBtn.addEventListener("click", async () => {
    runBtn.disabled = true;
    await onRunDrill();
    runBtn.disabled = false;
  });
  const csvBtn = button("Export DR CSV", "secondary");
  csvBtn.addEventListener("click", onExportCsv);

  const hero = el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 20px" },
      el("div", { className: "cr-row" },
        el("h2", { className: "cr-card-title cr-grow", textContent: "Disaster recovery & restore drills" }),
        lastDrill ? pill(lastDrill.ok ? "success" : "danger", lastDrill.ok ? "Last drill passed" : "Last drill failed") : pill("neutral", "No drill yet")),
      el("p", { className: "rp-hint", textContent: lastDrill ? `Latest drill on ${lastDrill.pressName} at ${when(lastDrill.at)}.${lastDrill.detail ? ` ${lastDrill.detail}` : ""}` : "Monthly restore drills verify a real shop backup into a scratch database." }),
      el("div", { className: "cr-actions" }, runBtn, csvBtn)));

  const kpis = el("div", { className: "rp-kpi-grid" },
    el("div", { className: "rp-metric", dataset: { tile: "mint" } },
      el("div", { className: "rp-metric-label", textContent: "Healthy backups" }),
      el("div", { className: "rp-metric-value", textContent: String(counts.healthyBackups ?? 0) }),
      el("div", { className: "rp-metric-foot", textContent: `of ${counts.totalLive ?? 0} live shops` })),
    el("div", { className: "rp-metric", ...(counts.failingOrStale ? { dataset: { tile: "apricot" } } : {}) },
      el("div", { className: "rp-metric-label", textContent: "Failing or stale (>48h)" }),
      el("div", { className: "rp-metric-value", textContent: String(counts.failingOrStale ?? 0) })),
    el("div", { className: "rp-metric" },
      el("div", { className: "rp-metric-label", textContent: "Drilled at least once" }),
      el("div", { className: "rp-metric-value", textContent: String(counts.drilledCount ?? 0) }),
      el("div", { className: "rp-metric-foot", textContent: `${counts.neverDrilled ?? 0} waiting first drill` })));

  const tableCard = shops.length
    ? el("div", { className: "rp-table-wrap" },
        el("table", { className: "rp-table" },
          el("thead", {}, el("tr", {},
            el("th", { scope: "col", textContent: "Shop" }),
            el("th", { scope: "col", textContent: "Nightly backup" }),
            el("th", { scope: "col", textContent: "Last backup" }),
            el("th", { scope: "col", textContent: "Restore drill" }),
            el("th", { scope: "col", className: "cr-end", textContent: "" }))),
          el("tbody", {}, ...shops.map((s) => {
            const openBtn = button("Inspect shop", "ghost");
            openBtn.addEventListener("click", () => onInspect(s.shopId));
            return el("tr", {},
              el("td", { className: "rp-lead", textContent: s.pressName }),
              el("td", {}, pill(s.backupOk ? "success" : "danger", s.backupOk ? "Fresh" : s.backupStale ? "Stale / missing" : "Failed")),
              el("td", { className: "rp-mono", textContent: s.backupAgeHours !== null ? `${s.backupAgeHours}h ago` : "Never" }),
              el("td", {}, s.drillAt ? pill(s.drillOk ? "success" : "danger", `${s.drillOk ? "Passed" : "Failed"} · ${when(s.drillAt)}`) : pill("neutral", "Not yet")),
              el("td", { className: "cr-end" }, openBtn));
          }))))
    : null;

  return el("div", { className: "cr-list" }, hero, kpis, tableCard);
}

export function renderDeliverabilityDesk({ el, pill, button, data, onResumeNewsletter, onInspect }) {
  if (!data) return null;
  const { totals = {}, pausedCount = 0, atRiskCount = 0, shops = [] } = data;
  const kpis = el("div", { className: "rp-kpi-grid" },
    el("div", { className: "rp-metric", dataset: { tile: "mint" } },
      el("div", { className: "rp-metric-label", textContent: "Emails sent (7d)" }),
      el("div", { className: "rp-metric-value", textContent: String(totals.sent ?? 0) }),
      el("div", { className: "rp-metric-foot", textContent: `${totals.bounced ?? 0} bounced · ${totals.complained ?? 0} spam` })),
    el("div", { className: "rp-metric", ...(totals.bounceRatePct > 4 ? { dataset: { tile: "apricot" } } : {}) },
      el("div", { className: "rp-metric-label", textContent: "Fleet bounce rate" }),
      el("div", { className: "rp-metric-value", textContent: `${totals.bounceRatePct ?? 0}%` }),
      el("div", { className: "rp-metric-foot", textContent: "Limit: <= 4.0%" })),
    el("div", { className: "rp-metric", ...(pausedCount ? { dataset: { tile: "apricot" } } : {}) },
      el("div", { className: "rp-metric-label", textContent: "Newsletters paused" }),
      el("div", { className: "rp-metric-value", textContent: String(pausedCount) }),
      el("div", { className: "rp-metric-foot", textContent: `${atRiskCount} approaching limit` })));

  const tableCard = shops.length
    ? el("div", { className: "rp-table-wrap" },
        el("table", { className: "rp-table" },
          el("thead", {}, el("tr", {},
            el("th", { scope: "col", textContent: "Shop" }),
            el("th", { scope: "col", textContent: "Reputation" }),
            el("th", { scope: "col", textContent: "Sent (7d)" }),
            el("th", { scope: "col", textContent: "Bounces" }),
            el("th", { scope: "col", textContent: "Complaints" }),
            el("th", { scope: "col", className: "cr-end", textContent: "Actions" }))),
          el("tbody", {}, ...shops.map((s) => {
            const resumeBtn = s.paused ? button("Resume newsletter", "primary") : null;
            resumeBtn?.addEventListener("click", () => onResumeNewsletter(s));
            const openBtn = button("Inspect shop", "ghost");
            openBtn.addEventListener("click", () => onInspect(s.shopId));
            return el("tr", {},
              el("td", { className: "rp-lead", textContent: s.pressName }),
              el("td", {}, pill(s.paused ? "danger" : s.atRisk ? "warning" : "success", s.paused ? "Paused" : s.atRisk ? "Watch" : "Healthy")),
              el("td", { className: "rp-mono", textContent: String(s.sent) }),
              el("td", { className: "rp-mono", textContent: `${s.bounced} (${s.bounceRatePct}%)` }),
              el("td", { className: "rp-mono", textContent: `${s.complained} (${s.complaintRatePct}%)` }),
              el("td", { className: "cr-end" }, el("div", { className: "cr-actions" }, resumeBtn, openBtn)));
          }))))
    : el("div", { className: "rp-state" },
        el("p", { className: "rp-state-title", textContent: "No email traffic recorded yet" }),
        el("p", { className: "rp-state-desc", textContent: "Newsletter and transactional delivery stats appear once shops send mail." }));

  return el("div", { className: "cr-list" }, kpis, tableCard);
}

export function renderPricingAudit({ el, pill, button, data, onInspect }) {
  if (!data) return null;
  const { founding = {}, customFees = [], defaultFee = {} } = data;
  const pct = founding.limit ? Math.min(100, Math.round((founding.claimed / founding.limit) * 100)) : 0;

  const foundingCard = el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 20px" },
      el("div", { className: "cr-row" },
        el("h3", { className: "cr-title cr-grow", textContent: "Founding seats tracker" }),
        pill(founding.active ? "info" : "neutral", founding.active ? `${founding.percentOff}% off · ${founding.claimed} of ${founding.limit}` : "Offer off")),
      el("div", { className: "cr-progress-bar", role: "progressbar", ariaValueNow: String(pct), ariaValueMin: "0", ariaValueMax: "100" },
        el("span", { style: `width: ${pct}%` })),
      el("p", { className: "rp-hint", textContent: founding.active ? `${founding.remaining} founding seat${founding.remaining === 1 ? "" : "s"} remaining.` : "Turn on Founding offer in the form above to cap discounted seats." }),
      founding.shops?.length
        ? el("p", { className: "cr-meta", textContent: `Founding shops: ${founding.shops.map((s) => s.pressName).join(", ")}` })
        : null));

  const feesCard = el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 20px" },
      el("div", { className: "cr-row" },
        el("h3", { className: "cr-title cr-grow", textContent: "Custom per-order fee overrides" }),
        pill("neutral", `Default: ${(defaultFee.basisPoints ?? 0) / 100}%`)),
      customFees.length
        ? el("div", { className: "cr-list", style: "margin-top: 12px" },
            ...customFees.map((f) => {
              const btn = button("Inspect shop", "ghost");
              btn.addEventListener("click", () => onInspect(f.shopId));
              return el("div", { className: "cr-row" },
                el("strong", { className: "cr-grow", textContent: f.pressName }),
                pill("info", `${f.basisPoints / 100}%${f.refunded ? " · refunded" : ""}`),
                f.next ? pill("warning", `Changing to ${f.next.basisPoints / 100}%`) : null,
                btn);
            }))
        : el("p", { className: "rp-hint", textContent: "Every live shop is currently on the default per-order fee." })));

  return el("div", { className: "cr-list" }, foundingCard, feesCard);
}
