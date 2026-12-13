// Read only. Never return a settings document, the server environment or other owners' records.
const read = async fn => {
  try { return await fn(); } catch { return undefined; }
};

export async function regionalReview(row, profile, { shopData, stockroomData, envFiles, registry, realTimeZone, recordsFor }) {
  const { shopId, country, currency = "CAD" } = row;
  const expected = { US: "USD", CA: "CAD" }[country];
  const zone = realTimeZone(row.timeZone);
  const billed = row.billing?.currency;
  const warnings = [];
  if (!expected || expected !== currency) warnings.push("Country and currency need review. Check the original signup before changing prices.");
  if (!zone) warnings.push("Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.");
  if (!profile) warnings.push("Shop profile unavailable. Check setup before relying on storefront prices.");
  else {
    if ((profile.currency ?? "CAD") !== currency) warnings.push("Storefront currency differs from the shop record. Check the published profile before taking orders.");
    if (zone && (profile.timeZone ?? "America/Toronto") !== zone) warnings.push("Storefront dates may differ from reports. Check the profile time zone.");
  }
  if (billed && billed !== currency) {
    const shops = row.accountId && await read(() => registry.listShops());
    const shared = Array.isArray(shops) && shops.some(other => other.shopId !== shopId &&
      other.accountId === row.accountId && other.billing?.currency === billed && other.currency === billed);
    if (!shared) warnings.push("Billing differs from selling currency. Check the payer’s first subscription before changing any fees.");
  }
  if (row.status !== "live") return { country, currency, warnings };
  const shop = profile?.apps?.shop !== false;
  const stock = profile?.apps?.stockroom === true;
  const [website, shipping, ledger, env] = await Promise.all([
    shop && read(() => shopData.get(shopId, "settings/website")),
    shop && read(() => shopData.list(shopId, "shipping-profiles")),
    stock && read(async () => {
      if (!await stockroomData.ready(shopId)) return undefined;
      const saved = await stockroomData.get(shopId, "settings/taxCenter");
      return typeof saved?.data === "string" ? JSON.parse(saved.data) : saved?.data ?? saved;
    }),
    shop && read(async () => {
      const records = await recordsFor?.(shopId);
      if (records) return await records.get(shopId);
      const text = await envFiles.read(shopId);
      if (!text) return null;
      return { server: {
        SHOP_CURRENCY: text.match(/^SHOP_CURRENCY="?([A-Za-z]{3})"?\s*$/m)?.[1],
        SHOP_TIME_ZONE: text.match(/^SHOP_TIME_ZONE="?([^"\s]+)"?\s*$/m)?.[1],
      } };
    }),
  ]);
  if (shop) {
    if (env?.profile && ((env.profile.currency ?? "CAD") !== currency || (zone && (env.profile.timeZone ?? "America/Toronto") !== zone)))
      warnings.push("Published shop settings differ from the registry. Check the live profile before publishing again.");
    if (env?.server) {
      const serverCurrency = env.server.SHOP_CURRENCY ?? "CAD";
      const serverZone = env.server.SHOP_TIME_ZONE ?? "America/Toronto";
      if (serverCurrency !== currency) warnings.push("Server currency differs. Check checkout configuration before accepting payments.");
      if (zone && serverZone !== zone) warnings.push("Server dates may differ from the shop. Check the server time zone.");
    } else warnings.push("Server settings unavailable. Verify currency and time zone before taking orders.");
    if (website === undefined) warnings.push("Tax settings unavailable. Check Sales tax in the shop.");
    else if (website?.taxes?.collect !== false && !website?.taxes?.rates?.some?.(r => Number(r?.rate) > 0 || r?.auto))
      warnings.push("No tax rates configured. Review Sales tax with the owner if collection is required.");
    if (!Array.isArray(shipping)) warnings.push("Shipping settings unavailable. Review domestic delivery in Shipping.");
    else {
      const general = shipping.find(p => p.id === "general-profile" || p.data?.isDefault) ?? (shipping.length === 1 ? shipping[0] : null);
      const home = country === "US" ? ["US", "USA", "UNITED STATES", "UNITED STATES OF AMERICA"] : ["CA", "CANADA"];
      const zones = general?.data?.zones;
      if (Array.isArray(zones) && !zones.some(z => z?.restOfWorld ||
        /^(international|everywhere else|rest of world|worldwide|global|anywhere)$/i.test(z?.region) ||
        z?.continents?.some?.(c => /^(NA|North America)$/i.test(c)) ||
        [z?.region, ...(Array.isArray(z?.countries) ? z.countries : []), ...(Array.isArray(z?.regions) ? z.regions : [])].some(c => home.includes(String(c).toUpperCase().split("-")[0]))))
        warnings.push("Default shipping may exclude domestic addresses. Check the home country in Shipping.");
    }
  }
  if (stock && ledger === undefined) warnings.push("Stockroom settings unavailable. Verify the ledger currency before reporting.");
  if (ledger?.settings?.baseCurrency && ledger.settings.baseCurrency !== currency)
    warnings.push("Stockroom currency differs. Confirm exchange rates before combining sales reports.");
  return { country, currency, warnings };
}
