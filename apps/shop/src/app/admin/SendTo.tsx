// Where an old address should lead: a page of the shop from one list, or an address of the owner's own.
import type { PlaceGroup } from "./searchFinding";
import { SelectField, TextField } from "./riso/components";

export const OTHER_PLACE = "other";
export type Sent = { /** "" until something is picked. */ pick: string; own: string };
export const sentTo = (s: Sent | undefined) => (!s ? "" : s.pick === OTHER_PLACE ? s.own.trim() : s.pick);

export function SendTo({ label, hideLabel, groups, value, onChange }: { label: string; hideLabel?: boolean; groups: PlaceGroup[]; value: Sent; onChange: (v: Sent) => void }) {
  return (
    <div className="sf-send">
      <SelectField label={label} hideLabel={hideLabel} value={value.pick} onChange={(e) => onChange({ ...value, pick: e.target.value })}>
        <option value="">Pick a page</option>
        {groups.map((g) => <optgroup key={g.label} label={g.label}>{g.places.map((p) => <option key={p.to} value={p.to}>{p.name}</option>)}</optgroup>)}
        <option value={OTHER_PLACE}>Other: an address you type</option>
      </SelectField>
      {value.pick === OTHER_PLACE && <TextField label={`${label}: the address`} hideLabel value={value.own} maxLength={300} placeholder="/page/about or https://…" onChange={(e) => onChange({ ...value, own: e.target.value })} />}
    </div>
  );
}
