// Books › edit › More details (Studio 2.7): the shop's custom book fields. Answers are saved with the book in
// `book.custom`; the fields themselves (shared by every book) are managed in "Book fields" below and saved at once to
// settings/bookFields. Sections connect to them in the Design studio (Content tab › Connect to a detail).
// Since 2 December 2026 (plan "Studio to Shopify/Squarespace level", phase 4) a field can be yes or no, a photo or a file
// (uploaded here), belong to some kinds of product only, and show as a row of the product page's Details tab.

/** Files for a file field: up to 20 MB, under products/fields/ with the upload time in the name (never overwritten). */
const MAX_FIELD_FILE = 20 * 1024 * 1024;
export function fieldFilePath(name: string, now = Date.now()): string {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  return `products/fields/${now}-${base}${ext ? "." + ext : ""}`;
}

function FieldUpload({ field, value, onChange }: { field: BookFieldDef; value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const photo = field.kind === "image";
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!photo && file.size > MAX_FIELD_FILE) { setProblem("That file is over 20 MB. Choose a smaller one."); return; }
    setBusy(true); setProblem("");
    try { onChange(photo ? await uploadStudioImage(file) : await adminApi.uploadFile(file, fieldFilePath(file.name))); }
    catch (error) { setProblem(uploadErrorMessage(error)); }
    finally { setBusy(false); }
  };
  const name = value ? decodeURIComponent(value.split("?")[0].split("/").pop() || "").replace(/^.*%2F/, "").replace(/^\d+-/, "") : "";
  return (
    <div className="be-field-upload" data-book-field={field.key}>
      <span className="rp-label">{field.label}</span>
      {value && photo && <img src={value} alt="" className="be-field-photo" />}
      {value && !photo && <a href={value} target="_blank" rel="noreferrer" className="be-note">{name || "Open the file"}</a>}
      <div className="be-field-upload-actions">
        <label className={`rp-btn rp-btn-secondary rp-btn-sm${busy ? " is-busy" : ""}`}>
          {photo ? <ImagePlus size={13} aria-hidden /> : <FileUp size={13} aria-hidden />}
          {busy ? "Uploading…" : value ? (photo ? "Replace photo" : "Replace file") : (photo ? "Upload a photo" : "Upload a file")}
          <input type="file" className="sr-only" accept={photo ? "image/*" : undefined} disabled={busy} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {value && <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => onChange("")}>Remove</button>}
      </div>
      {problem && <p role="alert" className="rp-error-text">{problem}</p>}
    </div>
  );
}
import { useEffect, useState } from "react";
import { FileUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { adminApi } from "./api";
import { BOOK_FIELD_KINDS, fieldKeyFor, fieldsForGroup, MAX_BOOK_FIELDS, MAX_FIELD_VALUE, type BookFieldDef, type BookFieldKind } from "../features/site/bookFields";
import { productGroup, TYPE_GROUPS } from "../../shared/productTypes";
import { uploadErrorMessage, uploadStudioImage } from "./studio/mediaUpload";
import { Checkbox, SectionCard, SelectField, TextArea, TextField } from "./riso/components";
import { useShopWords } from "./shopWords";

type Status = { tone: "ok" | "err"; text: string } | null;

const withDetails = (d: BookFieldDef, on: boolean): BookFieldDef => { const { details: _d, ...rest } = d; return on ? { ...rest, details: true } : rest; };
const withBadge = (d: BookFieldDef, on: boolean): BookFieldDef => { const { badge: _b, ...rest } = d; return on ? { ...rest, badge: true } : rest; };
const withGroup = (d: BookFieldDef, id: string, on: boolean): BookFieldDef => {
  const groups = on ? [...new Set([...(d.groups || []), id])] : (d.groups || []).filter(g => g !== id);
  const { groups: _g, ...rest } = d;
  return groups.length ? { ...rest, groups } : rest;
};

export function BookCustomFields({ form, set, onDefinitionsDirty }: { form: any; set: (name: string, value: any) => void; onDefinitionsDirty?: (dirty: boolean) => void }) {
  const w = useShopWords();
  const [fields, setFields] = useState<BookFieldDef[] | null>(null);
  const [draft, setDraft] = useState<BookFieldDef[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [newKind, setNewKind] = useState<BookFieldKind>("text");
  const [status, setStatus] = useState<Status>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    adminApi.getBookFields()
      .then(list => { if (live) { setFields(list); setDraft(list); } })
      .catch(() => { if (live) { setFields([]); setDraft([]); setStatus({ tone: "err", text: w("Couldn't load your book fields. Check your connection and reopen this tab.") }); } });
    return () => { live = false; };
  }, []);

  const values: Record<string, string> = form.custom || {};
  // Only the fields for this product's kind (a field for "Candles" stays off a T-shirt).
  const shown = fieldsForGroup(fields || [], productGroup(form));
  const setValue = (key: string, value: string) => {
    const next = { ...values };
    if (value === "") delete next[key]; else next[key] = value.slice(0, MAX_FIELD_VALUE);
    set("custom", next);
  };
  const changed = JSON.stringify(draft) !== JSON.stringify(fields || []);
  // The editor's unsaved-changes guard also covers unsaved field definitions.
  useEffect(() => { onDefinitionsDirty?.(changed); }, [changed]);
  useEffect(() => () => onDefinitionsDirty?.(false), []);
  const saveFields = async () => {
    setSaving(true); setStatus(null);
    try {
      const saved = await adminApi.saveBookFields(draft);
      setFields(saved); setDraft(saved);
      setStatus({ tone: "ok", text: w("Book fields saved. They now appear on every book.") });
    } catch {
      setStatus({ tone: "err", text: w("Couldn't save the book fields. Try again.") });
    } finally { setSaving(false); }
  };
  const addField = () => {
    const label = newLabel.trim();
    if (!label || draft.length >= MAX_BOOK_FIELDS) return;
    setDraft([...draft, { key: fieldKeyFor(label, draft.map(f => f.key)), label, kind: newKind, details: true }]);
    setNewLabel("");
  };

  if (fields === null) return <SectionCard title="More details"><p className="be-note">{w("Loading your book fields…")}</p></SectionCard>;

  return (
    <>
      <SectionCard title="More details" description={w("Your own details for this book. Ticked ones show in the Details tab; the designer's Book detail block can show any of them.")}>
        {!fields.length && <p className="be-note">{w("No book fields yet. Add one below — for example Series, Translator or Awards.")}</p>}
        {fields.length > 0 && !shown.length && <p className="be-note">{w("None of your book fields are for this kind of book. Change which kinds a field is for below.")}</p>}
        <div className="be-custom-fields">
          {shown.map(f => {
            if (f.kind === "image" || f.kind === "file") return <FieldUpload key={f.key} field={f} value={values[f.key] || ""} onChange={url => setValue(f.key, url)} />;
            if (f.kind === "yesno") return (
              <SelectField key={f.key} label={f.label} hint={f.help} value={values[f.key] || ""} data-book-field={f.key} onChange={e => setValue(f.key, e.target.value)}>
                <option value="">Not set</option><option value="yes">Yes</option><option value="no">No</option>
              </SelectField>
            );
            const common = { label: f.label, hint: f.help, value: values[f.key] || "", "data-book-field": f.key } as any;
            if (f.kind === "multiline") return <TextArea key={f.key} {...common} rows={4} onChange={e => setValue(f.key, e.target.value)} />;
            const type = f.kind === "number" ? "number" : f.kind === "date" ? "date" : f.kind === "url" ? "url" : "text";
            return <TextField key={f.key} {...common} type={type} placeholder={f.kind === "url" ? "https://… or /page/…" : undefined}
              onChange={e => setValue(f.key, e.target.value)} />;
          })}
        </div>
        {fields.length > 0 && <p className="be-note">{w("These are saved with the book when you press Save.")}</p>}
      </SectionCard>

      <SectionCard title={w("Book fields (shared by every book)")} description={w("Add, rename or remove the fields above. Removing a field hides it everywhere, but answers already saved on books are kept, so adding it back brings them back.")}>
        <ul className="be-field-defs">
          {draft.map((f, i) => (
            <li key={f.key} className="be-field-def">
              <TextField label={`Field ${i + 1} name`} value={f.label} maxLength={80}
                onChange={e => setDraft(draft.map(d => d.key === f.key ? { ...d, label: e.target.value } : d))} />
              <SelectField label="Kind" value={f.kind} onChange={e => setDraft(draft.map(d => d.key === f.key ? { ...d, kind: e.target.value as BookFieldKind } : d))}>
                {BOOK_FIELD_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
              </SelectField>
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" aria-label={`Remove field ${f.label || i + 1}`}
                onClick={() => setDraft(draft.filter(d => d.key !== f.key))}><Trash2 size={13} aria-hidden /> Remove</button>
              <div className="be-field-def-more">
                <Checkbox label="Show in the Details tab on the product page" checked={f.details === true} data-field-details={f.key}
                  onChange={e => setDraft(draft.map(d => d.key === f.key ? withDetails(d, e.target.checked) : d))} />
                {f.kind === "yesno" && <Checkbox label="Show its name as a badge on products that say yes" checked={f.badge === true} data-field-badge={f.key}
                  onChange={e => setDraft(draft.map(d => d.key === f.key ? withBadge(d, e.target.checked) : d))} />}
                <details className="be-field-groups" open={!!f.groups?.length}>
                  <summary>{f.groups?.length ? `For ${f.groups.length === 1 ? "one kind" : `${f.groups.length} kinds`} of product` : "For every product"}</summary>
                  <div className="be-field-group-list">
                    {TYPE_GROUPS.map(g => (
                      <Checkbox key={g.id} label={g.name} checked={!!f.groups?.includes(g.id)} data-field-group={`${f.key}:${g.id}`}
                        onChange={e => setDraft(draft.map(d => d.key === f.key ? withGroup(d, g.id, e.target.checked) : d))} />
                    ))}
                  </div>
                  <p className="be-note">Tick none to ask it on every product.</p>
                </details>
              </div>
            </li>
          ))}
        </ul>
        <div className="be-field-add">
          <TextField label="New field name" value={newLabel} maxLength={80} placeholder="e.g. Series"
            onChange={e => setNewLabel(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addField(); } }} />
          <SelectField label="Kind" value={newKind} onChange={e => setNewKind(e.target.value as BookFieldKind)}>
            {BOOK_FIELD_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
          </SelectField>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={addField} disabled={!newLabel.trim() || draft.length >= MAX_BOOK_FIELDS}>
            <Plus size={13} aria-hidden /> Add field
          </button>
        </div>
        <div className="be-field-save">
          <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={saveFields} disabled={!changed || saving}>
            {saving ? "Saving…" : w("Save book fields")}
          </button>
          {changed && <span className="be-note">{w("Unsaved changes to the fields (separate from saving this book).")}</span>}
          {status && <p role={status.tone === "err" ? "alert" : "status"} className={status.tone === "err" ? "rp-error-text" : "be-note"}>{status.text}</p>}
        </div>
      </SectionCard>
    </>
  );
}
