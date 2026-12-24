// Settings by thing (24 December 2026): nothing is lost, and each part's everyday settings sit in a topic with a plain name.
import { describe, expect, it } from "vitest";
import { TOPICS, topicsFor } from "./settingTopics";
import { TOPIC_SAMPLES } from "./settingSamples";
import { PIECE_SETTINGS } from "./productPieces";
import { pieceTabs } from "./pieceTabs";
import { sectionStyleFields } from "./sectionStyleSchema";
import { choiceName, CHOICE_ART } from "./settingChoices";
import { STYLE_GROUPS } from "./styleSchema";

const fieldsOf = (t: { style: any[]; layout: any[]; visibility: any[] }) => [...t.style, ...t.layout, ...t.visibility];

describe("settings by thing", () => {
  it("keeps every setting of every part, once", () => {
    for (const id of Object.keys(PIECE_SETTINGS)) {
      const fields = fieldsOf(pieceTabs(id, "desktop", {}).tabs), out = topicsFor(id, fields).flatMap(t => t.fields);
      expect(out.map(f => f.field.key).sort(), id).toEqual(fields.map(f => f.field.key).sort());
      expect(topicsFor(id, fields).flatMap(t => t.sets.flatMap(s => [...(s.on ? [s.on] : []), ...s.fields])).length, id).toBe(fields.length);
    }
  });

  it("gives every topic of a part its own name and address", () => {
    for (const id of Object.keys(PIECE_SETTINGS)) {
      const topics = topicsFor(id, fieldsOf(pieceTabs(id, "desktop", {}).tabs));
      expect(new Set(topics.map(t => t.id)).size, id).toBe(topics.length);
      expect(new Set(topics.map(t => t.title)).size, id).toBe(topics.length);
    }
  });

  it("leaves the addresses the panels use for their own rows alone", () => {
    for (const [id, specs] of Object.entries(TOPICS)) for (const t of specs) expect(["words", "inside", "details", "layout", "visibility", "reuse", "order", "code"], `${id}: ${t.title}`).not.toContain(t.id);
  });

  it("names only settings that exist", () => {
    const known = new Set([...STYLE_GROUPS.flatMap(g => g.fields.map(f => f.key)), ...sectionStyleFields().map(f => f.key)]);
    for (const [id, specs] of Object.entries(TOPICS)) for (const t of specs) for (const s of t.sets) for (const k of [...(s.on ? [s.on] : []), ...s.keys]) expect(known.has(k.split("=")[0]), `${id}: ${k}`).toBe(true);
  });

  it("puts every setting of a named part in a topic made for it", () => {
    const loose: string[] = [];
    for (const id of Object.keys(TOPICS).filter(k => PIECE_SETTINGS[k])) {
      const named = new Set(TOPICS[id].flatMap(t => t.sets.flatMap(s => [...(s.on ? [s.on] : []), ...s.keys])).map(k => k.split("=")[0]));
      for (const f of fieldsOf(pieceTabs(id, "desktop", {}).tabs)) if (!named.has(f.field.key) && !f.field.key.startsWith("regions.")) loose.push(`${id}: ${f.field.key}`);
    }
    expect(loose).toEqual([]);
  });

  it("draws every choice that is shown as a picture", () => {
    const fields = STYLE_GROUPS.flatMap(g => g.fields);
    for (const key of Object.keys(CHOICE_ART)) expect(fields.find(f => f.key === key)?.kind, key).toBe("select");
  });

  it("says a choice's name, and keeps what it means for the line under it", () => {
    expect(choiceName("Quiet line: name on the left, a softer price on the right")).toEqual({ name: "Quiet line", note: "Name on the left, a softer price on the right" });
    expect(choiceName("Medium (default)")).toEqual({ name: "Medium", note: "" });
    expect(choiceName("700").name).toBe("Bold");
  });
  it("shows examples on the page only for topics a part has", () => {
    for (const [id, topics] of Object.entries(TOPIC_SAMPLES)) for (const topic of Object.keys(topics)) if (topic !== "*") expect(TOPICS[id].map(t => t.id), id).toContain(topic);
  });
});
