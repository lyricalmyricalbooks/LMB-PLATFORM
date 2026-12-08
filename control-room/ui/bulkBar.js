// Modular bulk selection action bar and RFC-4180 CSV exporter for All shops (E1).
// Pure DOM builder — zero innerHTML.

/** Downloads a CSV file using RFC-4180 escaping. */
export function downloadCsv(filename, headers, rows) {
  const escape = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))];
  const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Renders the bulk action bar when one or more shops are selected. */
export function renderBulkBar({ el, button, count, onTag, onCheck, onRing, onExport, onClear }) {
  if (!count) return null;

  const ringSelect = el("select", { className: "rp-select", ariaLabel: "Set release ring for selected shops" },
    el("option", { value: "", textContent: "Set ring…" }),
    el("option", { value: "canary", textContent: "Ring: Canary" }),
    el("option", { value: "general", textContent: "Ring: General" }),
    el("option", { value: "pinned", textContent: "Ring: Pinned" }));
  ringSelect.addEventListener("change", () => {
    const val = ringSelect.value;
    ringSelect.value = "";
    if (val) onRing(val);
  });

  const tagBtn = button("Add tag", "secondary");
  tagBtn.addEventListener("click", onTag);
  const checkBtn = button("Run self-checks", "secondary");
  checkBtn.addEventListener("click", onCheck);
  const exportBtn = button("Export selected CSV", "secondary");
  exportBtn.addEventListener("click", onExport);
  const clearBtn = button("Clear", "ghost");
  clearBtn.addEventListener("click", onClear);

  return el("div", { className: "cr-bulk-bar", role: "region", ariaLabel: "Bulk actions" },
    el("strong", { className: "cr-bulk-count", textContent: `${count} shop${count === 1 ? "" : "s"} selected` }),
    el("div", { className: "cr-bulk-actions" }, tagBtn, checkBtn, ringSelect, exportBtn, clearBtn));
}
