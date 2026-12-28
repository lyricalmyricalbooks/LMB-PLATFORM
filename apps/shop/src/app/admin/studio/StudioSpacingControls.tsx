import { GAP_KEYS, PADDING_KEYS, spacingKey, type Device } from "./canvasTools";
import { fieldBounds, getSectionFields } from "../ThemeEditorExtensions";
import type { Section } from "./studioModel";
/** Plain words for the four sides and screens. */
const SIDE_WORDS: Record<string, string> = { paddingTop: "Space above", paddingBottom: "Space below", paddingLeft: "Space on the left", paddingRight: "Space on the right" };
const DEVICE_WORDS: Record<Device, string> = { desktop: "Computers", tablet: "Tablets", mobile: "Phones" };

export function StudioSpacingControls({ section, device, onPatch }: { section: Section; device: Device; onPatch: (patch: any) => void }) {
  const gaps = getSectionFields(section.type).filter(f => GAP_KEYS.includes(f.key));
  const fields = [...PADDING_KEYS.map(key => ({ key, label: SIDE_WORDS[key] || key, min: 0, max: 240 })), ...gaps.map(f => ({ key: f.key, label: f.label, ...fieldBounds(f) }))];
  const val = (k: string) => section.settings[spacingKey(k, device)] ?? (device === "desktop" ? "—" : (section.settings[k] ?? "—"));
  return <div className="studio-spacing-card">
    <div className="studio-spacing-head">
      <strong>Room around this part</strong>
      <span className="studio-spacing-device">{DEVICE_WORDS[device]}</span>
    </div>
    <p className="studio-hint">Type a number, or drag the spacing on the page. Leave blank to go back to automatic.</p>
    <div className="studio-spacing-diagram" aria-hidden="true">
      <span className="studio-spacing-top">{val("paddingTop")}</span>
      <span className="studio-spacing-left">{val("paddingLeft")}</span>
      <span className="studio-spacing-core">Content</span>
      <span className="studio-spacing-right">{val("paddingRight")}</span>
      <span className="studio-spacing-bottom">{val("paddingBottom")}</span>
    </div>
    <div className="studio-spacing-grid">{fields.map(f => {
      const key = spacingKey(f.key, device);
      return <label key={key} className="studio-spacing-field">
        <span>{f.label}</span>
        <span className="studio-spacing-input-wrap">
          <input key={String(section.settings[key])} aria-label={`${f.label} · ${DEVICE_WORDS[device]}`} type="number" min={f.min ?? 0} max={f.max ?? 240}
            defaultValue={section.settings[key] ?? ""} placeholder={device === "desktop" ? "Auto" : String(section.settings[f.key] ?? "Auto")}
            onBlur={e => { const v = e.currentTarget.value; const value = v === "" ? undefined : Number(v); if (value === undefined || (Number.isFinite(value) && value >= (f.min ?? 0) && value <= (f.max ?? 240))) onPatch({ [key]: value }); else e.currentTarget.value = String(section.settings[key] ?? ""); }}
            onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
          <abbr title="pixels">px</abbr>
        </span>
      </label>;
    })}</div>
  </div>;
}
