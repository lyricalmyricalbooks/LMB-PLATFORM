// Amounts come formatted by the billing service, including the payer's currency.
export function alertAmount(value) {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents <= 1000000 ? cents : null;
}
export function costSummary(costs, french = false) {
  if (!costs?.estimate) return null;
  const { estimate, measured, monthWords, currency } = costs;
  const amount = measured && !estimate.freeTrial ? estimate.beforeTax?.text : null;
  if (french) return {
    amount: estimate.freeTrial ? "Essai" : amount ? costMoney(estimate.beforeTax, currency, true) : "En attente",
    label: monthLabel(costs.month, true) + " · " + currency,
    explanation: estimate.freeTrial ? "Votre essai couvre ce mois. Les tarifs habituels sont indiqués à titre informatif."
      : !amount ? "L’estimation sera disponible dès que votre utilisation aura été mesurée."
      : "Estimation du forfait et de l’utilisation avant taxes. Consultez vos factures pour les montants définitifs, y compris les autres frais.",
  };
  return {
    amount: estimate.freeTrial ? "Trial" : amount || "Pending",
    label: monthWords + " · " + currency,
    explanation: estimate.freeTrial ? "The trial covers this month. Regular pricing is shown for reference."
      : !amount ? "We haven’t counted this month’s use yet. Your estimate will show here once we have."
      : "Estimated plan and usage before tax. Other charges may apply. See invoices for final amounts.",
  };
}

export function monthLabel(month, french) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return "";
  return new Intl.DateTimeFormat(french ? "fr-CA" : "en-CA", {
    month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(month + "-01T00:00:00Z"));
}

export function costMoney(value, currency, french) {
  if (!Number.isSafeInteger(value?.cents)) return value?.text || (french ? "En attente" : "Pending");
  if (!french && value.text) return value.text;
  if (!french) return new Intl.NumberFormat("en", { style: "currency", currency }).format(value.cents / 100).replace("$", currency === "USD" ? "US$" : "$");
  return new Intl.NumberFormat("fr-CA", {
    style: "currency", currency, currencyDisplay: "code",
  }).format(value.cents / 100);
}

const groupNames = {
  visitors: "Visites", storage: "Photos et fichiers", work: "Commandes et entretien",
  records: "Données de la boutique", emails: "Courriels",
};
export function groupLabel(group, french) {
  return french ? groupNames[group.id] ?? group.words : group.words;
}

// The dashboard and download use the same integer amounts supplied by billing.
// A blank month is missing data, never a free month.
export function usageHistory(costs) {
  return (costs.trend ?? []).filter(row => Number.isSafeInteger(row.cents) && (!row.now || costs.measured));
}

export function usageExport(costs, french) {
  const title = french ? ["Mois", "Catégorie", "Montant", "Devise"] : ["Month", "Category", "Amount", "Currency"];
  const rows = [title];
  const add = (month, label, cents) => {
    if (Number.isSafeInteger(cents)) rows.push([month, label, cents, costs.currency]);
  };
  for (const m of usageHistory(costs)) {
    add(m.month, m.now ? (french ? "Utilisation prévue" : "Projected usage")
      : (french ? "Utilisation passée" : "Past usage"), m.cents);
  }
  if (costs.measured) {
    for (const g of costs.groups ?? []) {
      add(costs.month, (french ? "À ce jour · " : "To date · ") + groupLabel(g, french), g.cents);
    }
  }
  return csv(rows);
}

function csv(rows) {
  const quote = value => typeof value === "number" && Number.isSafeInteger(value) ? (value / 100).toFixed(2) : '"' + String(value).replace(/^([\s]*[=+@-])/, "'$1").replaceAll('"', '""') + '"';
  return "\uFEFF" + rows.map(row => row.map(quote).join(",")).join("\r\n") + "\r\n";
}

// Only export issued records, excluding upcoming estimates, billing addresses and private payment links.
export function invoiceExport(invoices, french) {
  const header = french
    ? ["Facture", "Date (UTC)", "État", "Devise", "Total", "Taxes", "Montant payé", "Solde à payer"]
    : ["Invoice", "Date (UTC)", "Status", "Currency", "Total", "Tax", "Paid", "Balance due"];
  const names = { paid: "Payée", open: "À payer", uncollectible: "Impayée", void: "Annulée", draft: "À venir" };
  return csv([header, ...invoices.map(i => [
    String(i.number || i.id || ""), String(i.date ?? "").slice(0, 10),
    french ? names[i.status] ?? i.status : i.status, i.currency || i.paper?.currency || "",
    ...[i.totalCents, i.taxCents, i.paidCents, i.remainingCents].map(n => Number.isSafeInteger(n) ? n : ""),
  ])]);
}

// Match the issue date shown on the billing page, including at month boundaries.
const issueMonth = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Toronto", year: "numeric", month: "2-digit",
});

export function invoiceReview(rows, { search = "", status = "", month = "" } = {}) {
  const query = search.trim().toLowerCase();
  const balances = new Map();
  let unknown = 0;
  const matches = rows.filter(row => {
    if (status && row.status !== status) return false;
    if (month && (!row.date || !Number.isFinite(Date.parse(row.date))
      || issueMonth.format(new Date(row.date)) !== month)) return false;
    return String(row.number || "").toLowerCase().includes(query);
  });
  for (const { status, currency, remainingCents } of matches) {
    if (status !== "open") continue;
    if (!["CAD", "USD"].includes(currency) || !Number.isSafeInteger(remainingCents) || remainingCents < 0) {
      unknown++;
      continue;
    }
    if (remainingCents) balances.set(currency, (balances.get(currency) || 0) + remainingCents);
  }
  return { matches, balances, unknown };
}

// Stage all requested pages before replacing anything visible or downloadable.
export async function readInvoicePages(fetchPage, active, count, previous = new Map(), cursor = null) {
  const invoices = new Map(previous);
  const seen = new Set();
  let pages = 0;
  do {
    if (!active()) return null;
    seen.add(cursor);
    const page = await fetchPage(cursor);
    if (!active()) return null;
    for (const item of page.invoices) invoices.set(item.id || item.number || invoices.size, item);
    pages++;
    cursor = page.more ? page.after : null;
    if (page.more && (!cursor || seen.has(cursor))) throw new Error("Invalid invoice cursor");
  } while (cursor && pages < count);
  return { invoices, after: cursor, pages };
}
