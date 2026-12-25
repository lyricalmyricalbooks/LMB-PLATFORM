// Settings › Shipping › Carrier & labels (Julian's shipping handoff, frame 1e): connect Shippo, then live carrier rates at
// checkout, the countries that use them and an extra amount on top. A Colophon shop connects its own Shippo account
// (ShippoConnectCard); a shop on its own account pastes a Shippo key. Moved out of ShopSettings.tsx on 5 December 2026.
import { MONEY_SIGN } from "../moneySign";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import { PrimaryButton, TextField, Toggle } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import { COUNTRIES, findCountry } from "../../features/site/shippingZones";
import { OwnAccountOnly } from "../OwnAccountOnly";
import { AddressFinderCard } from "../AddressFinderCard";
import { ShippoConnectCard } from "./ShippoConnectCard";
import { OwnKeyCard } from "./OwnKeyCard";
import "./carrierSettings.css";

/** Same cap as functions/liveRateExtra.js MAX_LIVE_RATE_EXTRA. */
const MAX_LIVE_RATE_EXTRA = 50;
/** Offered first as chips, after the ticked ones (the shop's neighbours and big book markets). */
const POPULAR = ["CA", "US", "GB", "DE", "AU", "FR"];

export function CarrierSettings({ config, setConfig, loading, reload, colophon, problems }: {
  config: any; setConfig: (fn: (prev: any) => any) => void; loading: boolean; reload: () => void; colophon: boolean; problems?: React.ReactNode;
}) {
  const connected = !!config?.configured;
  return (
    <>
      {problems}
      {colophon
        ? <ShippoConnectCard connected={connected} onChanged={reload}><LiveRates config={config} setConfig={setConfig} /></ShippoConnectCard>
        : <OwnKeyCard config={config} loading={loading} onSaved={(c) => setConfig(() => c)}><LiveRates config={config} setConfig={setConfig} /></OwnKeyCard>}
      <OwnAccountOnly><AddressFinderCard /></OwnAccountOnly>
    </>
  );
}

/** The live-rate switch, its countries as chips and the extra amount. */
function LiveRates({ config, setConfig }: { config: any; setConfig: (fn: (prev: any) => any) => void }) {
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  // Latest list, updated on each click; saves run one after another so the server ends on the latest list.
  const latest = useRef<string[] | null>(null);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const on = config?.dynamicRatesEnabled ?? false;
  const ticked: string[] = config?.dynamicRateCountries || [];

  const toggleCountry = async (code: string) => {
    const name = findCountry(code)?.name || code;
    const current = latest.current ?? ticked;
    const was = current.includes(code);
    const countries = was ? current.filter((c) => c !== code) : [...current, code];
    latest.current = countries;
    setConfig((prev) => ({ ...prev, dynamicRateCountries: countries }));
    try {
      const save = chain.current.catch(() => {}).then(() => adminApi.setShippoDynamicRates(true, countries));
      chain.current = save;
      await save;
      toast.success(`${name} ${was ? "removed from" : "added to"} live rates`);
    } catch (err: any) {
      latest.current = current;
      setConfig((prev) => ({ ...prev, dynamicRateCountries: current }));
      toast.error(friendlyError(err, `update live rates for ${name}`));
    }
  };
  const q = search.trim().toLowerCase();
  const chips = [...new Set([...ticked, ...POPULAR])];
  const hits = q ? COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) && !chips.includes(c.code)).slice(0, 12) : [];

  return (
    <div className="car-live">
      <Toggle label="Live carrier rates at checkout" checked={on}
        onChange={async (enabled) => {
          try {
            await adminApi.setShippoDynamicRates(enabled, ticked);
            setConfig((prev) => ({ ...prev, dynamicRatesEnabled: enabled }));
            toast.success(enabled ? "Live carrier rates are on" : "Live carrier rates are off");
          } catch (err: any) {
            toast.error(friendlyError(err, "change live carrier rates"));
          }
        }} />
      {on && (<>
        <div className="car-panel">
          <div>
            <b>Countries using live rates</b>
            <p>Ticked countries get live rates. The rest use your profiles.</p>
          </div>
          <div className="car-chips" role="group" aria-label="Countries using live rates">
            {chips.map((code) => {
              const sel = ticked.includes(code);
              return (
                <button key={code} type="button" className="car-chip" aria-pressed={sel} onClick={() => void toggleCountry(code)}>
                  {sel && <span aria-hidden>✓ </span>}{findCountry(code)?.name || code}
                </button>
              );
            })}
            {!searching
              ? <button type="button" className="car-chip dashed" onClick={() => setSearching(true)}>Search countries…</button>
              : <input className="car-search" autoFocus type="search" aria-label="Search countries" placeholder="Search countries…" value={search} onChange={(e) => setSearch(e.target.value)} />}
          </div>
          {searching && q && (hits.length
            ? <div className="car-chips" aria-label="Countries found">{hits.map((c) => (
                <button key={c.code} type="button" className="car-chip" aria-pressed={false} onClick={() => { void toggleCountry(c.code); setSearch(""); }}>+ {c.name}</button>
              ))}</div>
            : <p className="car-hint">No other country called “{search.trim()}”.</p>)}
          {ticked.length === 0 && <p role="status" className="car-hint">None ticked. Everyone gets your profile prices.</p>}
        </div>
        <LiveRateExtraField config={config}
          onSave={async (extra) => {
            const countries = latest.current ?? ticked;
            const result = await adminApi.setShippoDynamicRates(true, countries, extra);
            setConfig((prev) => ({ ...prev, liveRateExtra: result?.liveRateExtra || extra }));
          }} />
      </>)}
    </div>
  );
}

