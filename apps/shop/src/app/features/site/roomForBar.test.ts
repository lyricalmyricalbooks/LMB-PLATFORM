// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { roomForBar } from "./roomForBar";

const bar = (height: number) => Object.assign(document.createElement("div"), { getBoundingClientRect: () => ({ height }) as DOMRect });
afterEach(() => { document.body.style.paddingBottom = ""; });

describe("room for a bar fixed to the bottom of the screen", () => {
  it("makes the page longer while the bar shows, and puts it back", () => {
    document.body.style.paddingBottom = "4px";
    const gone = roomForBar(bar(74.5))!;
    expect(document.body.style.paddingBottom).toBe("75px");
    gone();
    expect(document.body.style.paddingBottom).toBe("4px");
  });
  it("fits the taller of two bars, and a hidden bar takes none", () => {
    const one = roomForBar(bar(60))!, two = roomForBar(bar(80))!, hidden = roomForBar(bar(0))!;
    expect(document.body.style.paddingBottom).toBe("80px");
    two();
    expect(document.body.style.paddingBottom).toBe("60px");
    one();
    expect(document.body.style.paddingBottom).toBe("");
    hidden();
  });
});
