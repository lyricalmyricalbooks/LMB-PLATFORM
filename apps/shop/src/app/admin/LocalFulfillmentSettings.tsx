import { useEffect, useState } from 'react';
import { adminApi } from './api';
import type { LocalFulfillmentConfig } from '../features/site/types';
import { normalizePostalCode, quoteLocalFulfillment, validateLocalFulfillment } from '../features/site/localFulfillment';
import { readLocalFulfillment } from './localFulfillmentDraft';
import { codeList, nearArea, newPickup, PICKUP_WORDS, shopHome, type ShopHome } from './pickupHome';
import { SecondaryButton, DestructiveButton, SectionCard, TextField, TextArea, Toggle, SelectField, SaveBar, useConfirm } from './riso/components';
import { FoldSection } from './riso/FormKit';
import { boxId, localProblems, type LocalField } from './localProblems';
import { LocalBoard } from './shippingBoards';
import { useSettingsDirty } from './settingsDirty';
import { friendlyError } from './settingsLayout';
import { useShopWords } from "./shopWords";
import { MONEY_SIGN } from "./moneySign";

const ROW = { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--rp-border)' } as const;
const GRID = { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', alignItems: 'start' } as const;

// The page's words for the shop's country. The examples come from the shop's own postal or ZIP code when it has one.
const WORDS = {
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

/** Checkout offers nothing from this page while any part of what is saved can't be read. */
const REPAIR = 'Pickup and delivery are hidden at checkout until you fix these and save.';

type AreaMode = 'near' | 'custom' | 'everyone';

/** A box for a list of areas or codes. It keeps what was typed, so a comma or a new line stays where the owner put it. */
function CodesField({ value, onCodes, ...rest }: { id?: string; label: string; hint?: string; rows?: number; error?: string; value: string[]; onCodes: (codes: string[]) => void }) {
  const [text, setText] = useState(value.join(', '));
  const shown = JSON.stringify(codeList(text)) === JSON.stringify(value) ? text : value.join(', ');
  return <TextArea {...rest} value={shown} onChange={e => { setText(e.target.value); onCodes(codeList(e.target.value)); }} />;
}

export function useLocalFulfillmentDraft(load = true) {
  const [config, setConfig] = useState<LocalFulfillmentConfig>({ enabled: false, pickupLocations: [], deliveryZones: [] });
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // What is saved in Firestore, so the quick pickup switch can save only its own change.
  const [saved, setSaved] = useState<LocalFulfillmentConfig | null>(null);
  // The shop's own address (Settings › General), where its first pickup starts.
  const [home, setHome] = useState<ShopHome>(() => shopHome(undefined));
  useEffect(() => {
    if (!load) return;
    let active = true;
    adminApi.getSettings().then(settings => {
      if (!active) return;
      const raw = settings.localFulfillment ?? { enabled: false, pickupLocations: [], deliveryZones: [] };
      const next = readLocalFulfillment(raw);
      setConfig(next);
      setSaved(next);
      setHome(shopHome(settings.location));
      if (validateLocalFulfillment(raw).length) setNotice(REPAIR);
      setLoaded(true);
    }).catch(() => { if (active) setNotice('Could not load pickup and delivery. Reload the page before saving.'); });
    return () => { active = false; };
  }, [load]);
  return { config, setConfig, notice, setNotice, busy, setBusy, loaded, saved, setSaved, home };
}

export function LocalFulfillmentSettings({ draft }: { draft?: ReturnType<typeof useLocalFulfillmentDraft> } = {}) {
  const w = useShopWords();
  const localDraft = useLocalFulfillmentDraft(!draft);
  const { config, setConfig, notice, setNotice, busy, setBusy, loaded, saved, setSaved, home } = draft ?? localDraft;
  const L = WORDS[home.country];
  const homeArea = nearArea(home.zip, home.country);
  const dirty = loaded && !!saved && JSON.stringify(saved) !== JSON.stringify(config);
  useSettingsDirty('local-fulfillment', dirty);
  const [postal, setPostal] = useState('');
  const [askConfirm, confirmNode] = useConfirm();
  // The chosen "Who can choose pickup" per location: a list that happens to match "Near you" would otherwise close its box.
  const [areaModes, setAreaModes] = useState<Record<string, AreaMode>>({});
  async function remove(kind: 'pickupLocations' | 'deliveryZones', id: string, name: string) {
    const what = kind === 'pickupLocations' ? 'pickup location' : 'delivery zone';
    if (!(await askConfirm({ title: `Remove this ${what}?`, message: `${name ? `“${name}”` : `This ${what}`} will be removed when you save. Discard instead of saving to keep it.`, confirmLabel: `Remove ${what}` }))) return;
    setConfig(current => ({ ...current, [kind]: current[kind].filter((item: any) => item.id !== id) }));
  }
  const [subtotal, setSubtotal] = useState('0');
  // An empty list means everyone at checkout, so a chosen but empty list is never saved as one.
  const emptyList = (id: string, areas: string[] = []) => areaModes[id] === 'custom' && !areas.length;
  const problems = localProblems(config, { region: L.region, code: L.code }, id => emptyList(id, config.pickupLocations.find(l => l.id === id)?.postalPrefixes));
  // Boxes are marked once the owner tries to save, or when what is saved is already broken; never while they first fill one in.
  const [tried, setTried] = useState(false);
  const marked = tried || notice === REPAIR;
  const at = (id: string, field: LocalField) => ({ id: boxId(id, field), error: marked ? problems.find(p => p.id === id && p.field === field)?.text : undefined });
  const goTo = (problem?: { id: string; field: LocalField }) => { if (problem) requestAnimationFrame(() => { const el = document.getElementById(boxId(problem.id, problem.field)); el?.focus({ preventScroll: true }); el?.scrollIntoView?.({ block: 'center' }); }); };
  function patch(kind: 'pickupLocations' | 'deliveryZones', id: string, change: any) {
    setConfig(current => ({ ...current, [kind]: current[kind].map(record => record.id === id ? { ...record, ...change } : record) }));
  }
  function move(kind: 'pickupLocations' | 'deliveryZones', index: number, offset: number) {
    setConfig(current => { const records = [...current[kind]]; const target = index + offset; if (target < 0 || target >= records.length) return current; [records[index], records[target]] = [records[target], records[index]]; return { ...current, [kind]: records }; });
  }
  const pickupOn = config.enabled && config.pickupLocations.some(location => location.enabled);
  async function save(next: LocalFulfillmentConfig) {
    if (validateLocalFulfillment(next).length) { setTried(true); if (!problems.length) setNotice('Save your other changes first, then try this switch again.'); return false; }
    setBusy(true);
    try { await adminApi.updateLocalFulfillment(next); setSaved(next); setTried(false); setNotice('Pickup and delivery saved.'); return true; }
    catch (error) { setNotice(friendlyError(error, 'save pickup & local delivery') + ' Your changes are still here.'); return false; }
    finally { setBusy(false); }
  }
  // One click: turn on (creating a pickup in the shop's own city if there isn't one) or off, and save straight away.
  // Applied to the saved settings only, so other unsaved edits on this page are never saved with it.
  const withQuickPickup = (base: LocalFulfillmentConfig, on: boolean): LocalFulfillmentConfig => {
    const locations = base.pickupLocations.length ? base.pickupLocations : [newPickup(home)];
    return on
      ? { ...base, enabled: true, pickupLocations: locations.map((location, index) => index === 0 ? { ...location, enabled: true, address: { ...location.address, state: location.address.state || home.state, country: location.address.country || (home.country === 'US' ? 'United States' : 'Canada') } } : location) }
      : { ...base, pickupLocations: base.pickupLocations.map(location => ({ ...location, enabled: false })) };
  };
  async function setQuickPickup(on: boolean) {
    const base = saved ?? config;
    const nextSaved = withQuickPickup(base, on);
    // The province or state sets the tax on a pickup order. A shop that hasn't said where it is fills it in first.
    if (on && !nextSaved.pickupLocations[0].address.state.trim()) {
      setConfig(current => withQuickPickup(current, on));
      setNotice('');
      setTried(true);
      goTo({ id: nextSaved.pickupLocations[0].id, field: 'state' });
      return;
    }
    if (!(await save(nextSaved))) return;
    // Keep the owner's other unsaved edits on screen, with the pickup switch applied.
    setConfig(current => (current === base || JSON.stringify(current) === JSON.stringify(base)) ? nextSaved : withQuickPickup(current, on));
  }
  const pickupLive = !!saved?.enabled && saved.pickupLocations.some(location => location.enabled) && !validateLocalFulfillment(saved).length;
  const pickupHint = pickupOn && !pickupLive ? config.pickupLocations.some(l => l.enabled && !l.address.state.trim()) ? `Add the city and ${L.region} of your pickup spot below, then save.` : 'Not at checkout yet. Save to switch it on.'
    : pickupOn ? 'Shoppers can choose it at checkout. This switch saves by itself; changes below need Save.'
    : home.city ? `Offer free pickup in ${home.city}. Address, hours and instructions can come later.` : 'Offer free pickup at your shop. You choose the place and who can use it.';
  const said = notice === REPAIR ? '' : notice; // that one is in the list of what to fix
  const noticeOk = notice === 'Pickup and delivery saved.';
  const quotes = quoteLocalFulfillment(config, { country: home.country, zip: postal }, subtotal === '' ? NaN : Number(subtotal), [{ quantity: 1 }]);
  return <div className="rp-stack">
    <fieldset disabled={!loaded || busy} style={{ border: 0, padding: 0, margin: 0 }} className="rp-stack">
    <LocalBoard config={config} pickupLabel="Free local pickup" pickupHint={pickupHint} waiting={!pickupLive} onPickup={on => void setQuickPickup(on)} onOffer={enabled => setConfig({ ...config, enabled })} />

    {marked && !!problems.length && <SectionCard title="Fix before saving" collapsible={false}>{notice === REPAIR && <p className="rp-hint" style={{ margin: '0 0 8px' }}>{REPAIR}</p>}<ul className="lf-fix" role="alert">{problems.map(p => <li key={p.line}>{p.field === 'page' ? p.line : <button type="button" onClick={() => goTo(p)}>{p.line}</button>}</li>)}</ul></SectionCard>}

    <SectionCard title="Pickup spots" description="Collect in person." actions={<SecondaryButton onClick={() => setConfig({ ...config, pickupLocations: [...config.pickupLocations, newPickup(home, true)] })}>Add pickup location</SecondaryButton>}>
      {!config.pickupLocations.length && <p className="rp-hint">No pickup spot yet. Add one, fill in the address, switch it on.</p>}
    </SectionCard>
    {config.pickupLocations.map((record, index) => {
      const areas = record.postalPrefixes ?? [];
      const near = nearArea(record.address.zip, home.country) || homeArea;
      const isNear = !!near && areas.length === 1 && normalizePostalCode(areas[0]) === near;
      const chosen = areaModes[record.id];
      const area: AreaMode = chosen && (chosen !== 'near' || isNear) ? chosen : !areas.length ? 'everyone' : isNear ? 'near' : 'custom';
      const choose = (mode: AreaMode) => {
        setAreaModes(current => ({ ...current, [record.id]: mode }));
        patch('pickupLocations', record.id, { postalPrefixes: mode === 'near' ? [near] : mode === 'everyone' ? [] : areas.length ? areas : near ? [near] : [] });
      };
      // "Near you" follows the pickup spot's own postal code as it is typed.
      const editAddress = (field: string, value: string) => {
        const moved = field === 'zip' && area === 'near' ? nearArea(value, home.country) || homeArea : '';
        patch('pickupLocations', record.id, { address: { ...record.address, [field]: value }, ...(moved ? { postalPrefixes: [moved] } : {}) });
      };
      const has = marked && problems.some(p => p.id === record.id);
      return <SectionCard key={record.id} title={record.name || 'New pickup location'} collapsible={!has}>
        <div className="rp-stack">
          <Toggle label="Show this pickup at checkout" checked={record.enabled} onChange={enabled => patch('pickupLocations', record.id, { enabled })} />
          <TextField {...at(record.id, 'name')} label="Name shoppers see" value={record.name} onChange={e => patch('pickupLocations', record.id, { name: e.target.value })} />
          <TextField {...at(record.id, 'price')} label={`Pickup fee (${MONEY_SIGN})`} hint="Use 0 for free pickup." type="number" min={0} step="0.01" value={Number.isFinite(record.price) ? record.price : ''} onChange={e => patch('pickupLocations', record.id, { price: e.target.value === '' ? NaN : Number(e.target.value) })} />
          <div className="rp-sect" style={{ margin: '8px 0 0' }}>Where shoppers collect it</div>
          <div style={{ ...GRID, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))' }}>{(['street', 'city', 'state', 'zip', 'country'] as const).map(field => <TextField key={field} label={{ street: 'Street address (optional)', city: 'City', state: L.state, zip: L.zip, country: 'Country' }[field]} {...(field === 'state' || field === 'zip' ? at(record.id, field) : {})} value={record.address[field]} onChange={e => editAddress(field, e.target.value)} />)}</div>
          <FoldSection title="Hours, instructions and who can use it" needs={marked && problems.some(p => p.id === record.id && p.field === 'areas')} defaultOpen={!!(record.hours || (record.instructions && record.instructions !== PICKUP_WORDS) || record.estimate || areas.length)}
            summary={emptyList(record.id, areas) ? 'List at least one area, or choose Everyone.' : area === 'everyone' ? 'Optional. Open to everyone unless you change it.' : 'Only for some areas.'}>
            <div className="rp-stack">
              <TextArea label="Opening hours" rows={2} value={record.hours ?? ''} onChange={e => patch('pickupLocations', record.id, { hours: e.target.value })} />
              <TextArea label="Pickup instructions" rows={2} hint="E.g. ring the bell, bring your order number." value={record.instructions ?? ''} onChange={e => patch('pickupLocations', record.id, { instructions: e.target.value })} />
              <TextField label="When it's ready" hint="E.g. Ready in 1–2 business days." value={record.estimate ?? ''} onChange={e => patch('pickupLocations', record.id, { estimate: e.target.value })} />
              <SelectField label="Who can choose pickup" hint={L.areaHint} value={area} onChange={e => choose(e.target.value as AreaMode)}>
                <option value="everyone">Everyone, anywhere</option>
                {near && <option value="near">{L.near(near)}</option>}
                <option value="custom">{L.custom}</option>
              </SelectField>
              {area === 'custom' && <CodesField id={boxId(record.id, 'areas')} label={L.areas} rows={2} hint={L.areasHint(near || nearArea(L.sample, home.country), exampleArea(record.address.zip || home.zip, L.sample))} error={emptyList(record.id, areas) ? 'List at least one area, or choose Everyone.' : at(record.id, 'areas').error} value={areas} onCodes={codes => { setAreaModes(current => ({ ...current, [record.id]: 'custom' })); patch('pickupLocations', record.id, { postalPrefixes: codes }); }} />}
            </div>
          </FoldSection>
          <div style={ROW}>{config.pickupLocations.length > 1 && <><SecondaryButton size="sm" disabled={index === 0} onClick={() => move('pickupLocations', index, -1)}>Move up</SecondaryButton><SecondaryButton size="sm" disabled={index === config.pickupLocations.length - 1} onClick={() => move('pickupLocations', index, 1)}>Move down</SecondaryButton></>}<span style={{ flex: 1 }} /><DestructiveButton size="sm" onClick={() => void remove('pickupLocations', record.id, record.name)}>Remove</DestructiveButton></div>
        </div>
      </SectionCard>;
    })}

    <SectionCard title="Local delivery" description={L.deliveryDesc} actions={<SecondaryButton onClick={() => setConfig({ ...config, deliveryZones: [...config.deliveryZones, { id: crypto.randomUUID(), enabled: false, name: '', price: 0, minimumSubtotal: 0, postalPrefixes: [], postalCodes: [], instructions: '', estimate: '' }] })}>Add delivery zone</SecondaryButton>}>
      {!config.deliveryZones.length && <p className="rp-hint">No delivery zones yet. Choose <strong>Add delivery zone</strong>, list {L.zones} you deliver to, set a fee, then switch it on.</p>}
    </SectionCard>
    {config.deliveryZones.map((record, index) => <SectionCard key={record.id} title={record.name || 'New delivery zone'} collapsible={!(marked && problems.some(p => p.id === record.id))}>
      <div className="rp-stack">
        <Toggle label="Offer this delivery zone at checkout" checked={record.enabled} onChange={enabled => patch('deliveryZones', record.id, { enabled })} />
        <TextField {...at(record.id, 'name')} label="Name shoppers see" value={record.name} onChange={e => patch('deliveryZones', record.id, { name: e.target.value })} />
        <div style={GRID}><TextField {...at(record.id, 'price')} label={`Delivery fee (${MONEY_SIGN})`} hint="Use 0 for free delivery." type="number" min={0} step="0.01" value={Number.isFinite(record.price) ? record.price : ''} onChange={e => patch('deliveryZones', record.id, { price: e.target.value === '' ? NaN : Number(e.target.value) })} />
        <TextField {...at(record.id, 'minimum')} label={`Smallest order (${MONEY_SIGN})`} hint={w("Printed books, after discounts. 0 = none.")} type="number" min={0} step="0.01" value={Number.isFinite(record.minimumSubtotal) ? record.minimumSubtotal : ''} onChange={e => patch('deliveryZones', record.id, { minimumSubtotal: e.target.value === '' ? NaN : Number(e.target.value) })} /></div>
        <CodesField {...at(record.id, 'areas')} label={L.prefixes} rows={2} hint={L.prefixesHint} value={record.postalPrefixes} onCodes={postalPrefixes => patch('deliveryZones', record.id, { postalPrefixes })} />
        <CodesField {...at(record.id, 'codes')} label={L.codes} rows={2} hint="Comma or line separated." value={record.postalCodes} onCodes={postalCodes => patch('deliveryZones', record.id, { postalCodes })} />
        <TextArea label="Delivery instructions shoppers see" value={record.instructions ?? ''} onChange={e => patch('deliveryZones', record.id, { instructions: e.target.value })} />
        <TextField label="When it arrives" hint="Shown to shoppers, e.g. Delivered within 2 business days." value={record.estimate ?? ''} onChange={e => patch('deliveryZones', record.id, { estimate: e.target.value })} />
        <div style={ROW}>{config.deliveryZones.length > 1 && <><SecondaryButton size="sm" disabled={index === 0} onClick={() => move('deliveryZones', index, -1)}>Move up</SecondaryButton><SecondaryButton size="sm" disabled={index === config.deliveryZones.length - 1} onClick={() => move('deliveryZones', index, 1)}>Move down</SecondaryButton></>}<span style={{ flex: 1 }} /><DestructiveButton size="sm" onClick={() => void remove('deliveryZones', record.id, record.name)}>Remove</DestructiveButton></div>
      </div>
    </SectionCard>)}
    <SectionCard title={L.tryTitle} description="What a shopper there would see.">
      <div style={GRID}>
        <TextField label={L.tryLabel} placeholder={home.zip || L.sample} value={postal} onChange={e => setPostal(e.target.value)} />
        <TextField label={`Order total after discounts (${MONEY_SIGN})`} type="number" min={0} step="0.01" value={subtotal} onChange={e => setSubtotal(e.target.value)} />
      </div>
      <p role="status" className="rp-hint" style={{ margin: '12px 0 0', padding: 12, borderRadius: 12, background: 'var(--rp-surface-sunken)' }}>{quotes.length ? <><strong>Offered:</strong> {quotes.map(q => `${q.name}: ${MONEY_SIGN}${q.price.toFixed(2)}`).join(' · ')}</> : postal.trim() ? L.none : L.ask}</p>
    </SectionCard>
    <p role="status" className="rp-hint" style={said ? { margin: 0, padding: 12, border: `1px solid var(${noticeOk ? '--rp-success' : '--rp-danger'})`, background: `var(${noticeOk ? '--rp-success-tint' : '--rp-danger-tint'})`, color: 'var(--rp-text)' } : { margin: 0 }}>{said ? `${noticeOk ? '✓' : '✕'} ${said}` : ''}</p>
    </fieldset>
    <SaveBar dirty={dirty} saving={busy} message={problems.length === 1 ? problems[0].line : problems.length ? `${problems.length} things to finish before saving.` : 'You have unsaved pickup & delivery changes.'}
      onSave={() => { if (!problems.length) void save(config); else { setTried(true); goTo(problems[0]); } }} onDiscard={() => { if (saved) setConfig(saved); setAreaModes({}); setTried(false); setNotice(''); }} />
    {confirmNode}
  </div>;
}
