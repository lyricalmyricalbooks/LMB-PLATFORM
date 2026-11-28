import { describe, expect, it } from "vitest";
import { extractCardSwatches, isSwatchOptionName, swatchColorFor } from "./productSwatches";

describe("productSwatches", () => {
  it("recognizes swatchable option names across colour, wood, glaze, and finish", () => {
    expect(isSwatchOptionName("Colour")).toBe(true);
    expect(isSwatchOptionName("Color")).toBe(true);
    expect(isSwatchOptionName("Wood")).toBe(true);
    expect(isSwatchOptionName("Glaze")).toBe(true);
    expect(isSwatchOptionName("Finish")).toBe(true);
    expect(isSwatchOptionName("Size")).toBe(false);
    expect(isSwatchOptionName("Grind")).toBe(false);
  });

  it("maps natural material, colour, and hex values to colours and returns null for unknown labels", () => {
    expect(swatchColorFor("Oat")).toBe("#e5dccb");
    expect(swatchColorFor("White Oak")).toBe("#d2b185");
    expect(swatchColorFor("Kiln Charcoal")).toBe("#2c2b29");
    expect(swatchColorFor("Deep Cobalt")).toBe("#183dce");
    expect(swatchColorFor("#AABBCC")).toBe("#aabbcc");
    expect(swatchColorFor("XL")).toBeNull();
  });

  it("extracts card swatches up to the max cap when at least 2 values resolve", () => {
    const prod = {
      options: [
        { name: "Size", values: ["S", "M", "L"] },
        { name: "Colour", values: ["Oat", "Rust", "Cobalt", "Black", "Sand", "Moss"] },
      ],
    };
    const group = extractCardSwatches(prod, 4);
    expect(group?.optionName).toBe("Colour");
    expect(group?.values).toHaveLength(4);
    expect(group?.overflow).toBe(2);
    expect(extractCardSwatches({ options: [{ name: "Size", values: ["S", "M"] }] })).toBeNull();
    expect(extractCardSwatches({ options: [{ name: "Colour", values: ["Oat"] }] })).toBeNull();
  });
});
