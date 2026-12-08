// Enterprise Revenue Intelligence, Team Access Matrix, and Incident Command renderers (E3 & E6).
// Pure DOM builder — zero innerHTML.

export function renderRevenueIntel({ el, pill, button, data, money, onSendWeekly }) {
  if (!data) return null;
  const cur = data.currency || "CAD";
  const kpi = (label, value, foot, tile) => el("div", { className: "rp-metric", ...(tile ? { dataset: { tile } } : {}) },
    el("div", { className: "rp-metric-label", textContent: label }),
    el("div", { className: "rp-metric-value", textContent: value }),
    foot ? el("div", { className: "rp-metric-foot", textContent: foot }) : null);

  const kpis = el("div", { className: "rp-kpi-grid" },
    kpi("Monthly recurring", money(data.mrrCents, cur), `${data.payingCount} paying · ${data.trialCount} on trial`, "mint"),
    kpi("Avg per paying shop", money(data.arpuCents, cur), `${data.newPaid30d} started · ${data.churned30d} left (30d)`),
    kpi("Trial-to-paid", `${data.trialConversionPct}%`, `${data.liveCount} live shops total`),
    kpi("Platform gross margin", `${data.grossMarginPct}%`, `Costs ${money(data.totalCostCents, cur)} this month`, data.grossMarginPct < 60 ? "apricot" : null));

  const digest = data.weeklyDigest ?? {};
  const sendBtn = button("Send weekly summary now", "secondary");
  sendBtn.addEventListener("click", async () => {
    sendBtn.disabled = true;
    await onSendWeekly?.();
    sendBtn.disabled = false;
  });

  const digestCard = el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 20px" },
      el("div", { className: "cr-row" },
        el("h2", { className: "cr-card-title cr-grow", textContent: "Weekly owner summary" }),
        pill(digest.waiting ? "warning" : "success", `${digest.waiting ?? 0} waiting`),
        sendBtn),
      el("p", { className: "rp-hint", textContent: `Started this week: ${digest.started?.length ? digest.started.join(", ") : "none"} · Leaving: ${digest.leaving?.length ? digest.leaving.join(", ") : "none"}` })));

  const lowMargin = (data.lowMarginShops ?? []).length
    ? el("article", { className: "rp-card" },
        el("div", { className: "rp-card-body", style: "padding-top: 20px" },
          el("h2", { className: "cr-card-title", textContent: "High-cost / low-margin shops (cost >= 40% of fee)" }),
          el("div", { className: "cr-list" },
            ...data.lowMarginShops.map((s) => el("div", { className: "cr-row" },
              el("strong", { className: "cr-grow", textContent: s.pressName }),
              el("span", { className: "rp-mono", textContent: `Cost ${money(s.costCents, cur)} / Fee ${money(s.revenueCents, cur)}` }),
              pill(s.marginPct < 20 ? "danger" : "warning", `${s.marginPct}% margin`))))))
    : null;

  return el("div", { className: "cr-list", style: "margin-bottom: 20px;" }, kpis, digestCard, lowMargin);
}

export function renderTeamMatrix({ el, pill, members = [] }) {
  if (!members.length) return el("p", { className: "rp-hint", textContent: "No team members configured." });
  const tone = { "super-admin": "primary", support: "info", billing: "success", viewer: "neutral", backup: "warning" };
  return el("div", { className: "rp-table-wrap" },
    el("table", { className: "rp-table" },
      el("thead", {}, el("tr", {},
        el("th", { scope: "col", textContent: "Person" }),
        el("th", { scope: "col", textContent: "Role" }),
        el("th", { scope: "col", textContent: "Access" }),
        el("th", { scope: "col", textContent: "Last active" }))),
      el("tbody", {}, ...members.map((m) => el("tr", {},
        el("td", { className: "rp-lead", textContent: m.email }),
        el("td", {}, pill(tone[m.role] ?? "neutral", m.role)),
        el("td", { textContent: m.permissions }),
        el("td", { className: "rp-mono", textContent: m.lastActiveAt ? new Date(m.lastActiveAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "No actions yet" }))))));
}

export function renderIncidentConsole({ el, pill, button, data, onOpen, onUpdate }) {
  const active = data?.active ?? [];
  const history = data?.history ?? [];
  const sevTone = { critical: "danger", major: "warning", minor: "info" };

  const activeCards = active.map((inc) => {
    const noteInput = el("input", { className: "rp-input", type: "text", placeholder: "Short timeline update note (optional)…", maxLength: 500 });
    const stepBtns = ["identified", "monitoring", "resolved"]
      .filter((st) => st !== inc.state)
      .map((st) => {
        const b = button(st === "resolved" ? "Resolve incident" : `Mark ${st}`, st === "resolved" ? "primary" : "secondary");
        b.addEventListener("click", () => onUpdate(inc.id, st, noteInput.value));
        return b;
      });
    return el("article", { className: "rp-card" },
      el("div", { className: "rp-card-body", style: "padding-top: 20px" },
        el("div", { className: "cr-row" },
          el("h3", { className: "cr-title cr-grow", textContent: inc.title }),
          pill(sevTone[inc.severity] ?? "warning", inc.severity),
          pill("neutral", inc.state)),
        el("p", { className: "cr-meta", textContent: `Area: ${inc.area} · Opened ${new Date(inc.openedAt).toLocaleString()} by ${inc.openedBy ?? "admin"}` }),
        el("ul", { className: "cr-history" }, ...(inc.timeline ?? []).map((t) => el("li", { textContent: `${new Date(t.at).toLocaleTimeString()} · ${t.state}: ${t.note}` }))),
        el("div", { className: "cr-actions" }, noteInput, ...stepBtns)));
  });

  const titleInput = el("input", { className: "rp-input", name: "title", required: true, minLength: 3, maxLength: 160, placeholder: "e.g., Stripe checkout timeouts in CA-East" });
  const areaInput = el("input", { className: "rp-input", name: "area", maxLength: 60, value: "Platform" });
  const sevSelect = el("select", { className: "rp-select", name: "severity" },
    el("option", { value: "minor", textContent: "Minor" }),
    el("option", { value: "major", textContent: "Major" }),
    el("option", { value: "critical", textContent: "Critical" }));
  const form = el("form", { className: "rp-card" },
    el("div", { className: "rp-card-body cr-form", style: "padding-top: 20px" },
      el("h2", { className: "cr-card-title", textContent: "Open an incident" }),
      el("div", { className: "cr-form-grid" },
        el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Title" }), titleInput),
        el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Area" }), areaInput),
        el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Severity" }), sevSelect)),
      el("div", {}, el("button", { type: "submit", className: "rp-btn rp-btn-danger", textContent: "Start incident" }))));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    onOpen({ title: titleInput.value, area: areaInput.value, severity: sevSelect.value });
    form.reset();
  });

  const historyCard = history.length
    ? el("article", { className: "rp-card" },
        el("div", { className: "rp-card-body", style: "padding-top: 20px" },
          el("h2", { className: "cr-card-title", textContent: "Recent resolved incidents" }),
          el("ul", { className: "cr-history" }, ...history.slice(0, 5).map((h) => el("li", { textContent: `${new Date(h.openedAt).toLocaleDateString()} · [${h.severity}] ${h.title} — resolved` }))))
      )
    : null;

  return el("div", { className: "cr-list" }, ...activeCards, form, historyCard);
}
