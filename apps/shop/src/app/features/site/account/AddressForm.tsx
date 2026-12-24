import type { FormEvent } from "react";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";

export type AddressValue = { name: string; phone: string; street: string; city: string; state: string; zip: string; country: string };

const FIELDS: { key: keyof AddressValue; copy: string; fill: string; half?: boolean; optional?: boolean; hint?: string }[] = [
  { key: "name", copy: "accountFieldName", fill: "name", half: true },
  { key: "phone", copy: "accountFieldPhone", fill: "tel", half: true, optional: true, hint: "accountPhonePlaceholder" },
  { key: "street", copy: "accountFieldStreet", fill: "street-address", hint: "accountStreetPlaceholder" },
  { key: "city", copy: "accountFieldCity", fill: "address-level2", half: true },
  { key: "state", copy: "accountFieldState", fill: "address-level1", half: true },
  { key: "zip", copy: "accountFieldZip", fill: "postal-code", half: true },
  { key: "country", copy: "accountFieldCountry", fill: "country-name", half: true },
];

/** Name, phone and shipping address. The page keeps what is typed and does the saving. */
export function AddressForm({ design, value, busy, onChange, onSave }: { design: any; value: AddressValue; busy: boolean; onChange: (next: AddressValue) => void; onSave: (e: FormEvent) => void }) {
  return (
    <form {...regionProps("accountAddressForm")} onSubmit={onSave} className="fm-acct-form">
      {FIELDS.map((f) => (
        <label key={f.key} className={f.half ? "fm-acct-half" : undefined}>
          {getCopy(design, f.copy)}
          <input className="fm-track-input" type={f.key === "phone" ? "tel" : "text"} autoComplete={f.fill} required={!f.optional} value={value[f.key]}
            placeholder={f.hint ? getCopy(design, f.hint) : undefined} onChange={(e) => onChange({ ...value, [f.key]: e.target.value })} />
        </label>
      ))}
      <div className="fm-acct-acts"><button type="submit" className="fm-track-btn" disabled={busy} aria-busy={busy}>{getCopy(design, "accountSaveAddress")}</button></div>
    </form>
  );
}
