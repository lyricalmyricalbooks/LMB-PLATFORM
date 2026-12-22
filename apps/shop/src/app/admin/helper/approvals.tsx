import { useEffect, useState } from "react";
import { shopActionsApi, type HelperApproval } from "../shopHelper";
import "./activity.css";

// Helper settings › Who can say yes (functions/shopApprovals.js). The owner's choice, so nobody else sees it.

export function WhoCanSayYes() {
  const [list, setList] = useState<HelperApproval[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    // Not the owner, or it couldn't be read: the settings above still stand on their own.
    shopActionsApi.call({ op: "approvals" }).then((r) => { if (current && r.owner) setList(r.approvals || null); }, () => {});
    return () => { current = false; };
  }, []);
  if (!list) return null;
  const save = async (id: string, who: string) => {
    setBusy(true); setError("");
    try { const r = await shopActionsApi.call({ op: "approvalSet", who: { [id]: who } }); if (r.approvals) setList(r.approvals); }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't save. Try again in a minute."); }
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
    </section>
  );
}
