import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChoiceDots, dotPreview } from "./ChoiceDots";

const tee = {
  options: [{ name: "Size", values: ["S"] }, { name: "Colour", values: ["Black", "Fog"] }],
  variants: [{ id: "a", options: { Size: "S", Colour: "Black" } }, { id: "b", options: { Size: "S", Colour: "Fog" } }],
  photos: [{ url: "https://x.example/1.jpg" }, { url: "https://x.example/2.jpg", choice: "Fog" }],
};

describe("colour dots (sizes and colours plan step 4)", () => {
  it("lists every colour with its dot, a colour picker and the product's photos", () => {
    const out = renderToStaticMarkup(<ChoiceDots form={tee} onChange={() => {}} />);
    expect(out).toContain("Colour dots");
    expect(out).toContain("Guessed from the name");
    expect(out).toContain("No dot yet");
    expect(out).toContain("One needs a dot.");
    expect(out.match(/type="color"/g)).toHaveLength(2);
    expect(out).toContain("Image 2 (Fog)");
  });
  it("shows nothing for a product without colours", () => {
    expect(renderToStaticMarkup(<ChoiceDots form={{ options: [{ name: "Size", values: ["S"] }], variants: [{ id: "a", options: { Size: "S" } }] }} onChange={() => {}} />)).toBe("");
  });
  it("previews the owner's pick over the guess", () => {
    expect(dotPreview({ ...tee, swatches: { Colour: { Black: { color: "#123456" } } } }, "Colour", "Black")).toEqual({ color: "#123456" });
    expect(dotPreview(tee, "Colour", "Fog")).toBeNull();
  });
});
