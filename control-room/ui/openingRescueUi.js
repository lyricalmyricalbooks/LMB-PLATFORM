// Modular Opening Doctor & Stuck Sign-Up Rescue UI for Control Room (Pillar C4).
// Pure DOM builder using el/button/pill helpers — zero innerHTML.

export function renderOpeningDoctor({ data, el, button, pill, onRefresh }) {
  const checks = Array.isArray(data?.checks) ? data.checks : [];
  const refresh = button("Run check again", "secondary");
  refresh.addEventListener("click", () => onRefresh());

  return el("div", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 16px" },
      el("div", { className: "cr-row", style: "margin-bottom: 10px" },
        el("h3", { className: "cr-title cr-grow", textContent: "Shop opening pre-flight check" }),
        pill(data?.healthy ? "success" : "warning", data?.healthy ? "Healthy" : "Needs attention"),
        refresh),
      el("ul", { className: "cr-doctor-list" },
        ...checks.map((c) => {
          const tone = c.severity === "block" ? "danger" : c.severity === "warn" ? "warning" : "success";
          const label = c.severity === "block" ? "Blocked" : c.severity === "warn" ? "Look" : "OK";
          return el("li", { className: "cr-doctor-item" },
            el("div", { className: "cr-row" },
              pill(tone, label),
              el("strong", { className: "cr-grow", textContent: c.summary })),
            !c.ok && c.fix ? el("p", { className: "rp-hint", textContent: `Fix: ${c.fix}`, style: "margin: 4px 0 0" }) : null);
        }))));
}

export function renderStuckSignups({ stuckSignups = [], el, button, pill, onForceResume, onResendWelcome }) {
  if (!stuckSignups.length) return null;
  return el("div", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 16px" },
      el("div", { className: "cr-row", style: "margin-bottom: 10px" },
        el("h3", { className: "cr-title cr-grow", textContent: "Stuck sign-ups needing rescue" }),
        pill("danger", `${stuckSignups.length} stuck`)),
      el("div", { className: "cr-list" },
        ...stuckSignups.map((item) => {
          const resumeBtn = button("Force-resume", "primary");
          resumeBtn.addEventListener("click", async () => {
            resumeBtn.disabled = true;
            await onForceResume(item.shopId);
            resumeBtn.disabled = false;
          });
          const resendBtn = button("Resend welcome", "secondary");
          resendBtn.addEventListener("click", async () => {
            resendBtn.disabled = true;
            await onResendWelcome(item.shopId);
            resendBtn.disabled = false;
          });
          return el("div", { className: "cr-row" },
            el("div", { className: "cr-grow" },
              el("strong", { className: "rp-mono", textContent: item.shopId }),
              el("p", { className: "rp-hint", textContent: `Status: ${item.status} · Reason: ${item.reason} (${item.ageMinutes ?? 0}m)`, style: "margin: 2px 0 0" })),
            el("div", { className: "cr-actions", style: "margin-top: 0" }, resumeBtn, resendBtn));
        }))));
}
