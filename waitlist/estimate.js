// All amounts are in the selected billing currency. Never convert a CAD example into US dollars.
export function estimateCents(fees, currency, raw) {
  const base = fees?.[currency]?.feeCents;
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(String(raw).trim());
  if (!["CAD", "USD"].includes(currency) || !Number.isSafeInteger(base) || base < 0 || !match) return null;
  const total = base + Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(total) ? total : null;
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

export function mountEstimate(root, fees) {
  if (!root || ["CAD", "USD"].some(code => estimateCents(fees, code, "0") === null)) return;
  const market = root.querySelector("select");
  const cost = root.querySelector("input");
  const language = root.querySelector("button");
  const result = root.querySelector("output");
  let locale = navigator.language.startsWith("fr") ? "fr-CA" : "en-CA";
  function update() {
    root.lang = locale;
    const words = copy[locale];
    for (const item of root.querySelectorAll("[data-word]")) item.textContent = words[item.dataset.word];
    language.textContent = locale === "fr-CA" ? "English" : "Français";
    language.lang = locale === "fr-CA" ? "en" : "fr-CA";
    const currency = market.value;
    const format = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code" });
    const cents = estimateCents(fees, currency, cost.value);
    cost.setAttribute("aria-invalid", String(cents === null));
    root.querySelector("[data-base]").textContent = words.base + " · " + format.format(fees[currency].feeCents / 100);
    result.textContent = cents === null ? words.invalid : words.total + " · " + format.format(cents / 100);
  }
  language.onclick = () => { locale = locale === "fr-CA" ? "en-CA" : "fr-CA"; update(); };
  market.onchange = () => { cost.value = "0"; update(); };
  cost.oninput = update;
  update();
  root.hidden = false;
}
