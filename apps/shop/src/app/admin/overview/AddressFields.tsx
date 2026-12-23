import { COUNTRIES } from "../../features/site/shippingZones";
import { POSTAL_LABEL, US_SHOP } from "../moneySign";
import type { PressDetails, PressDetailsField } from "../pressDetails";
import { SelectField, TextField } from "../riso/components";

/** The shop's address, asked where it is first needed: on the delivery page, or when the shop opens. */
export function AddressFields({ value, errors, disabled, askCountry, onChange }: {
  value: PressDetails;
  errors: Partial<Record<PressDetailsField, string>>;
  disabled?: boolean;
  /** Sign-up asks the country, so this is only for a shop that has none. */
  askCountry?: boolean;
  onChange: (field: PressDetailsField, words: string) => void;
}) {
  return (
    <>
      <TextField label="Street address" value={value.street} error={errors.street} disabled={disabled} autoComplete="address-line1" placeholder="12 Queen Street" onChange={(e) => onChange("street", e.target.value)} />
      <div className="rp-stage-cols" data-three="">
        <div data-wide=""><TextField label="City" value={value.city} error={errors.city} disabled={disabled} autoComplete="address-level2" onChange={(e) => onChange("city", e.target.value)} /></div>
        <TextField label={US_SHOP ? "State" : "Province"} value={value.state} disabled={disabled} autoComplete="address-level1" onChange={(e) => onChange("state", e.target.value)} />
        <TextField label={POSTAL_LABEL} value={value.zip} error={errors.zip} disabled={disabled} autoComplete="postal-code" onChange={(e) => onChange("zip", e.target.value)} />
      </div>
      {askCountry && (
        <SelectField label="Country" value={value.country} error={errors.country} disabled={disabled} onChange={(e) => onChange("country", e.target.value)}>
          {COUNTRIES.map((c) => <option key={c.code} value={c.name}>{c.name}</option>)}
        </SelectField>
      )}
    </>
  );
}
