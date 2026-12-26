// Checkout is a form and, after paying, a page that reads differently by how the order stands. This picks which one is
// being designed. Only the preview changes: real shoppers get the page their own order calls for.
import type { AfterPaying } from "../../features/site/previewSampleCart";

const USUAL: [AfterPaying, string][] = [["paid", "Complete"], ["processing", "Still processing"], ["later", "To be made later"]];
const RARE: [AfterPaying, string][] = [["checking", "Being checked"], ["slow", "Complete, receipt late"], ["unsure", "Not confirmed yet"], ["again", "Made earlier already"]];

export function StudioCheckoutSide({ after, onChange }: { after: AfterPaying | null; onChange: (after: AfterPaying | null) => void }) {
  const options = (list: [AfterPaying, string][]) => list.map(([id, name]) => <option key={id} value={id}>{name}</option>);
  return <div className="studio-checkout-side">
    <div className="studio-segments" role="group" aria-label="Which side of paying">
      <button type="button" aria-pressed={!after} onClick={() => onChange(null)}>Before paying</button>
      <button type="button" aria-pressed={!!after} onClick={() => onChange(after || "paid")}>After paying</button>
    </div>
    {after && <label>
      <span>The payment is</span>
      <select className="rp-input" value={after} onChange={e => onChange(e.target.value as AfterPaying)}>
        {options(USUAL)}
        <optgroup label="Less often">{options(RARE)}</optgroup>
      </select>
    </label>}
  </div>;
}
