// "More choices" (one-panel layout, 22 December 2026): the settings of a picked part start with the few things owners
// change most. Everything else waits behind one button, in plain groups that open one at a time. Used by the section
// settings (StudioInspector.tsx) and the built-in parts' settings (StudioElementInspector.tsx).
import { useId, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, ChevronRight } from "lucide-react";

/** The one way back at the top of a picked part's settings: "‹ Home page", or "‹ Questions" from a block. */
export function BackPill({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="studio-back-pill" data-studio-settings-back onClick={onClick}>
    <ArrowLeft size={15} aria-hidden="true" /><span>{label}</span>
  </button>;
}

export type MoreGroup = { id: string; title: string; hint?: string; render: () => ReactNode };

export function MoreChoices({ groups, open, onOpen, group, onGroup, label, top, results }: {
  groups: MoreGroup[]; open: boolean; onOpen: (open: boolean) => void;
  /** The group showing its settings (none = just the list of groups). */
  group: string | null; onGroup: (id: string | null) => void;
  /** Names the part for screen readers. */
  label: string;
  /** Above the groups (the search box), and what it found: results take the groups' place. */
  top?: ReactNode; results?: ReactNode;
}) {
  const id = useId();
  if (!groups.length) return null;
  return <div className="studio-more" data-studio-more={open ? "open" : "closed"} role="group" aria-label={`More choices for ${label}`}>
    <button type="button" className="studio-more-toggle" data-studio-more-toggle aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => onOpen(!open)}>
      <span>{open ? "Fewer choices" : "More choices"}</span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div id={id} className="studio-more-groups">
      {top}
      {results || groups.map(g => {
        const on = group === g.id;
        return <section key={g.id} className="studio-more-group" data-studio-more-group={g.id} data-open={on || undefined}>
          <button type="button" className="studio-more-head" aria-expanded={on} aria-controls={on ? `${id}-${g.id}` : undefined} onClick={() => onGroup(on ? null : g.id)}>
            <span><strong>{g.title}</strong>{g.hint && <small>{g.hint}</small>}</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          {on && <div id={`${id}-${g.id}`} className="studio-more-body">{g.render()}</div>}
        </section>;
      })}
    </div>}
  </div>;
}
