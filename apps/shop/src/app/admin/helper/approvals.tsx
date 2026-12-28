import { useEffect, useState, type FormEvent } from "react";
import { shopActionsApi, type HelperApproval, type HelperApprovalLimits } from "../shopHelper";
import "./activity.css";
import { AmountInput } from "../riso/AmountInput";

// Helper settings › Who can say yes (functions/shopApprovals.js). The owner's choice, so nobody else sees it.

const limitText = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

export function WhoCanSayYes() {
  const [list, setList] = useState<HelperApproval[] | null>(null);
  const [maxSale, setMaxSale] = useState("");
  const [maxDrop, setMaxDrop] = useState("");
  const [maxBatch, setMaxBatch] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const applyLimits = (limits?: HelperApprovalLimits) => {
    if (!limits) return;
    setMaxSale(limitText(limits.maxSalePercent));
    setMaxDrop(limitText(limits.maxPriceDropPercent));
    setMaxBatch(limitText(limits.maxBatchProducts));
  };

  useEffect(() => {
    let current = true;
    // Not the owner, or it couldn't be read: the settings above still stand on their own.
    shopActionsApi.call({ op: "approvals" }).then((r) => {
      if (!current || !r.owner) return;
      setList(r.approvals || null);
      applyLimits(r.limits);
    }, () => {});
    return () => { current = false; };
  }, []);

  if (!list) return null;

  const save = async (id: string, who: string) => {
    setBusy(true); setError(""); setSaved(false);
    try { const r = await shopActionsApi.call({ op: "approvalSet", who: { [id]: who } }); if (r.approvals) setList(r.approvals); applyLimits(r.limits); }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't save. Try again in a minute."); }
    setBusy(false);
  };

  const saveLimits = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(""); setSaved(false);
    const parse = (raw: string) => (raw.trim() === "" ? null : Number(raw.trim()));
    try {
      const r = await shopActionsApi.call({
        op: "approvalSet",
        limits: { maxSalePercent: parse(maxSale), maxPriceDropPercent: parse(maxDrop), maxBatchProducts: parse(maxBatch) },
      });
      if (r.approvals) setList(r.approvals);
      applyLimits(r.limits);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't save. Try again in a minute.");
    }
    setBusy(false);
  };

  return (
    <section className="ha-yes" aria-labelledby="ha-yes-title">
      <h3 id="ha-yes-title">Who can say yes</h3>
      <p className="rp-hint">Your team can always ask. Keep the final yes for yourself where it matters.</p>
      {error && <p className="rp-ask-error" role="alert">{error}</p>}
      <ul className="hp-away">
        {list.map((a) => (
          <li key={a.id}>
            <label htmlFor={`ha-yes-${a.id}`}>{a.title}</label>
            <select id={`ha-yes-${a.id}`} className="rp-input" value={a.who} disabled={busy} onChange={(e) => void save(a.id, e.target.value)}>
              <option value="team">Me and my team</option>
              <option value="owner">Only me</option>
            </select>
          </li>
        ))}
      </ul>
      <form className="ha-limits" onSubmit={(e) => void saveLimits(e)}>
        <h4>Automatic owner limits</h4>
        <p className="rp-hint">Leave blank for no extra limit. Anything above these waits for you under Activity.</p>
        <div className="ha-limit-row">
          <label htmlFor="ha-lim-sale">Owner only for sales over (%)</label>
          <AmountInput id="ha-lim-sale" className="rp-input" type="number" min={1} max={100} step="any" inputMode="decimal" value={maxSale} disabled={busy} onChange={(e) => { setMaxSale(e.target.value); setSaved(false); }} />
        </div>
        <div className="ha-limit-row">
          <label htmlFor="ha-lim-drop">Owner only for price drops over (%)</label>
          <AmountInput id="ha-lim-drop" className="rp-input" type="number" min={1} max={100} step="any" inputMode="decimal" value={maxDrop} disabled={busy} onChange={(e) => { setMaxDrop(e.target.value); setSaved(false); }} />
        </div>
        <div className="ha-limit-row">
          <label htmlFor="ha-lim-batch">Owner only when changing more than (items)</label>
          <input id="ha-lim-batch" className="rp-input" type="number" min={1} max={1000} step={1} inputMode="numeric" value={maxBatch} disabled={busy} onChange={(e) => { setMaxBatch(e.target.value); setSaved(false); }} />
        </div>
        <div className="ha-limit-actions">
          <button type="submit" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy}>Save limits</button>
          {saved && <span className="rp-hint" role="status">Limits saved.</span>}
        </div>
      </form>
    </section>
  );
}
