import { describe, expect, it } from "vitest";
import { EXTRA_FEATURES, extraChoice, extraOn } from "./extraFeatures";

describe("extra features", () => {
  it("are all off until the owner switches one on", () => {
    for (const { id } of EXTRA_FEATURES) for (const settings of [null, {}, { extras: {} }, { extras: { [id]: "yes" } }, { extras: { [id]: false } }]) expect(extraOn(settings, id)).toBe(false);
    expect(extraOn({ extras: { trade: true } }, "trade")).toBe(true);
    expect(extraOn({ extras: { trade: true } }, "repeats")).toBe(false);
  });
  it("tells a switch turned off from one never touched", () => {
    expect(extraChoice({ extras: { trade: false } }, "trade")).toBe(false);
    expect(extraChoice({}, "trade")).toBeNull();
  });
});
