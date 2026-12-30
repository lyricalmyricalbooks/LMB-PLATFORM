// Where the shop stands, for "They're nearby": its address (Settings › General) looked up on the free map checkout
// already uses. Looked up when it is switched on, and again when the address changes.
import { countryCodeOf, expandStreet, parseTypedAddress } from "../../features/site/addressSuggest";
import { shopAddressLine } from "../../../shared/shopCard";

const plain = (text: unknown) => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** The best answer for this address: its own door, else its street, and never one in another town or country. */
export function placeIn(features: any[], location: any): { lat: number; lng: number } | null {
  const code = countryCodeOf(String(location?.country || "")) || "", { number } = parseTypedAddress(String(location?.street || ""), code);
  const here = features.filter(({ properties: p, geometry: g }) => {
    if (![g?.coordinates?.[0], g?.coordinates?.[1]].every(Number.isFinite) || (code && plain(p?.countrycode) !== code)) return false;
    return (plain(location?.zip) && plain(p?.postcode) === plain(location?.zip)) || [p?.city, p?.town, p?.village, p?.district, p?.county].some((town) => plain(town) && plain(town) === plain(location?.city));
  });
  const best = here.find((f) => plain(f.properties?.housenumber) === plain(number)) || here.find((f) => !f.properties?.housenumber);
  return best ? { lat: best.geometry.coordinates[1], lng: best.geometry.coordinates[0] } : null;
}

/** The shop's place, or null when the map doesn't know the address or didn't answer. */
export async function lookUpPlace(location: any): Promise<{ lat: number; lng: number; of: string } | null> {
  const of = shopAddressLine(location);
  if (!of) return null;
  const { number, street } = parseTypedAddress(String(location.street), countryCodeOf(String(location.country || "")));
  const query = [`${number} ${expandStreet(street)}`.trim(), location.city, location.state].filter(Boolean).join(", ");
  try {
    const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=15&lang=en&layer=house&layer=street`, { signal: AbortSignal.timeout(8000) });
    const place = res.ok ? placeIn((await res.json()).features || [], location) : null;
    return place && { ...place, of };
  } catch { return null; }
}
