import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductOptionsEditor, addValues, moveValue, nameChoices, rowsToOptions, setForOption, splitValues, toggleSize } from "./ProductOptionsEditor";

const noop = () => {};

describe("product editor options (plan 10.2)", () => {
  it("tidies the choices", () => {
    expect(rowsToOptions([{ name: " Size ", values: ["S", "M", "", "m ", "L"] }, { name: "Colour", values: [] }])).toEqual([{ name: "Size", values: ["S", "M", "L"] }]);
  });
  it("shows nothing to change for a book with plain editions", () => {
    const html = renderToStaticMarkup(<ProductOptionsEditor form={{ variants: [{ id: "hc", name: "Hardcover" }] }} onApply={noop} onClear={noop} />);
    expect(html).toContain("No sizes or colours");
    expect(html).not.toContain("Make the editions");
  });
  it("lists a saved product's choices as tags with their combination count, and no make button", () => {
    const form = { options: [{ name: "Size", values: ["Tiny", "Huge"] }, { name: "Colour", values: ["Black", "White"] }] };
    const html = renderToStaticMarkup(<ProductOptionsEditor form={form} onApply={noop} onClear={noop} />);
    expect(html).toContain('class="be-oval"');
    expect(html).toContain("Remove Black");
    expect(html).toContain("4 combinations");
    expect(html).not.toContain("Update the editions");
    expect(html).toContain("Stop using sizes and colours");
  });
});

describe("typing choices as tags (sizes and colours plan step 1)", () => {
  it("adds typed or pasted choices once each, any case", () => {
    expect(splitValues(" Red, ,Blue ")).toEqual(["Red", "Blue"]);
    expect(addValues({ name: "Colour", values: ["Red"] }, "red, Blue, Green").values).toEqual(["Red", "Blue", "Green"]);
  });
  it("keeps a size list's order when adding", () => {
    expect(addValues({ name: "Size", values: ["S", "L"], set: "letters" }, "M").values).toEqual(["S", "M", "L"]);
  });
  it("moves a choice to another place and ignores moves off the ends", () => {
    const row = { name: "Colour", values: ["Red", "Blue", "Green"] };
    expect(moveValue(row, 2, 0).values).toEqual(["Green", "Red", "Blue"]);
    expect(moveValue(row, 0, -1)).toBe(row);
    expect(moveValue(row, 2, 3)).toBe(row);
  });
  it("offers the type's names first, the usual ones, and a saved name it doesn't know", () => {
    expect(nameChoices(["Scent"], "")).toEqual(["Scent", "Size", "Colour", "Material", "Style", "Finish"]);
    expect(nameChoices(["Colour"], "Wick")).toEqual(["Colour", "Size", "Material", "Style", "Finish", "Wick"]);
  });
});

describe("ready-made sizes in Options", () => {
  it("knows which size list a saved option came from", () => {
    expect(setForOption("Size", ["S", "M", "L"])?.id).toBe("letters");
    expect(setForOption("Ring size", ["5", "6.5"])?.id).toBe("rings");
    expect(setForOption("Size", ["Tiny", "M"])).toBeNull();
    expect(setForOption("Colour", ["S"])).toBeNull();
  });

  it("taps a size on in the list's order, and off again", () => {
    const row = { name: "Size", values: ["S", "L"], set: "letters" };
    expect(toggleSize(row, "M").values).toEqual(["S", "M", "L"]);
    expect(toggleSize(row, "XS").values).toEqual(["XS", "S", "L"]);
    expect(toggleSize(row, "L").values).toEqual(["S"]);
  });
});
