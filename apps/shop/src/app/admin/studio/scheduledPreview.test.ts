import { expect, test } from "vitest";
import { scheduledPreview } from "./studioWorkflow";

test("applies inclusive section windows to templates and groups only in the preview copy", () => {
  const sale = { id: "sale", settings: { showFrom: "2030-05-01T12:00Z", showUntil: "2030-05-01T14:00Z", title: "Sale" } };
  const design = { heroPage: { sections: [sale, { ...sale, id: "hidden", visible: false }] }, globalSections: [sale] };
  expect(scheduledPreview(design)).toBe(design);
  const start = Date.parse(sale.settings.showFrom);
  const end = Date.parse(sale.settings.showUntil);
  for (const time of [start - 1, start, end, end + 1]) {
    const preview = scheduledPreview(design, time);
    expect(preview.heroPage.sections[0].visible).toBe(time >= start && time <= end);
    expect(preview.heroPage.sections[1].visible).toBe(false);
    expect(preview.globalSections[0].settings).toEqual({ title: "Sale" });
  }
  expect(design.globalSections[0].settings.showFrom).toBe("2030-05-01T12:00Z");
});
