// "More choices" (settings by thing, 24 December 2026; first drawn 22 December): a picked part has two pages, the few things
// owners change most ("Basics") and every other setting ("More choices"). More choices is a short list of topics named after
// what is on the page (Photo, Price, Sold out); a topic opens on its own page, with one way back. The topics of a part are
// in settingTopics.ts. Used by the section settings (StudioInspector.tsx) and the built-in parts' (StudioElementInspector.tsx).
import { AdminLink } from "./SettingsLink";
import { createContext, useContext, type ReactNode } from "react";
import {
  AlignLeft, ArrowLeft, Blend, ChevronRight, Clock, Code2, Component, Copy, Eye, EyeOff, Image, Layers, LayoutTemplate, Link2, List, ListOrdered, Mail, Menu, MousePointerClick, MoveVertical,
  Palette, PenLine, Search, Smartphone, Sparkles, SquareDashed, Star, Tag, TagsIcon, Type, type LucideIcon,
} from "lucide-react";
import type { DrawnTopic, TopicIcon } from "./settingTopics";
import type { PickedField } from "./elementCatalog";

/** The one way back at the top of a picked part's settings: "‹ Home page", or "‹ Questions" from a block. */
export function BackPill({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="studio-back-pill" data-studio-settings-back onClick={onClick}>
    <ArrowLeft size={15} aria-hidden="true" /><span>{label}</span>
  </button>;
}

const ICONS: Record<TopicIcon, LucideIcon> = {
  photo: Image, letters: Type, price: Tag, lines: AlignLeft, button: MousePointerClick, tag: TagsIcon, soldOut: SquareDashed, card: Layers, colour: Palette, space: MoveVertical, edges: SquareDashed,
  eye: Eye, layout: LayoutTemplate, phone: Smartphone, link: Link2, menu: Menu, clock: Clock, mail: Mail, box: SquareDashed, star: Star, move: Sparkles, code: Code2, search: Search, words: PenLine, inside: Component, reuse: Copy, order: ListOrdered, logo: Blend, list: List, hidden: EyeOff,
};

/** A topic's own picture, for a list elsewhere (the right click menu). */
export const TopicMark = ({ icon }: { icon?: TopicIcon }) => { const Icon = ICONS[icon || "list"]; return <Icon size={17} strokeWidth={1.75} />; };

export type MoreGroup = { id: string; title: string; hint?: string; icon?: TopicIcon; /** Settings in it the owner has changed. */ changed?: number; render: () => ReactNode };

/** What a setting is worth now, and whether the owner changed it. Given by the editor; without it every row shows. */
export const SettingValues = createContext<{ value: (key: string) => unknown; changed: (field: PickedField["field"]) => boolean } | null>(null);

/** Basics / More choices, under the part's name. */
export function PanelPages({ open, onOpen, label }: { open: boolean; onOpen: (open: boolean) => void; label: string }) {
  return <div className="studio-panel-pages" role="group" aria-label={`Settings for ${label}`}>
    <button type="button" aria-pressed={!open} data-studio-basics onClick={() => onOpen(false)}>Basics</button>
    <button type="button" aria-pressed={open} aria-expanded={open} data-studio-more-toggle onClick={() => onOpen(true)}>More choices</button>
  </div>;
}

/** One topic in a list: its picture, its name, what is in it. */
export function TopicRow({ group: g, onClick, className = "", ...rest }: { group: Omit<MoreGroup, "render">; onClick: () => void; className?: string; title?: string } & Record<`data-${string}`, string>) {
  const Icon = ICONS[g.icon || "list"];
  return <button type="button" className={`studio-topic-row ${className}`.trim()} onClick={onClick} {...rest}>
    <span className="studio-topic-icon"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
    <span className="studio-topic-name"><strong>{g.title}</strong>{g.hint && <small>{g.hint}</small>}</span>
    {g.changed ? <span className="studio-topic-changed" title={`${g.changed} changed by you`}>{g.changed}<span className="sr-only"> changed by you</span></span> : null}
    <ChevronRight size={16} aria-hidden="true" />
  </button>;
}

/** The list of topics, or the one that is open. */
export function MoreChoices({ groups, group, onGroup, label, top, results, foot }: {
  groups: MoreGroup[];
  /** The topic showing its settings (none = the list of topics). */
  group: string | null; onGroup: (id: string | null) => void;
  /** Names the part for screen readers. */
  label: string;
  /** Above the topics (the search box), and what it found: results take the topics' place. */
  top?: ReactNode; results?: ReactNode;
  /** Under the topics and under an open one: which pages a change is for. */
  foot?: ReactNode;
}) {
  const on = groups.find(g => g.id === group);
  if (on) return <div className="studio-more" role="group" aria-label={`${on.title}: ${label}`}>
    <section className="studio-topic" data-studio-more-group={on.id} data-open>{on.render()}</section>
    {foot}
  </div>;
  return <div className="studio-more" role="group" aria-label={`More choices for ${label}`}>
    {top}
    {results || <div className="studio-topics">{groups.map(g => {
      return <section key={g.id} data-studio-more-group={g.id}><TopicRow group={g} onClick={() => onGroup(g.id)} /></section>;
    })}</div>}
    {foot}
  </div>;
}

/** One topic: small titled lists. A switch's own settings show while it is on. */
export function TopicSettings({ topic, renderField, note, showKey }: { topic: DrawnTopic; renderField: (picked: PickedField) => ReactNode; note?: ReactNode; /** Shown even while its switch is off (Find went to it). */ showKey?: string }) {
  const now = useContext(SettingValues);
  return <>
    {note}
    {topic.sets.map((s, i) => {
      const on = !s.on || !now || Boolean(now.value(s.on.field.key)) || s.fields.some(x => x.field.key === showKey);
      return <div key={s.title || s.on?.field.key || i} className="studio-topic-set" data-switch-set={s.on ? (on ? "on" : "off") : undefined}>
        {s.title && <h3>{s.title}</h3>}
        {s.on && renderField(s.on)}
        {on && s.fields.length > 0 && <div className={s.on ? "studio-topic-inner" : undefined}>{s.fields.map(renderField)}</div>}
      </div>;
    })}
    <AdminLink fields={topic.fields} />
  </>;
}

/** The line under a topic's name: the first few things in it, in its own short names. Whole names only, never cut off. */
export function topicHint(topic: DrawnTopic, name: (picked: PickedField) => string): string {
  const said = [...new Set(topic.sets.flatMap(s => s.on ? [name(s.on)] : s.title && topic.sets.length > 1 ? [s.title] : s.fields.map(name)))]
    .map((s, i) => (i && !/^[“"A-Z]{2}|^[“"]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s));
  const fits = (n: number) => said.slice(0, n).join(", ").length <= 30;
  if (said.length === 1 && said[0] === topic.title) return "On or off";
  let n = said.length; while (n > 1 && !fits(n)) n--;
  return said.slice(0, n).join(", ");
}
