// Platform Feature Flags & Emergency Kill Switches Bento UI renderer (E4).
// Pure DOM builder — zero innerHTML.

const SCOPES = [
  ["off", "Off"],
  ["test", "Test"],
  ["canary", "Canary"],
  ["all", "All"],
];

export function renderFlagsPage({ el, pill, button, data, onSetScope, onToggleKillSwitch }) {
  const flags = data?.flags ?? [];
  const killSwitches = data?.killSwitches ?? [];

  const flagCards = flags.map((flag) => {
    const seg = el("div", { className: "cr-seg", role: "group", ariaLabel: `Rollout for ${flag.label}` },
      ...SCOPES.map(([scope, label]) => {
        const active = flag.scope === scope;
        const btn = el("button", {
          type: "button",
          className: `cr-seg-btn${active ? " is-active" : ""}`,
          textContent: label,
          ariaPressed: active ? "true" : "false",
        });
        btn.addEventListener("click", () => { if (!active) onSetScope(flag, scope); });
        return btn;
      }));

    return el("article", { className: "rp-card" },
      el("div", { className: "rp-card-body", style: "padding-top: 20px" },
        el("div", { className: "cr-row" },
          el("h3", { className: "cr-title cr-grow", textContent: flag.label }),
          pill(flag.inRollout ? "info" : "neutral", `${flag.inRollout ?? 0} shop${flag.inRollout === 1 ? "" : "s"} in rollout`),
          flag.adoptedCount ? pill("success", `${flag.adoptedCount} using it`) : null),
        el("p", { className: "rp-hint", textContent: flag.summary, style: "margin: 6px 0 12px" }),
        seg,
        flag.updatedAt ? el("p", { className: "cr-meta", style: "margin-top: 10px" }, `Updated ${new Date(flag.updatedAt).toLocaleDateString()} by ${flag.updatedBy ?? "admin"}${flag.lastApply ? `: turned on in ${flag.lastApply.on}, off in ${flag.lastApply.off}${flag.lastApply.problems ? `, ${flag.lastApply.problems} couldn't be changed` : ""}` : ""}`) : null));
  });

  const killRows = killSwitches.map((ks) => {
    const toggle = button(ks.paused ? "Resume" : "Pause now", ks.paused ? "primary" : "danger");
    toggle.addEventListener("click", () => onToggleKillSwitch(ks, !ks.paused));
    return el("div", { className: "cr-row", style: "padding: 12px 0; border-top: 1px solid var(--rp-divider);" },
      el("div", { className: "cr-grow" },
        el("div", { className: "cr-row" },
          el("strong", { textContent: ks.label }),
          pill(ks.paused ? "danger" : "success", ks.paused ? "Paused" : "Running")),
        el("p", { className: "rp-hint", textContent: ks.summary, style: "margin: 4px 0 0" })),
      toggle);
  });

  return el("div", { className: "cr-list" },
    el("div", { className: "cr-flag-grid" }, ...flagCards),
    el("article", { className: "rp-card" },
      el("div", { className: "rp-card-body", style: "padding-top: 20px" },
        el("h2", { className: "cr-card-title", textContent: "Emergency switches" }),
        el("p", { className: "rp-hint", textContent: "Each one pauses that work for every shop at once, until you resume it. Every change is logged." }),
        ...killRows)));
}
