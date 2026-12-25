import { COUNTRIES, findCountry } from "../features/site/shippingZones";
import { SelectField } from "./riso/components";

const BY_NAME = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));

/**
 * A country picked by name and kept as its two letters. A saved value that is a country's name shows as that country;
 * one the list doesn't know stays as its own choice, so nothing is lost by opening the window.
 */
export function CountrySelect({ label, value, onChange, empty, hint, error }: {
  label: string;
  value: string;
  onChange: (code: string) => void;
  /** The words for "nothing picked", when leaving it blank means something. */
  empty?: string;
  hint?: string;
  error?: string;
}) {
  const known = findCountry(value)?.code;
  return (
    <SelectField label={label} hint={hint} error={error} value={known || value} onChange={(e) => onChange(e.target.value)}>
      {(empty !== undefined || !value) && <option value="">{empty ?? "Pick a country"}</option>}
      {value && !known && <option value={value}>{value}</option>}
      {BY_NAME.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
    </SelectField>
  );
}
