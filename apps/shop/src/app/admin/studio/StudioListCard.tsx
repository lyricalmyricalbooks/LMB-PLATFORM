// The Reusable list card in a section's Content tab (2 December 2026, plan "Studio to Shopify/Squarespace level",
// phase 3): save a section's questions, people, quotes or places as a named list, show a saved list here, or stop
// using it. Lists and the sync live in sharedLists.ts.
import { LIST_KIND_LABEL, listKindOf, type SharedList } from "./sharedLists";
import type { Section } from "./studioModel";

type Ask = (o: { title: string; label: string; defaultValue?: string; confirmLabel?: string }) => Promise<string | null | undefined>;

export function StudioListCard({ section, lists, uses, askText, blockSelected, onSave, onLink, onUnlink, onRename, onDelete }: {
  section: Section; lists: SharedList[]; uses: (listId: string) => number; askText: Ask; blockSelected: boolean;
  onSave: (name: string) => void; onLink: (listId: string) => void; onUnlink: () => void;
  onRename: (listId: string, name: string) => void; onDelete: (listId: string) => void;
}) {
  const kind = listKindOf(section.type);
  if (!kind) return null;
  const noun = LIST_KIND_LABEL[kind];
  const linked = lists.find(l => l.id === section.settings?.sharedListId);
  const others = lists.filter(l => l.kind === kind && l.id !== linked?.id);
  if (linked) {
    const count = uses(linked.id);
    const elsewhere = count - 1;
    return <div className="studio-control-card" data-studio-list={linked.id}>
      <strong>Reusable list: {linked.name}</strong>
      <p className="studio-hint">
        {blockSelected ? `This is part of “${linked.name}”. ` : ""}
        {elsewhere > 0 ? `Shown in ${elsewhere} other ${elsewhere === 1 ? "place" : "places"} too: a change here changes every one.` : "Only shown here for now. Use it in any other section of this kind and a change in one place changes both."}
      </p>
      {!blockSelected && <div className="studio-inline-actions">
        <button type="button" className="studio-link-button" onClick={async () => {
          const name = await askText({ title: "Rename list", label: "Name", defaultValue: linked.name, confirmLabel: "Rename" });
          if (name?.trim()) onRename(linked.id, name.trim());
        }}>Rename</button>
        <button type="button" className="studio-link-button" onClick={onUnlink}>Stop using it here</button>
        <button type="button" className="studio-link-button" data-tone="danger" onClick={() => onDelete(linked.id)}>Delete list</button>
      </div>}
    </div>;
  }
  if (blockSelected) return null;
  const items = section.settings?.items || [];
  return <div className="studio-control-card" data-studio-list="">
    <strong>Reusable list</strong>
    <p className="studio-hint">Type your {noun} once and show them in other sections too. A change in one place changes every one.</p>
    <div className="studio-inline-actions">
      {items.length > 0 && <button type="button" className="studio-link-button" data-studio-list-save onClick={async () => {
        const name = await askText({ title: `Save these ${noun} as a list`, label: "Name", defaultValue: section.settings?.title || "", confirmLabel: "Save list" });
        if (name?.trim()) onSave(name.trim());
      }}>Save these {noun} as a list</button>}
      {others.length > 0 && <select className="rp-input" aria-label="Show a saved list here" value="" onChange={e => e.target.value && onLink(e.target.value)}>
        <option value="">Show a saved list here…</option>
        {others.map(l => <option key={l.id} value={l.id}>{l.name} ({l.items.length})</option>)}
      </select>}
    </div>
  </div>;
}
