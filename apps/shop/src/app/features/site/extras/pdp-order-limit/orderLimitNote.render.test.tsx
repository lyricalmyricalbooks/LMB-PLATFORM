import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import OrderLimitNote from "./OrderLimitNote";

describe("limit per order note", () => {
  it("says the limit, and that the bag is full", () => {
    expect(renderToStaticMarkup(<OrderLimitNote design={{}} limit={2} reached={false} />)).toContain("Limit 2 per order");
    expect(renderToStaticMarkup(<OrderLimitNote design={{}} limit={2} reached />)).toContain("the most is in your bag");
  });
  it("shows nothing without a limit or with blank words", () => {
    expect(renderToStaticMarkup(<OrderLimitNote design={{}} limit={null} reached={false} />)).toBe("");
    expect(renderToStaticMarkup(<OrderLimitNote design={{ copy: { pdpOrderLimit: " " } }} limit={3} reached={false} />)).toBe("");
  });
});
