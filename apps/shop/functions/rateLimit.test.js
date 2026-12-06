import { test, expect } from "vitest";
import { createRequire } from "node:module";
const { clientIpOf, ipKey, hitLimit } = createRequire(import.meta.url)("./rateLimit");
const req = xff => ({ headers: { "x-forwarded-for": xff } });

test("a client-typed X-Forwarded-For can't choose the rate-limit key", () => {
  expect(clientIpOf(req("1.2.3.4, 203.0.113.9"))).toBe("203.0.113.9");
  expect(clientIpOf(req("9.9.9.9, 203.0.113.9"))).toBe("203.0.113.9");
});
test("Google load balancer and private hops are skipped", () => {
  expect(clientIpOf(req("203.0.113.9, 35.191.4.2"))).toBe("203.0.113.9");
  expect(clientIpOf(req("203.0.113.9, 10.0.0.1"))).toBe("203.0.113.9");
  expect(clientIpOf(req("203.0.113.9"))).toBe("203.0.113.9");
});

test("#44 IPv6 clients are limited by their /64; IPv4 and mapped addresses by themselves", () => {
  expect(ipKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe(ipKey("2001:0db8:0001:0002::1"));
  expect(ipKey("2001:db8:1:3::1")).not.toBe(ipKey("2001:db8:1:2::1"));
  expect(ipKey("203.0.113.9")).toBe("203.0.113.9");
  expect(ipKey("::ffff:203.0.113.9")).toBe("203.0.113.9");
  expect(ipKey("unknown")).toBe("unknown");
});

test("hitLimit absorbs single-instance bursts and does not fail open on contention past max", async () => {
  let txCalls = 0;
  const contendedDb = {
    collection: () => ({ doc: () => ({}) }),
    async runTransaction() {
      txCalls += 1;
      const err = new Error("10 ABORTED: too much contention");
      err.code = 10;
      throw err;
    },
  };
  const opts = { max: 2, windowMs: 60_000 };
  const r = req("198.51.100.42");
  expect(await hitLimit(contendedDb, "burst_test", r, opts)).toBe(true);
  expect(await hitLimit(contendedDb, "burst_test", r, opts)).toBe(true);
  // 3rd call hits local burst cap without even invoking Firestore transaction.
  expect(await hitLimit(contendedDb, "burst_test", r, opts)).toBe(false);
  expect(txCalls).toBe(2);
});
