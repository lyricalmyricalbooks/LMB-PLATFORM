// The boxes of one pickup spot and one delivery area, and the words for the shop's country. Used by the page that shows
// them all (LocalFulfillmentSettings.tsx) and the window that shows one (shipping/LocalWindow.tsx).
import { useState } from 'react';
import { normalizePostalCode, type DeliveryZone, type PickupLocation } from '../../shared/localFulfillment';
import { codeList, nearArea, PICKUP_WORDS, type ShopHome } from './pickupHome';
import { TextField, TextArea, Toggle, SelectField } from './riso/components';
import { FoldSection } from './riso/FormKit';
import { boxId, type LocalField } from './localProblems';
import { useShopWords } from './shopWords';
import { MONEY_SIGN } from './moneySign';

export const GRID = { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', alignItems: 'start' } as const;

// The page's words for the shop's country. The examples come from the shop's own postal or ZIP code when it has one.
export const WORDS = {
  US: {
    areaHint: 'Checked against the ZIP code the shopper enters at checkout.',
    near: (area: string) => `Near you (${area} ZIP codes)`,
    custom: 'Only the ZIP areas you list', areas: 'Pickup ZIP areas',
    areasHint: (near: string, one: string) => `The start of each ZIP code, with commas between. ${near} = every ZIP code starting with ${near}. ${one} = one ZIP code.`,
    state: 'State', zip: 'ZIP code (optional)', region: 'state',
    deliveryDesc: 'Hand-delivered to nearby ZIP codes.', zones: 'the ZIP areas',
    prefixes: 'ZIP areas', prefixesHint: 'The first three or four digits each, separated by commas or new lines.', codes: 'Exact ZIP codes (optional)',
    tryTitle: 'Try a ZIP code', tryLabel: 'ZIP code', sample: '97205', none: 'No pickup or delivery for this ZIP code and order total.', ask: 'Type a ZIP code to see what a shopper there can choose.', code: 'ZIP code',
  },
  CA: {
    areaHint: 'Checked against the postal code the shopper enters at checkout.',
    near: (area: string) => `Near you (${area} postal codes)`,
    custom: 'Only the postal areas you list', areas: 'Pickup postal areas',
    areasHint: (near: string, one: string) => `The start of each postal code, with commas between. ${near} = every postal code starting with ${near}. ${one} = one area.`,
    state: 'Province', zip: 'Postal code (optional)', region: 'province',
    deliveryDesc: 'Hand-delivered to nearby postal areas.', zones: 'the postal areas',
    prefixes: 'Postal areas', prefixesHint: 'Three characters each, separated by commas or new lines.', codes: 'Exact postal codes (optional)',
    tryTitle: 'Try a postal code', tryLabel: 'Canadian postal code', sample: 'V6B 1A1', none: 'No pickup or delivery for this postal code and order total.', ask: 'Type a postal code to see what a shopper there can choose.', code: 'postal code',
  },
};

/** One small area as an example: a whole ZIP code, or the first half of a postal code. */
const exampleArea = (code: string, sample: string) => {
  const clean = normalizePostalCode(code) || normalizePostalCode(sample);
  return /^\d/.test(clean) ? clean : clean.slice(0, 3);
};

export type AreaMode = 'near' | 'custom' | 'everyone';

/** What a box says is wrong with it, if anything should be marked yet. */
type Says = (field: LocalField) => string | undefined;
const amount = (text: string) => text === '' ? NaN : Number(text);
const shown = (n: number) => Number.isFinite(n) ? n : '';

/** A box for a list of areas or codes. It keeps what was typed, so a comma or a new line stays where the owner put it. */
function CodesField({ value, onCodes, ...rest }: { id?: string; label: string; hint?: string; rows?: number; error?: string; value: string[]; onCodes: (codes: string[]) => void }) {
  const [text, setText] = useState(value.join(', '));
  const kept = JSON.stringify(codeList(text)) === JSON.stringify(value) ? text : value.join(', ');
  return <TextArea {...rest} value={kept} onChange={e => { setText(e.target.value); onCodes(codeList(e.target.value)); }} />;
}

/** One pickup spot. `mode` is the chosen "Who can choose pickup": a list that happens to match "Near you" would otherwise close its box. */
export function PickupFields({ record, home, says, mode, onMode, onChange }: { record: PickupLocation; home: ShopHome; says: Says; mode?: AreaMode; onMode: (mode: AreaMode) => void; onChange: (change: Partial<PickupLocation>) => void }) {
  const L = WORDS[home.country], homeArea = nearArea(home.zip, home.country);
  const at = (field: LocalField) => ({ id: boxId(record.id, field), error: says(field) });
  const areas = record.postalPrefixes ?? [];
  const near = nearArea(record.address.zip, home.country) || homeArea;
  const isNear = !!near && areas.length === 1 && normalizePostalCode(areas[0]) === near;
  const area: AreaMode = mode && (mode !== 'near' || isNear) ? mode : !areas.length ? 'everyone' : isNear ? 'near' : 'custom';
  const choose = (mode: AreaMode) => {
    onMode(mode);
    onChange({ postalPrefixes: mode === 'near' ? [near] : mode === 'everyone' ? [] : areas.length ? areas : near ? [near] : [] });
  };
  // "Near you" follows the pickup spot's own postal code as it is typed.
  const editAddress = (field: string, value: string) => {
    const moved = field === 'zip' && area === 'near' ? nearArea(value, home.country) || homeArea : '';
    onChange({ address: { ...record.address, [field]: value }, ...(moved ? { postalPrefixes: [moved] } : {}) });
  };
  // An empty list means everyone at checkout, so a chosen but empty list is never saved as one.
  const empty = mode === 'custom' && !areas.length;
  return <>
      <Toggle label="Show this pickup at checkout" checked={record.enabled} onChange={enabled => onChange({ enabled })} />
      <TextField {...at('name')} label="Name shoppers see" value={record.name} onChange={e => onChange({ name: e.target.value })} />
      <TextField {...at('price')} label={`Pickup fee (${MONEY_SIGN})`} hint="Use 0 for free pickup." type="number" min={0} step="0.01" value={shown(record.price)} onChange={e => onChange({ price: amount(e.target.value) })} />
      <div className="rp-sect" style={{ margin: '8px 0 0' }}>Where shoppers collect it</div>
      <div style={{ ...GRID, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))' }}>{(['street', 'city', 'state', 'zip', 'country'] as const).map(field => <TextField key={field} label={{ street: 'Street address (optional)', city: 'City', state: L.state, zip: L.zip, country: 'Country' }[field]} {...(field === 'state' || field === 'zip' ? at(field) : {})} value={record.address[field]} onChange={e => editAddress(field, e.target.value)} />)}</div>
      <FoldSection title="Hours, instructions and who can use it" needs={!!says('areas')} defaultOpen={!!(record.hours || (record.instructions && record.instructions !== PICKUP_WORDS) || record.estimate || areas.length)}
        summary={empty ? 'List at least one area, or choose Everyone.' : area === 'everyone' ? 'Optional. Open to everyone unless you change it.' : 'Only for some areas.'}>
        <div className="rp-stack">
          <TextArea label="Opening hours" rows={2} value={record.hours ?? ''} onChange={e => onChange({ hours: e.target.value })} />
          <TextArea label="Pickup instructions" rows={2} hint="E.g. ring the bell, bring your order number." value={record.instructions ?? ''} onChange={e => onChange({ instructions: e.target.value })} />
          <TextField label="When it's ready" hint="E.g. Ready in 1–2 business days." value={record.estimate ?? ''} onChange={e => onChange({ estimate: e.target.value })} />
          <SelectField label="Who can choose pickup" hint={L.areaHint} value={area} onChange={e => choose(e.target.value as AreaMode)}>
            <option value="everyone">Everyone, anywhere</option>
            {near && <option value="near">{L.near(near)}</option>}
            <option value="custom">{L.custom}</option>
          </SelectField>
          {area === 'custom' && <CodesField id={boxId(record.id, 'areas')} label={L.areas} rows={2} hint={L.areasHint(near || nearArea(L.sample, home.country), exampleArea(record.address.zip || home.zip, L.sample))} error={empty ? 'List at least one area, or choose Everyone.' : says('areas')} value={areas} onCodes={codes => { onMode('custom'); onChange({ postalPrefixes: codes }); }} />}
        </div>
      </FoldSection>
  </>;
}

/** One area the shop delivers to by hand. */
export function ZoneFields({ record, home, says, onChange }: { record: DeliveryZone; home: ShopHome; says: Says; onChange: (change: Partial<DeliveryZone>) => void }) {
  const w = useShopWords(), L = WORDS[home.country];
  const at = (field: LocalField) => ({ id: boxId(record.id, field), error: says(field) });
  return <>
        <Toggle label="Offer this delivery zone at checkout" checked={record.enabled} onChange={enabled => onChange({ enabled })} />
        <TextField {...at('name')} label="Name shoppers see" value={record.name} onChange={e => onChange({ name: e.target.value })} />
        <div style={GRID}><TextField {...at('price')} label={`Delivery fee (${MONEY_SIGN})`} hint="Use 0 for free delivery." type="number" min={0} step="0.01" value={shown(record.price)} onChange={e => onChange({ price: amount(e.target.value) })} />
        <TextField {...at('minimum')} label={`Smallest order (${MONEY_SIGN})`} hint={w("Printed books, after discounts. 0 = none.")} type="number" min={0} step="0.01" value={shown(record.minimumSubtotal)} onChange={e => onChange({ minimumSubtotal: amount(e.target.value) })} /></div>
        <CodesField {...at('areas')} label={L.prefixes} rows={2} hint={L.prefixesHint} value={record.postalPrefixes} onCodes={postalPrefixes => onChange({ postalPrefixes })} />
        <CodesField {...at('codes')} label={L.codes} rows={2} hint="Comma or line separated." value={record.postalCodes} onCodes={postalCodes => onChange({ postalCodes })} />
        <TextArea label="Delivery instructions shoppers see" value={record.instructions ?? ''} onChange={e => onChange({ instructions: e.target.value })} />
        <TextField label="When it arrives" hint="Shown to shoppers, e.g. Delivered within 2 business days." value={record.estimate ?? ''} onChange={e => onChange({ estimate: e.target.value })} />
  </>;
}
