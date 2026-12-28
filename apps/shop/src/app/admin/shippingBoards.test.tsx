import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CarrierBoard, localChoices, ReturnsBoard } from "./shippingBoards";

const config = (enabled: boolean) => ({ enabled, pickupLocations: [{ enabled: true, name: "Studio" }, { enabled: false, name: "Barn" }], deliveryZones: [{ enabled: true, name: " " }] }) as any;

describe("shipping boards", () => {
  it("lists only what a shopper can pick today", () => {
    expect(localChoices(config(true))).toEqual({ pickups: ["Studio"], zones: ["Delivery"] });
    expect(localChoices(config(false))).toEqual({ pickups: [], zones: [] });
  });
  it("says where returns and carriers stand", () => {
    const returns = (on: boolean, windowDays: number) => renderToStaticMarkup(<ReturnsBoard on={on} windowDays={windowDays} disabled={false} onToggle={() => {}} />);
    expect(returns(true, 1)).toContain("Open for 1 day<");
    expect(returns(true, 0)).toContain("Returns are on");
    expect(returns(false, 30)).toContain("Returns are off");
    expect(renderToStaticMarkup(<CarrierBoard connected={false} />)).toContain("Connect your own Shippo account");
    expect(renderToStaticMarkup(<CarrierBoard connected />)).toContain("Shippo is connected");
  });
});
