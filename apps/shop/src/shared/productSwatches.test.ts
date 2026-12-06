import { describe, expect, it } from "vitest";
import { extractCardSwatches, isSwatchOptionName, ownSwatch, swatchColorFor, swatchFor, swatchOptionOf, withSwatch } from "./productSwatches";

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

describe("the owner's own dots (sizes and colours plan step 4)", () => {
  const tee = {
    options: [{ name: "Size", values: ["S"] }, { name: "Colour", values: ["Fog", "Rust", "Tartan"] }],
    variants: [],
    swatches: { Colour: { Fog: { color: "#A0B0C0" }, Tartan: { image: "https://x.example/tartan.jpg", color: "#111111" }, Rust: { color: "red" } } },
  };
  it("uses the owner's colour or fabric photo first, then a guess from the name", () => {
    expect(swatchOptionOf(tee)?.name).toBe("Colour");
    expect(ownSwatch(tee, "Colour", "Fog")).toEqual({ color: "#a0b0c0" });
    expect(ownSwatch(tee, "Colour", "Tartan")).toEqual({ image: "https://x.example/tartan.jpg" });
    // Not a colour code: the name's guess stands.
    expect(ownSwatch(tee, "Colour", "Rust")).toBeNull();
    expect(swatchFor(tee, "Colour", "Rust")).toEqual({ color: swatchColorFor("Rust") });
    expect(swatchFor({ ...tee, swatches: {} }, "Colour", "Fog")).toBeNull();
  });
  it("puts owner dots on cards, including names no guess knows", () => {
    expect(extractCardSwatches(tee)?.values).toEqual([
      { label: "Fog", color: "#a0b0c0" },
      { label: "Rust", color: swatchColorFor("Rust") },
      { label: "Tartan", image: "https://x.example/tartan.jpg" },
    ]);
  });
  it("saves and clears one dot without touching the others", () => {
    const one = withSwatch(undefined, "Colour", "Fog", { color: "#aabbcc" });
    expect(one).toEqual({ Colour: { Fog: { color: "#aabbcc" } } });
    const two = withSwatch(one, "Colour", "Rust", { image: "https://x.example/r.jpg", color: "#000000" });
    expect(two.Colour.Rust).toEqual({ image: "https://x.example/r.jpg" });
    expect(withSwatch(withSwatch(two, "Colour", "Rust", null), "Colour", "Fog", null)).toEqual({});
    expect(isSwatchOptionName("Pattern")).toBe(true);
  });
});
