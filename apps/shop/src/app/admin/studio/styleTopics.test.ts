// Every setting sits with the thing it changes: nothing lost, nothing twice, short lists, names that tell two settings apart.
import { describe, expect, it } from "vitest";
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { STYLE_GROUPS } from "./styleSchema";
import { STYLE_TOPICS } from "./styleTopics";
import { MORE_SETTINGS, styleTopicsFor, topicsFor } from "./settingTopics";
import { CATEGORY_ICONS, categoryHint, TEXT_HEADINGS, THEME_HEADINGS } from "./settingsMap";
import { REGION_BANDS } from "./regionBands";
import { cut, keysOf } from "./topicSpec";
import { topicHint } from "./StudioMoreChoices";

const isRegion = (id: string) => REGION_GROUPS.some(r => r.id === id);
const GROUPS = STYLE_GROUPS.filter(g => !isRegion(g.id));

describe("every setting, by the thing it changes", () => {
  it("names each setting once, and only settings that exist", () => {
    for (const g of GROUPS) {
      const named = (STYLE_TOPICS[g.id] || []).flatMap(keysOf);
      expect([...named].sort(), g.id).toEqual(g.fields.map(f => f.key).sort());
    }
    expect(Object.keys(STYLE_TOPICS).filter(id => !GROUPS.some(g => g.id === id))).toEqual([]);
  });
  it("shows a setting nobody placed yet under More settings, never loses it", () => {
    const g = GROUPS.find(x => x.id === "header")!, extra = { key: "brandNew", label: "New", kind: "toggle" as const };
    const topics = styleTopicsFor({ ...g, fields: [...g.fields, extra] });
    expect(topics.at(-1)).toMatchObject({ title: MORE_SETTINGS, fields: [{ field: extra }] });
    expect(topics.flatMap(t => t.fields)).toHaveLength(g.fields.length + 1);
  });
  it("keeps the lists short, and every name in one small list different", () => {
    const problems: string[] = [];
    for (const [id, topics] of Object.entries(STYLE_TOPICS)) {
      const twice = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);
      if (topics.length > 14) problems.push(`${id}: ${topics.length} things`);
      problems.push(...twice(topics.map(t => t.title)).map(x => `${id}: two things called ${x}`), ...twice(topics.map(t => t.id)).map(x => `${id}: ${x} twice`));
      for (const t of topics) {
        if (keysOf(t).length > 18) problems.push(`${id} › ${t.title}: ${keysOf(t).length} settings`);
        for (const [i, s] of t.sets.entries()) {
          const names = [...(s.on ? [s.on] : []), ...s.keys].map(k => cut(k).name || "");
          if (names.some(n => !n || n.length > 40)) problems.push(`${id} › ${t.title} › ${s.title || i}: a name is missing or long`);
          problems.push(...twice(names).map(x => `${id} › ${t.title} › ${s.title || i}: two called ${x}`));
        }
      }
    }
    expect(problems).toEqual([]);
  });
  it("opens more settings only from a switch", () => {
    const kinds = new Map(STYLE_GROUPS.flatMap(g => g.fields.map(f => [f.key, f.kind] as const)));
    expect(Object.values(STYLE_TOPICS).flat().flatMap(t => t.sets).filter(s => s.on && (kinds.get(cut(s.on).key) !== "toggle" || /^hide/.test(s.on))).map(s => s.on)).toEqual([]);
  });
  it("says what is in a thing and in a category in one short line, and gives every category a picture", () => {
    for (const g of GROUPS) for (const t of styleTopicsFor(g)) expect(topicHint(t, x => x.field.short || x.field.label).length, `${g.id} › ${t.title}`).toBeLessThanOrEqual(46);
    expect(categoryHint(["Layout", "Colours", "While scrolling", "Search, bag and buttons"])).toBe("Layout, colours");
    const ids = [...THEME_HEADINGS, ...TEXT_HEADINGS].flatMap(h => h.groups).filter(id => !isRegion(id));
    expect(ids.filter(id => !CATEGORY_ICONS[id])).toEqual([]);
  });
});

describe("one element at a time", () => {
  it("sorts every element's settings, at every screen size", () => {
    for (const g of STYLE_GROUPS.filter(x => isRegion(x.id))) {
      const fields = g.fields.map(field => ({ group: g, field }));
      expect(topicsFor("", fields).flatMap(t => t.fields), g.id).toHaveLength(fields.length);
    }
  });
  it("starts every band at an element that exists", () => {
    for (const [id, bands] of Object.entries(REGION_BANDS)) {
      const labels = REGION_GROUPS.find(g => g.id === id)!.regions.map(r => r.label), at = bands.map(([, first]) => labels.indexOf(first));
      expect(at.every((n, i) => n >= 0 && (i ? n > at[i - 1] : n === 0)), `${id}: ${at}`).toBe(true);
    }
    // A long list needs bands.
    expect(REGION_GROUPS.filter(g => g.regions.length > 14 && !REGION_BANDS[g.id]).map(g => g.id)).toEqual([]);
  });
});
