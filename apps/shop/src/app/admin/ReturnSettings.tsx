import { useEffect, useState } from 'react';
import { adminApi } from './api';
import { SectionCard, SelectField, TextField, SaveBar } from './riso/components';
import { ReturnsBoard } from './shippingBoards';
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
      <ReturnsBoard on={enabled} windowDays={problem ? 0 : Number(days)} disabled={!saved || busy} onToggle={setEnabled} />
      {enabled && (
        <SectionCard title="Your rules" collapsible={false}>
          <div className="st-pair">
            <TextField label="Days to ask, after delivery" type="number" inputMode="numeric" min={1} max={RETURN_WINDOW_MAX} value={days}
              disabled={!saved || busy} onChange={event => setDays(event.target.value)}
              hint="Counted from the day the order was delivered (or shipped, if there's no delivery date)."
              error={problem || undefined} />
            <SelectField label="Who pays to send it back" value={postage} disabled={!saved || busy}
              onChange={event => setPostage(event.target.value as ReturnPostage)}
              hint="Google shows your return days, and this, beside your products.">
              <option value="">It depends (Google isn't told)</option>
              <option value="shopper">The shopper pays</option>
              <option value="shop">You pay, returns are free</option>
            </SelectField>
          </div>
        </SectionCard>
      )}
      {notice && <p role="status" className="rp-hint">{notice}</p>}
      <SaveBar dirty={dirty} saving={busy} onSave={() => void save()} onDiscard={discard}
        message={problem ? `Fix before saving: ${problem}` : 'You have unsaved returns changes.'} />
    </div>
  );
}
