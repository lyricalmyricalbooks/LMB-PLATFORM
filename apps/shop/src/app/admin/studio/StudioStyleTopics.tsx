// One category of "Every setting", or one element being fine-tuned (24 December 2026): a short list of the things in it, and
// a thing's own page with its settings. Which setting belongs to which thing is styleTopics.ts; the rows and the pages are
// the ones a picked part uses (StudioMoreChoices.tsx).
import { useContext, type ReactNode } from "react";
import { useShopWords } from "../shopWords";
import type { PickedField } from "./elementCatalog";
import type { DrawnTopic } from "./settingTopics";
import { SettingValues, TopicRow, TopicSettings, topicHint } from "./StudioMoreChoices";
import { SampleNote, samplesForKeys } from "./settingSamples";
import { fieldName } from "./fieldName";

/** The topic that is open: the only one, or the picked one. */
export const openTopic = (topics: DrawnTopic[], id: string | null) => topics.length === 1 ? topics[0] : topics.find(t => t.id === id);

export function StyleTopics({ topics, topic, onTopic, renderField, showKey, after }: {
  topics: DrawnTopic[]; topic: string | null; onTopic: (id: string) => void;
  renderField: (picked: PickedField) => ReactNode;
  /** The setting Find is showing: it stays in sight even while the switch above it is off. */
  showKey?: string;
  /** What else belongs on a topic's page (the list of announcements). */
  after?: (topic: DrawnTopic) => ReactNode;
}) {
  const w = useShopWords(), now = useContext(SettingValues);
  const say = (x: PickedField) => w(x.field.short || fieldName(x.field.label, x.field.key).name);
  const open = openTopic(topics, topic), samples = samplesForKeys((open?.fields || []).map(x => x.field.key));
  if (open) return <div className="studio-topic studio-style-page" data-style-topic={open.id}>
    {samples && <SampleNote choices={samples} />}
    <TopicSettings topic={open} renderField={renderField} showKey={showKey} />
    {after?.(open)}
  </div>;
  return <div className="studio-topics">{topics.map(t => <section key={t.id}>
    <TopicRow data-style-list={t.id} onClick={() => onTopic(t.id)}
      group={{ id: t.id, title: w(t.title), icon: t.icon, hint: topicHint(t, say), changed: now ? t.fields.filter(x => now.changed(x.field)).length : 0 }} />
  </section>)}</div>;
}
