// The customer's name and phone, and the addresses they send to: the first is filled in at checkout, the rest are offered there.
import { type FormEvent, useState } from "react";
import { homeCountryName } from "../../../../lib/shopProfile";
import { cleanAddress, MAX_ADDRESSES, type SavedAddress } from "../../../../shared/customerLists";
import { postalRequired } from "../../../../shared/addressRules";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { saveAddresses } from "./accountHome";
import type { Copy } from "./accountRules";
import { SidePanel } from "./SidePanel";
import { ORDER_PANEL_CSS } from "./sidePanelStyle";

export type NameValue = { name: string; phone: string };

export function NameForm({ design, value, busy, onChange, onSave }: { design: any; value: NameValue; busy: boolean; onChange: (next: NameValue) => void; onSave: (e: FormEvent) => void }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  return (
    <form {...regionProps("accountNameForm")} onSubmit={onSave} className="fm-acct-form">
      <label className="fm-acct-half">{copy("accountFieldName")}
        <input className="fm-track-input" autoComplete="name" required maxLength={200} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </label>
      <label className="fm-acct-half">{copy("accountFieldPhone")}
        <input className="fm-track-input" type="tel" autoComplete="tel" maxLength={60} value={value.phone} placeholder={copy("accountPhonePlaceholder")} onChange={(e) => onChange({ ...value, phone: e.target.value })} />
      </label>
      <div className="fm-acct-acts"><button type="submit" className="fm-track-btn" disabled={busy} aria-busy={busy}>{copy("accountNameSave")}</button></div>
    </form>
  );
}

const FIELDS: { key: keyof SavedAddress; copy: string; fill: string; half?: boolean; optional?: boolean }[] = [
  { key: "name", copy: "accountFieldName", fill: "name" },
  { key: "street", copy: "accountFieldStreet", fill: "address-line1" },
  { key: "unit", copy: "accountFixUnit", fill: "address-line2", optional: true },
  { key: "city", copy: "accountFieldCity", fill: "address-level2", half: true },
  { key: "state", copy: "accountFieldState", fill: "address-level1", half: true, optional: true },
  { key: "zip", copy: "accountFieldZip", fill: "postal-code", half: true },
  { key: "country", copy: "accountFieldCountry", fill: "country-name", half: true },
  { key: "phone", copy: "accountFieldPhone", fill: "tel", optional: true },
];

export function AddressBook({ design, addresses, name, onSaved }: { design: any; addresses: SavedAddress[]; name: string; onSaved: (next: SavedAddress[]) => void }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  // Which address the panel holds: its place in the list, or one past the end for a new one.
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (next: SavedAddress[]) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const kept = await saveAddresses(next);
    setBusy(false);
    if (!kept) { setError(copy("accountAddressError")); return; }
    onSaved(kept);
    setOpen(null);
  };
  const show = (n: number | null) => { setError(""); setOpen(n); };
  return (
    <section className="fm-acct-sec fm-acct-part" aria-labelledby="fm-acct-address">
      <h2 {...regionProps("accountAddress")} id="fm-acct-address" className="fm-acct-h2">{copy("accountAddressTitle")}</h2>
      {addresses.length > 0 && <ul {...regionProps("accountAddressForm")} className="fm-acct-places" data-clarity-mask="true">
        {addresses.map((a, n) => (
          <li key={[a.name, a.street, a.unit, a.city].join("|")}>
            <p><strong>{a.name}</strong></p>
            <p>{[a.street, a.unit].filter(Boolean).join(", ")}<br />{[a.city, a.state, a.zip].filter(Boolean).join(" ")}<br />{a.country}</p>
            {n === 0 && addresses.length > 1 && <p className="fm-acct-soft">{copy("accountAddressFirst")}</p>}
            <div className="fm-acct-links">
              <button type="button" className="fm-acct-u" aria-label={`${copy("accountAddressEdit")}: ${a.name}, ${a.street}`} onClick={() => show(n)}>{copy("accountAddressEdit")}</button>
              {n > 0 && <button type="button" className="fm-acct-u" disabled={busy} aria-label={`${copy("accountAddressMakeFirst")}: ${a.name}, ${a.street}`} onClick={() => void save([a, ...addresses.filter((_, i) => i !== n)])}>{copy("accountAddressMakeFirst")}</button>}
            </div>
          </li>
        ))}
      </ul>}
      {error && open === null && <p role="alert">{error}</p>}
      {addresses.length < MAX_ADDRESSES && <div className="fm-acct-acts"><button type="button" className={addresses.length ? "fm-track-btn fm-track-btn-ghost" : "fm-track-btn"} onClick={() => show(addresses.length)}>{copy("accountAddressAdd")}</button></div>}
      {open !== null && <AddressPanel key={open} copy={copy} design={design} busy={busy} error={error} start={addresses[open]} name={name} onClose={() => show(null)}
        onSave={(value) => void save(addresses[open] ? addresses.map((a, i) => (i === open ? value : a)) : [...addresses, value])}
        onRemove={addresses[open] ? () => void save(addresses.filter((_, i) => i !== open)) : undefined} />}
    </section>
  );
}

function AddressPanel({ copy, design, busy, error, start, name, onClose, onSave, onRemove }: {
  copy: Copy; design: any; busy: boolean; error: string; start?: SavedAddress; name: string; onClose: () => void; onSave: (value: SavedAddress) => void; onRemove?: () => void;
}) {
  const [value, setValue] = useState<SavedAddress>(start || { name, phone: "", street: "", unit: "", city: "", state: "", zip: "", country: homeCountryName() });
  const [missing, setMissing] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = cleanAddress(value);
    setMissing(!clean);
    if (clean) onSave(clean);
  };
  return (
    <SidePanel design={design} titleId="fm-place-title" css={ORDER_PANEL_CSS} onClose={onClose} target="copy:Customer account|style:accounts" studioName="Address panel">
      <div className="fm-side-top">
        <h2 id="fm-place-title" tabIndex={-1} data-autofocus="">{start ? copy("accountAddressEditTitle") : copy("accountAddressAdd")}</h2>
        <button type="button" onClick={onClose} className="fm-acct-u">{copy("accountSignInClose")}</button>
      </div>
      <form className="fm-ask" data-clarity-mask="true" onSubmit={submit}>
        <div className="fm-acct-form">
          {FIELDS.map((f) => (
            <label key={f.key} className={f.half ? "fm-acct-half" : undefined}>
              {getCopy(design, f.copy)}
              <input className="fm-track-input" type={f.key === "phone" ? "tel" : "text"} autoComplete={f.fill} maxLength={200} disabled={busy}
                required={!f.optional && (f.key !== "zip" || postalRequired(value.country))} value={value[f.key]} onChange={(e) => setValue({ ...value, [f.key]: e.target.value })} />
            </label>
          ))}
        </div>
        <div className="fm-ask-send">
          {(error || missing) && <p role="alert" className="fm-ask-bad">{error || copy("accountAddressError")}</p>}
          <button type="submit" className="fm-track-btn" disabled={busy} aria-busy={busy}>{copy("accountSaveAddress")}</button>
          {onRemove && <button type="button" className="fm-track-btn fm-track-btn-ghost" disabled={busy} onClick={onRemove}>{copy("accountAddressRemove")}</button>}
        </div>
      </form>
    </SidePanel>
  );
}
