import { useState } from "react";
import { getSections, sameDesign } from "./studioModel";

type Page = { id: string; label: string };
type Device = "desktop" | "tablet" | "mobile";

export function StudioPublishPreview({ pages, current, draft, live, open }: {
  pages: Page[]; current: string; draft: unknown; live: unknown;
  open: (id: string, device: Device) => void;
}) {
  const [selected, setSelected] = useState(current);
  const fr = typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang);
  const options = pages.map(page => {
    const target = { kind: "template" as const, id: page.id };
    const before = getSections(live, target);
    const after = getSections(draft, target);
    return { ...page, changed: !sameDesign(before, after), before: before.length, after: after.length };
  }).sort((a, b) => Number(b.changed) - Number(a.changed));
  const choice = options.find(p => p.id === selected) ?? options[0];
  if (!choice) return null;
  const devices: [Device, string][] = [
    ["mobile", fr ? "Téléphone" : "Phone"], ["tablet", fr ? "Tablette" : "Tablet"],
    ["desktop", fr ? "Ordinateur" : "Desktop"],
  ];
  return <fieldset data-publish-preview className="space-y-2 text-sm" style={{ minWidth: 0 }}>
    <legend className="font-bold">{fr ? "Vérifier le brouillon avant de publier" : "Preview the draft before publishing"}</legend>
    <select aria-label={fr ? "Page à vérifier" : "Page to preview"} value={choice.id}
      style={{ width: "100%", minHeight: 44 }} onChange={e => setSelected(e.target.value)}>
      {options.map(page => <option key={page.id} value={page.id}>
        {page.label}{page.changed ? (fr ? " · sections modifiées" : " · sections changed") : ""}
      </option>)}
    </select>
    {choice.changed && <p role="status">{fr ? "Sections en ligne" : "Live sections"} · {choice.before}
      {" → "}{fr ? "Brouillon" : "Draft"} · {choice.after}</p>}
    <div className="flex flex-wrap gap-2">{devices.map(([device, label]) =>
      <button type="button" key={device} className="border rounded-lg px-3" style={{ minHeight: 44 }}
        onClick={() => open(choice.id, device)}>{label}</button>)}</div>
    <p className="studio-hint">{fr ? "L’aperçu ne publie rien. Revenez à Publier après la vérification." :
      "Previewing keeps the shop unchanged. Choose Publish again after reviewing."}</p>
  </fieldset>;
}
