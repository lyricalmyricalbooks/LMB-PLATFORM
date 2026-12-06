import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AccountLoyaltyHub } from "./AccountLoyaltyHub";

describe("AccountLoyaltyHub", () => {
  it("renders loyalty points progress, store credit balance, and referral code", () => {
    const html = renderToStaticMarkup(
      <AccountLoyaltyHub
        design={{}}
        email="reader@example.com"
        origin="https://press.example"
        pointsBalance={75}
        creditCents={1450}
        loyaltySettings={{ on: true, rewardPoints: 100 }}
        referralsEnabled={true}
      />,
    );
    expect(html).toContain('data-testid="account-loyalty-hub"');
    expect(html).toContain("75");
    expect(html).toContain("$14.50");
    expect(html).toContain("REF-");
  });

  it("renders nothing when disabled with zero balances and no referral", () => {
    const html = renderToStaticMarkup(
      <AccountLoyaltyHub
        design={{}}
        email=""
        pointsBalance={0}
        creditCents={0}
        loyaltySettings={{ on: false }}
        referralsEnabled={false}
      />,
    );
    expect(html).toBe("");
  });
});
