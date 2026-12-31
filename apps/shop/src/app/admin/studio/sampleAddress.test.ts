import { expect, it } from "vitest";
import { STARTER_SITES, libraryLook } from "../lookGallery";
import { applyPresetSections } from "./presetContent";

// The samples all stand at the same made-up street. A real shop that takes a website must never show it to its customers.
it.each(STARTER_SITES)("%s: a real shop never shows the sample's street", (id) => {
  const sections = (place?: string) => JSON.stringify(applyPresetSections({}, libraryLook(id) as any, () => null, undefined, undefined, { general: true, place }));
  expect(sections()).not.toContain("Mill Street");
  expect(sections("Halifax")).not.toContain("Mill Street");
});
