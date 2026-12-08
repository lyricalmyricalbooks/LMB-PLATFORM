// Enterprise Revenue Intelligence, Team Access Matrix, and Incident Command renderers (E3 & E6).
// Pure DOM builder — zero innerHTML.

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
    const noteInput = el("input", { className: "rp-input", type: "text", placeholder: "Update for the status page (optional)…", maxLength: 500 });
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
        el("p", { className: "cr-meta", textContent: `Area: ${inc.area} · Opened ${new Date(inc.openedAt).toLocaleString()} by ${inc.openedBy ?? "admin"}${inc.told?.length ? ` · ${inc.told.length} ${inc.told.length === 1 ? "shop" : "shops"} emailed` : ""}` }),
        el("ul", { className: "cr-history" }, ...(inc.timeline ?? []).map((t) => el("li", { textContent: `${new Date(t.at).toLocaleTimeString()} · ${t.state}: ${t.note}` }))),
        el("div", { className: "cr-actions" }, noteInput, ...stepBtns)));
  });

  const titleInput = el("input", { className: "rp-input", name: "title", required: true, minLength: 3, maxLength: 160, placeholder: "e.g., Stripe checkout timeouts in CA-East" });
  const areaInput = el("input", { className: "rp-input", name: "area", maxLength: 60, value: "Platform" });
  const sevSelect = el("select", { className: "rp-select", name: "severity" },
    el("option", { value: "minor", textContent: "Minor" }),
    el("option", { value: "major", textContent: "Major" }),
    el("option", { value: "critical", textContent: "Critical" }));
  const tellSelect = el("select", { className: "rp-select", name: "tell" },
    el("option", { value: "trouble", textContent: "Shops failing their checks now" }),
    el("option", { value: "all", textContent: "Every live shop" }),
    el("option", { value: "none", textContent: "Nobody" }));
  const form = el("form", { className: "rp-card" },
    el("div", { className: "rp-card-body cr-form", style: "padding-top: 20px" },
      el("h2", { className: "cr-card-title", textContent: "Open an incident" }),
      el("div", { className: "cr-form-grid" },
        el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Title" }), titleInput),
        el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Area" }), areaInput),
        el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Severity" }), sevSelect),
        el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Email" }), tellSelect)),
      el("p", { className: "rp-hint", textContent: "The title and your notes show on the public status page, so write them for shops. Shops you email now hear again when you resolve it." }),
      el("div", {}, el("button", { type: "submit", className: "rp-btn rp-btn-danger", textContent: "Start incident" }))));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    onOpen({ title: titleInput.value, area: areaInput.value, severity: sevSelect.value, tell: tellSelect.value });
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
