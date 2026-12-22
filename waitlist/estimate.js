// All amounts are in the selected billing currency. Never convert a CAD example into US dollars.
export function estimateCents(fees, currency, raw) {
  const base = fees?.[currency]?.feeCents;
  if (!["CAD", "USD"].includes(currency) || !Number.isSafeInteger(base) || base < 0 || decimal(raw) === null) return null;
  const total = base + decimal(raw);
  return Number.isSafeInteger(total) ? total : null;
}

function decimal(raw) {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(String(raw).trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

// Apply the entered percentage to one representative payment before multiplying by volume.
export function processingEstimate([count, average, percent, fixed], bill) {
  const sales = /^\d{1,6}$/.test(String(count).trim()) ? Number(count) : null;
  const [value, rate, flat] = [average, percent, fixed].map(decimal);
  if (!sales || !value || rate === null || rate > 10000 || flat === null || !Number.isSafeInteger(bill) || bill < 0) return null;
  const perSale = Math.round(value * rate / 10000) + flat;
  const processing = perSale * sales;
  return { perSale, processing, combined: processing + bill };
}

const copy = {
  "en-CA": {
    title: "Estimate your monthly bill", market: "Where is your business?",
    canada: "Canada · CAD", us: "United States · USD", cost: "Estimated monthly usage cost",
    invalid: "Enter an amount with up to two decimal places.", base: "Monthly fee", total: "Estimated total",
    note: "Use the example shops below as a guide. Enter your expected storage, traffic and email costs in the selected currency. The estimate excludes taxes, payment processing fees and discounts.",
  },
  "fr-CA": {
    title: "Estimez votre facture mensuelle", market: "Où est située votre entreprise?",
    canada: "Canada · CAD", us: "États-Unis · USD", cost: "Coût mensuel d’utilisation prévu",
    invalid: "Entrez un montant avec au plus deux décimales.", base: "Frais mensuels", total: "Total estimé",
    note: "Les exemples ci-dessous servent de repères. Entrez les frais prévus de stockage, de trafic et de courriels dans la devise choisie. Les taxes, les frais de traitement des paiements et les rabais sont exclus.",
  },
};

export function mountEstimate(root, fees, locale = "en-CA", view = {}) {
  if (!root || ["CAD", "USD"].some(code => estimateCents(fees, code, "0") === null)) return;
  const market = root.querySelector("select");
  const cost = root.querySelector("input");
  const result = root.querySelector("output");
  const t = (en, fr) => locale === "fr-CA" ? fr : en;
  const node = (tag, props = {}, ...children) => {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
  };
  const scenario = node("select");
  const example = node("label", {}, t("Start from an example", "Partir d’un exemple"), scenario);
  cost.parentElement.before(example);
  function examples() {
    const choices = market.value === view.currency ? (view.examples ?? []).filter(e => Number.isSafeInteger(e.runningCents) && e.runningCents >= 0) : [];
    scenario.replaceChildren(new Option(t("My own estimate", "Ma propre estimation"), ""),
      ...choices.map(e => new Option(e.name + " · " + e.line, String(e.runningCents))));
    example.hidden = !choices.length;
  }
  const fields = [t("Payments per month", "Paiements par mois"), t("Average payment", "Paiement moyen"),
    t("Provider rate (%)", "Taux du fournisseur (%)"), t("Fixed fee per payment", "Frais fixes par paiement")]
    .map((label, i) => node("label", {}, label, node("input", { inputMode: i ? "decimal" : "numeric", maxLength: i ? 10 : 6 })));
  const inputs = fields.map(label => label.querySelector("input"));
  const breakdown = node("output");
  breakdown.setAttribute("aria-live", "polite");
  root.append(node("details", {},
    node("summary", {}, t("Include payment processing in your budget", "Inclure le traitement des paiements dans votre budget")),
    node("p", { className: "hint" }, t(
      "Enter your provider’s rates for one payment type. The example assumes equal payments and rounds each fee to the nearest cent. Other fees may apply.",
      "Entrez les tarifs de votre fournisseur pour un seul type de paiement. Cet exemple suppose des paiements égaux et arrondit les frais au cent près. D’autres frais peuvent s’appliquer.")),
    node("div", { className: "cost-fields" }, ...fields), breakdown));
  function update() {
    root.lang = locale;
    const words = copy[locale];
    for (const item of root.querySelectorAll("[data-word]")) item.textContent = words[item.dataset.word];
    const currency = market.value;
    const format = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code" });
    const cents = estimateCents(fees, currency, cost.value);
    cost.setAttribute("aria-invalid", String(cents === null));
    root.querySelector("[data-base]").textContent = words.base + " · " + format.format(fees[currency].feeCents / 100);
    result.textContent = cents === null ? words.invalid : words.total + " · " + format.format(cents / 100);
    const values = inputs.map(input => input.value.trim());
    const budget = processingEstimate(values, cents);
    if (!budget) {
      breakdown.textContent = cents === null ? words.invalid : values.includes("")
        ? t("Complete all four fields. Enter zero for any fee that doesn’t apply.", "Remplissez les quatre champs. Inscrivez zéro pour les frais qui ne s’appliquent pas.")
        : t("Enter a positive whole payment count, a positive amount and a rate from 0 to 100%. Use up to two decimals.",
          "Entrez un nombre entier positif de paiements, un montant positif et un taux de 0 à 100 %. Utilisez au plus deux décimales.");
      return;
    }
    breakdown.replaceChildren(...[
      [t("Fee per payment", "Frais par paiement"), budget.perSale],
      [t("Monthly processing", "Traitement mensuel"), budget.processing],
      [t("Colophon and processing before tax", "Colophon et traitement avant taxes"), budget.combined],
    ].map(([label, amount], i) => node("span", { style: "display:block;padding:.3rem 0" },
      label + " · ", node(i === 2 ? "strong" : "span", {}, format.format(amount / 100)))));
  }
  market.onchange = () => {
    cost.value = "0";
    for (const input of inputs) input.value = "";
    examples();
    update();
  };
  scenario.onchange = () => {
    if (scenario.value) cost.value = (Number(scenario.value) / 100).toFixed(2).replace(".", t(".", ","));
    else cost.focus();
    update();
  };
  cost.oninput = () => { scenario.value = ""; update(); };
  for (const input of inputs) input.oninput = update;
  examples();
  update();
  root.hidden = false;
}
