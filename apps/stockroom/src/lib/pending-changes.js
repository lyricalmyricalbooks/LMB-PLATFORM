// Show upload metadata only. Sale records and customer details never enter this view.
export function pendingGroups(items, inFlight, now = Date.now()) {
  const groups = new Map();
  for (const item of items) {
    let group = groups.get(item.bookId);
    if (!group) {
      group = { bookId: item.bookId, count: 0, oldest: null, retryAt: null, sending: false, recovered: 0 };
      groups.set(item.bookId, group);
    }
    group.count++;
    if (item === inFlight) group.sending = true;
    if (item.adopted) group.recovered++;
    if (Number.isFinite(item.ts) && item.ts > 0 && item.ts <= now)
      group.oldest = Math.min(group.oldest ?? Infinity, item.ts);
    if (Number.isFinite(item.retryAt) && item.retryAt > now)
      group.retryAt = Math.min(group.retryAt ?? Infinity, item.retryAt);
  }
  return [...groups.values()].sort((a, b) => (a.oldest ?? Infinity) - (b.oldest ?? Infinity));
}

export function pendingReview({ read, retry }) {
  const dialog = document.getElementById("pending-review");
  const show = document.getElementById("pending-open");
  if (!dialog || !show) return () => {};
  const refresh = dialog.querySelector("[data-retry]");
  const summary = dialog.querySelector("[data-summary]");
  const rows = dialog.querySelector("ul");
  let timer;
  function paint() {
    const data = read();
    show.hidden = !data?.items.length;
    if (!data) {
      if (dialog.open) dialog.close();
      rows.replaceChildren();
      summary.textContent = "";
      return;
    }
    const fr = /^fr/i.test(document.documentElement.lang);
    const t = (en, french) => fr ? french : en;
    show.textContent = t("Review pending changes", "Voir les modifications en attente");
    if (!dialog.open) return;
    const groups = pendingGroups(data.items, data.inFlight);
    const format = value => new Date(value).toLocaleString(fr ? "fr-CA" : "en-CA", { dateStyle: "short", timeStyle: "medium" });
    dialog.querySelector("h2").textContent = t("Pending changes on this tab", "Modifications en attente dans cet onglet");
    dialog.querySelector("[data-close]").textContent = t("Close", "Fermer");
    summary.textContent = !groups.length ? t("No changes waiting in this tab.", "Aucune modification en attente dans cet onglet.")
      : data.atRisk ? t("Keep this tab open. These changes may be lost if you close it.", "Gardez cet onglet ouvert pour éviter de perdre vos modifications.")
      : !data.online ? t("Offline. Uploads resume when you reconnect.", "Hors ligne. Les envois reprendront à la reconnexion.")
      : !data.ready ? t("Waiting for the connection to the shop.", "En attente de connexion à la boutique.")
      : t("Changes upload automatically. Check before entering a sale again.", "Envoi automatique. Vérifiez avant de saisir une vente de nouveau.");
    refresh.textContent = t("Retry uploads", "Réessayer les envois");
    refresh.disabled = !groups.length || !data.online || !data.ready || data.busy;
    rows.replaceChildren(...groups.map(group => {
      const row = document.createElement("li");
      const name = document.createElement("strong");
      name.textContent = data.title(group.bookId) || t("Unknown item", "Article inconnu");
      const note = document.createElement("p");
      note.textContent = [
        t("Waiting", "En attente") + " · " + group.count,
        group.sending && t("Sending…", "Envoi…"),
        group.oldest && t("Oldest change ", "Plus ancienne modification ") + format(group.oldest),
        group.recovered && t("Recovered from another tab · ", "Récupérées d’un autre onglet · ") + group.recovered,
        group.retryAt && data.online && t("Next retry ", "Nouvel essai ") + format(group.retryAt),
      ].filter(Boolean).join(" · ");
      row.append(name, note);
      return row;
    }));
  }
  show.addEventListener("click", () => {
    if (!read()?.items.length || dialog.open) return;
    dialog.showModal();
    paint();
    clearInterval(timer);
    timer = setInterval(paint, 3000);
  });
  dialog.addEventListener("close", () => {
    clearInterval(timer);
    rows.replaceChildren();
    summary.textContent = "";
  });
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  refresh.addEventListener("click", () => {
    const data = read();
    if (!dialog.open || !data?.items.length || !data.online || !data.ready || data.busy) return;
    retry();
    paint();
  });
  return paint;
}