/** One amount added to every live carrier price the shopper sees and pays. */
function LiveRateExtraField({ config, onSave }: { config: any; onSave: (extra: { enabled: boolean; amount: number }) => Promise<void> }) {
  const saved = config?.liveRateExtra || { enabled: false, amount: 0 };
  const [enabled, setEnabled] = useState<boolean>(saved.enabled === true);
  const [amount, setAmount] = useState<string>(saved.amount ? Number(saved.amount).toFixed(2) : "1.00");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setEnabled(saved.enabled === true);
    setAmount(saved.amount ? Number(saved.amount).toFixed(2) : "1.00");
  }, [saved.enabled, saved.amount]);
  const value = Number(amount);
  const invalid = amount.trim() === "" || !Number.isFinite(value) || value < 0 || value > MAX_LIVE_RATE_EXTRA;
  const dirty = enabled !== (saved.enabled === true) || (!invalid && Math.round(value * 100) !== Math.round((Number(saved.amount) || 0) * 100));
  const save = async () => {
    if (invalid || saving) return;
    setSaving(true);
    try {
      await onSave({ enabled, amount: Math.round(value * 100) / 100 });
      toast.success(enabled ? `Live rates now include an extra ${MONEY_SIGN}${value.toFixed(2)}` : "Live rates now show the carrier's price");
    } catch (err: any) {
      toast.error(friendlyError(err, "save the extra amount on live rates"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="car-extra">
      <div className="car-extra-row">
        <div><b>Add an extra amount to every live rate</b><p>Shoppers pay it on top. Your labels don't.</p></div>
        <button type="button" role="switch" className="rp-toggle-track" aria-checked={enabled} aria-label="Add an extra amount to every live rate" onClick={() => setEnabled(!enabled)} />
      </div>
      {enabled && (
        <TextField label={`Extra per order (${MONEY_SIGN})`} type="number" min={0} max={MAX_LIVE_RATE_EXTRA} step="0.01" inputMode="decimal" value={amount}
          error={invalid ? `Enter an amount from 0 to ${MAX_LIVE_RATE_EXTRA}.` : undefined}
          onChange={(e) => setAmount(e.target.value)} style={{ maxWidth: 160 }} />
      )}
      {dirty && <div><PrimaryButton size="sm" onClick={save} busy={saving} disabled={invalid}>Save extra amount</PrimaryButton></div>}
    </div>
  );
}
