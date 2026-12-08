// Fleet version distribution, release rings, and release window Bento renderer (E2).
// Pure DOM builder — zero innerHTML.

export function renderFleetPanel({ el, pill, fleet, onFilterVersion }) {
  if (!fleet) return null;
  const win = fleet.window ?? {};
  const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");

  const windowCard = el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 20px" },
      el("div", { className: "cr-row" },
        el("h2", { className: "cr-card-title cr-grow", textContent: "Release window & rings" }),
        pill(win.open ? "success" : "warning", win.open ? "Open" : "Closed")),
      el("p", {
        className: "rp-hint",
        textContent: win.open
          ? `Releases can go out now.${win.next ? ` Closes ${when(win.next)}.` : ""}`
          : `Paused for ${win.reason ?? "quiet hours"}.${win.next ? ` Opens again ${when(win.next)}.` : ""} Security fixes can still go out.`,
      }),
      el("div", { className: "cr-ring-pills" },
        pill("info", `Test: ${fleet.ringCounts?.test ?? 0}`),
        pill("primary", `Canary: ${fleet.ringCounts?.canary ?? 0}`),
        pill("neutral", `General: ${fleet.ringCounts?.general ?? 0}`),
        pill("warning", `Pinned: ${fleet.ringCounts?.pinned ?? 0}`))));

  const versionRows = (fleet.versions ?? []).map((v) => {
    const btn = el("button", { type: "button", className: "cr-version-row", title: `Filter All shops to ${v.version}` },
      el("span", { className: "rp-mono cr-version-name", textContent: v.version }),
      el("span", { className: "cr-version-track" },
        el("span", { className: "cr-version-fill", style: `width: ${Math.max(4, v.pct)}%` })),
      el("span", { className: "rp-mono cr-version-count", textContent: `${v.count} (${v.pct}%)` }));
    btn.addEventListener("click", () => onFilterVersion?.(v.version));
    return btn;
  });

  const distCard = el("article", { className: "rp-card" },
    el("div", { className: "rp-card-body", style: "padding-top: 20px" },
      el("div", { className: "cr-row" },
        el("h2", { className: "cr-card-title cr-grow", textContent: "Fleet version distribution" }),
        fleet.latestVersion ? pill("neutral", `Latest ${fleet.latestVersion}`) : null,
        fleet.laggingCount ? pill("warning", `${fleet.laggingCount} behind`) : pill("success", "All current")),
      versionRows.length
        ? el("div", { className: "cr-version-list" }, ...versionRows)
        : el("p", { className: "rp-hint", textContent: "No live shops with a release version yet." })));

  return el("div", { className: "cr-grid" }, windowCard, distCard);
}
