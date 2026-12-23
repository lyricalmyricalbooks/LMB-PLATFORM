import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AccountLoyaltyHub } from "./AccountLoyaltyHub";

describe("AccountLoyaltyHub", () => {
  it("renders loyalty points progress and store credit balance", () => {
    const html = renderToStaticMarkup(
      <AccountLoyaltyHub
        design={{}}
        pointsBalance={75}
        creditCents={1450}
        loyaltySettings={{ on: true, rewardPoints: 100 }}
      />,
    );
    expect(html).toContain('data-testid="account-loyalty-hub"');
    expect(html).toContain("75");
    expect(html).toContain("$14.50");
  });

  it("renders nothing when disabled with zero balances", () => {
    const html = renderToStaticMarkup(
      <AccountLoyaltyHub
        design={{}}
        pointsBalance={0}
        creditCents={0}
        loyaltySettings={{ on: false }}
      />,
    );
    expect(html).toBe("");
  });
});
