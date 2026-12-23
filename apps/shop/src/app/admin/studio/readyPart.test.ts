import { describe, expect, it } from "vitest";
import { readyPart } from "./readyPart";
import { sectionDesigns } from "./sectionDesigns";
import { SECTION_REGISTRY } from "../ThemeEditorExtensions";

const designs = sectionDesigns(SECTION_REGISTRY as any);
const from = { samples: ["/starters/a.jpg", "/starters/b.jpg"], photos: [], categories: ["Cups"], look: {} } as any;

describe("readyPart: a part exactly as Add pictures it", () => {
  it("gives every layout its type and settings, the same each time", () => {
    for (const d of designs) {
      const part = readyPart(d.id, from), again = readyPart(d.id, from);
      expect(part.type, d.id).toBe(d.type);
      expect(part.settings, d.id).toEqual(again.settings);
    }
  });
  it("never invents people: a team part comes without sample photos", () => {
    const team = designs.find(d => d.type === "TeamSection");
    if (team) expect(JSON.stringify(readyPart(team.id, from))).not.toContain("/starters/");
  });
});
