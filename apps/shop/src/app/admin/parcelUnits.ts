// Parcel sizes on Buy a label and Buy labels: centimetres in a Canadian shop, inches in an American one. A size saved
// before this (always inches, some with no unit written down) is converted when it is read, and what is on screen always
// goes to the carrier with its own unit, so a price is never asked for a box 2.54 times too big or small.
import type { Parcel, ParcelPreset } from "./LabelBuyer";
import { US_SHOP } from "./moneySign";

export type SizeUnit = "cm" | "in";
export const SIZE_UNIT: SizeUnit = US_SHOP ? "in" : "cm";
export type BoxSize = { length: string; width: string; height: string };
const SIDES = ["length", "width", "height"] as const;

/** The box a label starts from until the owner picks or types one. */
export const startingBox = (unit: SizeUnit = SIZE_UNIT): BoxSize & { distance_unit: string } =>
  unit === "cm" ? { length: "25", width: "20", height: "5", distance_unit: "cm" } : { length: "10", width: "8", height: "2", distance_unit: "in" };

/** The same box in the shop's unit: 10 in is 25.4 cm. A size with no unit is inches. */
export function inShopUnit<T extends Partial<Parcel>>(parcel: T, unit: SizeUnit = SIZE_UNIT): T {
  const from = parcel?.distance_unit === "cm" ? "cm" : "in";
  const next: any = { ...parcel, distance_unit: unit };
  if (from === unit) return next;
  for (const side of SIDES) {
    const n = Number(parcel?.[side]);
    if (!(n > 0)) continue;
    next[side] = String(unit === "cm" ? Math.max(0.1, Math.round(n * 25.4) / 10) : Math.max(0.01, Math.round((n / 2.54) * 100) / 100));
  }
  return next;
}

export const presetsInShopUnit = (presets: ParcelPreset[] | null | undefined, unit: SizeUnit = SIZE_UNIT): ParcelPreset[] =>
  (presets || []).map((p) => ({ ...p, parcel: inShopUnit(p?.parcel || {}, unit) }));
