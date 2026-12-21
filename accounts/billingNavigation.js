// Rebuild the route instead of carrying one-off card returns, recovery codes or plan actions into another shop.
export function billingDestination(shopId, hash, french) {
  const section = ["#export-review", "#usage", "#invoice-title", "#plan-card", "#card-button", "#language-card"].includes(hash) ? hash : "";
  const query = new URLSearchParams({ shop: shopId, lang: french ? "fr" : "en" });
  return "/account/billing?" + query + section;
}

export function billingChoices(shops) {
  const owners = shops.filter(s => s.role === "owner" && s.shopId);
  const names = new Set();
  const duplicates = new Set();
  for (const s of owners) {
    if (names.has(s.pressName)) duplicates.add(s.pressName);
    names.add(s.pressName);
  }
  return owners.map(s => ({
    id: s.shopId,
    label: !s.pressName ? s.shopId : s.pressName + (duplicates.has(s.pressName) ? " · " + s.shopId : ""),
  }));
}
