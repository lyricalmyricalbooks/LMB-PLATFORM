import { describe, expect, it, vi } from "vitest";
vi.mock("./api", () => ({ adminApi: {} }));
import { friendMonth } from "./TellFriend";

describe("Tell a friend: this month", () => {
  it("counts paid orders that earned a reward, never test or refunded ones", () => {
    const o = (over = {}) => ({ total: 30.5, paymentStatus: "paid", referralReward: { minor: 500 }, ...over });
    expect(friendMonth([o(), o({ total: 20 }), o({ paymentStatus: "refunded" }), o({ sandboxPayment: true }), o({ referralReward: undefined })]))
      .toEqual({ customers: 2, sold: 50.5, given: 10 });
  });
});
