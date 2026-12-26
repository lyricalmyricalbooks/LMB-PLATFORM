import { Fragment } from "react";
import { SectionFieldEditor } from "../ThemeEditorExtensions";
import { FieldStateContext } from "./fieldName";
import { uploadStudioImage } from "./mediaUpload";
import { sectionStyleValue, type SectionStyleField, type SectionTab } from "./sectionStyleSchema";

/** One tab of a section's look and layout settings, grouped under small headings. */
export function StudioSectionStyle({ fields, tab, settings, search, onPatch }: {
  fields: SectionStyleField[]; /** Leave out to show every field given. */ tab?: SectionTab; settings: Record<string, any>; search: string;
  onPatch: (patch: Record<string, any>) => void;
}) {
  const q = search.trim().toLowerCase();
  const shown = fields.filter(f => (!tab || f.tab === tab) && (!q || `${f.label} ${f.group} ${f.key}`.toLowerCase().includes(q)));
  const groups = [...new Set(shown.map(f => f.group))];
  if (!shown.length) return q ? <p className="studio-hint">No matching settings.</p> : null;
  return <>{groups.map(group => <Fragment key={group}>
    <p className="studio-structure-sub">{group}</p>
    {shown.filter(f => f.group === group).map(f => <SectionStyleRow key={f.key} field={f} settings={settings} onPatch={onPatch} />)}
  </Fragment>)}</>;
}

/** One look or layout setting of a part. */
export function SectionStyleRow({ field: f, settings, onPatch }: { field: SectionStyleField & { short?: string }; settings: Record<string, any>; onPatch: (patch: Record<string, any>) => void }) {
  // Capitals on buttons was a switch once: a part saved then keeps `true`.
  const value = f.kind === "select" && settings[f.key] === true ? f.options[1]?.value : settings[f.key];
  const set = value !== undefined && value !== "" && f.kind !== "toggle";
  return <div className="studio-field" data-section-style-key={f.key}>
    <FieldStateContext.Provider value={{ name: f.short, hint: f.hint, undo: set ? { label: `Reset ${f.label}`, tip: "Put it back as it was", run: () => onPatch({ [f.key]: undefined }) } : undefined }}>
      <SectionFieldEditor field={f as any} value={value} settings={settings} onPatch={onPatch} uploadFile={uploadStudioImage}
        onChange={v => onPatch({ [f.key]: sectionStyleValue(f, v) })} />
    </FieldStateContext.Provider>
  </div>;
}
