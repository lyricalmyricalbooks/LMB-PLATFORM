import { useEffect, useState } from 'react';
import { adminApi } from './api';
import './shipping/carrierSettings.css';
import { SectionCard, SelectField, TextField, Toggle, SaveBar } from './riso/components';
import { useSettingsDirty } from './settingsDirty';
import { friendlyError } from './settingsLayout';
import { RETURN_WINDOW_MAX, returnSettings, returnSettingsProblem, type ReturnPostage, type ReturnSettings as Saved } from '../../shared/returnRequests';

/**
 * Settings › Shipping › Returns: whether shoppers may ask for a return from their order page, and for how many days after
 * delivery. Off by default. A request never moves money or stock: it opens the returns desk on the order (Orders).
 */
export function ReturnSettings() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [days, setDays] = useState('30');
  const [postage, setPostage] = useState<ReturnPostage>('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    adminApi.getSettings().then(settings => {
      if (!active) return;
      const current = returnSettings(settings?.returns);
      setSaved(current);
      setEnabled(current.enabled);
      setDays(String(current.windowDays));
      setPostage(current.postage);
    }).catch(() => { if (active) setNotice('Could not load the returns setting. Reload before saving.'); });
    return () => { active = false; };
  }, []);
  const draft = { enabled, windowDays: Number(days), postage };
  const problem = returnSettingsProblem(draft);
  const dirty = !!saved && (saved.enabled !== draft.enabled || String(saved.windowDays) !== days || saved.postage !== postage);
  useSettingsDirty('returns', dirty);
  async function save() {
    if (problem) { setNotice(problem); return; }
    setBusy(true);
    try { await adminApi.updateReturnSettings(draft); setSaved(draft); setNotice('Returns saved.'); }
    catch (error) { setNotice(friendlyError(error, 'save returns') + ' Your changes are still here.'); }
    finally { setBusy(false); }
  }
  const discard = () => { if (!saved) return; setEnabled(saved.enabled); setDays(String(saved.windowDays)); setPostage(saved.postage); setNotice(''); };
  return (
    <div className="rp-stack">
      <SectionCard title="Returns" description="Let shoppers ask for a return from their order page. Off until you switch it on.">
        <div className="rp-stack" style={{ gap: 16 }}>
        <Toggle label="Take returns" checked={enabled} onChange={setEnabled} disabled={!saved || busy} />
        <TextField label="Days to ask, after delivery" type="number" inputMode="numeric" min={1} max={RETURN_WINDOW_MAX} value={days}
          disabled={!saved || busy || !enabled} onChange={event => setDays(event.target.value)}
          hint="Counted from the day the order was delivered (or shipped, if there's no delivery date)."
          error={enabled && problem ? problem : undefined} />
        <SelectField label="Who pays to send it back" value={postage} disabled={!saved || busy || !enabled}
          onChange={event => setPostage(event.target.value as ReturnPostage)}
          hint="Google shows your return days, and this, beside your products.">
          <option value="">It depends (Google isn't told)</option>
          <option value="shopper">The shopper pays</option>
          <option value="shop">You pay, returns are free</option>
        </SelectField>
        <p className="car-note info">{enabled
          ? 'Requests land in Orders under Needs me. You approve, check what came back, then refund or swap. Nothing is refunded until you do.'
          : 'Shoppers can only ask to cancel, before an order ships.'}</p>
        {notice && <p role="status" className="rp-hint">{notice}</p>}
        </div>
      </SectionCard>
      <SaveBar dirty={dirty} saving={busy} onSave={() => void save()} onDiscard={discard}
        message={problem ? `Fix before saving: ${problem}` : 'You have unsaved returns changes.'} />
    </div>
  );
}
