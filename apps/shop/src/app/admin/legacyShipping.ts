// A shipping profile saved before profiles had zones, turned into one zone. Used once by api.migrateShippingProfiles.
import { toCountryCodes } from "./shippingCountries";

const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);

export function legacyZone(d: any) {
  const threshold = Number(d.freeThreshold) > 0 ? Number(d.freeThreshold) : null;
  const rate = (name: string, base: number, additional: number, minPrice: number | null, maxPrice: number | null) =>
    ({ id: newId(), name, base, additional, deliveryDays: d.deliveryDays || null, minPrice, maxPrice });
  const rates = [rate(d.serviceName || "Standard Shipping", Number(d.base) || 0, Number(d.additional) || 0, null, threshold)];
  if (threshold) rates.push(rate("Free Shipping", 0, 0, threshold, null));

  // Store ISO codes (what checkout matches on) and flag catch-all regions. The oldest profiles only have a name.
  const place = String(d.region || d.name || "").trim();
  const restOfWorld = d.restOfWorld === true || /^(everywhere else|international|rest of world|worldwide)$/i.test(place);
  const named = !restOfWorld && place ? toCountryCodes([place])[0] : null;
  const countries: string[] = Array.isArray(d.countries) && d.countries.length ? d.countries : named ? [named] : [];
  const continents: string[] = Array.isArray(d.continents) ? d.continents : [];
  const name = place || "Shipping zone";
  return { id: newId(), name, region: name, countries, ...(continents.length ? { continents } : {}), restOfWorld, rates };
}
