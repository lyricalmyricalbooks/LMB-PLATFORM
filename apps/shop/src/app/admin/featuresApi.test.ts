// What the control room switched off leaves the menu, except a page that still has something running on it.
import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/firebase", () => ({ db: {} }));
const { NONE_RUNNING, RUNNING_ADS, readAdminFeatures } = await import("./featuresApi");

describe("readAdminFeatures", () => {
  it("hides Ads when it is off, and keeps the page with its line while an ad runs", () => {
    const off = readAdminFeatures({ off: ["ads"], kept: [] }, NONE_RUNNING);
    expect([off.hidden.has("ads"), off.paused.has("ads")]).toEqual([true, false]);
    const running = readAdminFeatures({ off: ["ads"], kept: [] }, RUNNING_ADS);
    expect([running.off, running.hidden.has("ads"), running.paused.has("ads")]).toEqual([["ads"], false, true]);
  });
  it("changes nothing while Ads is on", () => {
    const on = readAdminFeatures({}, RUNNING_ADS);
    expect([on.off, on.hidden.size, on.paused.size]).toEqual([[], 0, 0]);
  });
});
