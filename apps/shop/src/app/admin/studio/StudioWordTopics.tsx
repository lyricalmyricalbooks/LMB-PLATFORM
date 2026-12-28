// One group of Text & labels (24 December 2026): a short list of the things its words belong to, and a thing's own page with
// its words under small headings. The lists and the short names are worked out in wordTopics.ts; a word itself is always
// drawn by StudioCopyField, so every word keeps its reset, its hint and Rewrite with AI.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useShopWords } from "../shopWords";
import type { CopyField } from "../../features/site/storeCopy";
import { TopicRow } from "./StudioMoreChoices";
import { changedCopyCount } from "./settingsMap";
import { SampleNote, samplesForKeys } from "./settingSamples";
import { fieldName } from "./fieldName";
import { isReadAloud, textSubsectionsFor, wordSets, wordsHint, type WordSet } from "./wordTopics";

type Focus = { key: string; nonce: number } | null;

/** Words only a screen reader says wait at the bottom, folded: nobody sees them on the page. */
function ReadAloud({ set, open: alone, focus, draw }: { set: WordSet<CopyField>; /** Nothing else is in the list, so it never folds. */ open: boolean; focus: Focus; draw: (set: WordSet<CopyField>) => ReactNode }) {
  const [on, setOn] = useState(false), open = alone || on;
  useEffect(() => { if (focus && set.words.some(w => w.field.key === focus.key)) setOn(true); }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="studio-topic-set studio-read-aloud" data-read-aloud>
    {!alone && <button type="button" aria-expanded={open} onClick={() => setOn(!open)}>
      <span><b>Read aloud</b><small>{set.words.length === 1 ? "1 word" : `${set.words.length} words`} not shown on the page</small></span>
      {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
    </button>}
    {open && <><p className="studio-hint">Shoppers who can't see the page hear these from a screen reader.</p>{draw(set)}</>}
  </section>;
}

export function WordTopics({ group, topic, onTopic, design, focus, shown, renderWord }: {
  group: { group: string; fields: CopyField[] };
  /** The thing whose words are open (none = the list of things). */
  topic: string | null; onTopic: (title: string) => void;
  design: any; focus: Focus;
  /** The word as shoppers read it now. */
  shown: (key: string) => string;
  renderWord: (field: CopyField, name?: string) => ReactNode;
}) {
  const w = useShopWords();
  const lists = useMemo(() => textSubsectionsFor(group), [group]);
  const open = lists.length === 1 ? lists[0] : lists.find(l => l.title === topic);
  if (open) {
    const sets = wordSets(open.fields, open.title);
    const samples = samplesForKeys(open.fields.map(f => f.key));
    const draw = (set: WordSet<CopyField>) => set.words.map(word => renderWord(word.field, word.name));
    return <div className="studio-topic studio-words-page" data-words-topic={open.title || group.group}>
      {samples && <SampleNote choices={samples} />}
      {sets.map((set, i) => set.aloud ? <ReadAloud key="aloud" set={set} open={sets.length === 1} focus={focus} draw={draw} />
        : <section key={set.title || i} className="studio-topic-set">{set.title && <h3>{w(set.title)}</h3>}{draw(set)}</section>)}
    </div>;
  }
  return <div className="studio-topics">{lists.map((l, i) => {
    const seen = l.fields.filter(f => !isReadAloud(f.label)), from = seen.length ? seen : l.fields;
    const names = wordSets(from, l.title).flatMap(s => s.title ? [s.title] : s.words.map(x => x.name || fieldName(x.field.label, x.field.key).name));
    return <section key={l.title}>
      {l.band && l.band !== lists[i - 1]?.band && <h3 className="studio-topics-band">{w(l.band)}</h3>}
      <TopicRow data-words-list={l.title} onClick={() => onTopic(l.title)}
        group={{ id: l.title, title: w(l.title), icon: l.icon, hint: wordsHint(from.map(f => shown(f.key))) || w(names.slice(0, 2).join(", ")), changed: changedCopyCount(l.fields, design) }} />
    </section>;
  })}</div>;
}
