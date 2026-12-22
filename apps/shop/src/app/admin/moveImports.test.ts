// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { planDiscounts, planPosts, safePostHtml } from "./moveImports";

describe("Move your shop: discount codes", () => {
  const csv = "Code,Type,Value,Status,Ends At,Usage Limit,Minimum Order\nsave10,percentage,10%,enabled,,5,25\nOLD,fixed_amount,5,expired,,,\nHAVE,fixed,3,enabled,,,\nFIVE,fixed_amount,-5.00,,2027-01-31,,\n";
  it("reads live codes and leaves out ended or existing ones", () => {
    const plan = planDiscounts(csv, ["have"], "2026-12-22");
    expect(plan.lines.map((l) => l.code)).toEqual(["SAVE10", "FIVE"]);
    expect(plan.lines[0].record).toMatchObject({ type: "percentage", value: 10, usageLimit: 5, minOrderAmount: 25 });
    expect(plan.lines[1].record).toMatchObject({ type: "fixed", value: 5, expiryDate: "2027-01-31" });
    expect(plan.skipped.map((s) => s.name)).toEqual(["OLD", "HAVE"]);
  });
  it("says so when the file is not a discount file", () => {
    expect(planDiscounts("Title,Price\nA,1\n", []).problem).toMatch(/Code column/);
  });
});

describe("Move your shop: blog posts", () => {
  it("reads a feed as drafts and skips addresses the shop has", () => {
    const feed = `<rss><channel><item><title>Hello</title><description>&lt;p>Hi&lt;/p></description></item><item><title>Taken</title><description>x</description></item></channel></rss>`;
    const plan = planPosts(feed, ["taken"]);
    expect(plan.lines.map((l) => l.slug)).toEqual(["hello"]);
    expect(plan.lines[0].data).toMatchObject({ status: "draft", body: "<p>Hi</p>" });
    expect(plan.skipped).toHaveLength(1);
  });
  it("reads JSON and spreadsheets", () => {
    expect(planPosts(JSON.stringify({ posts: [{ title: "A b", html: "<p>x</p>" }] }), []).lines[0].slug).toBe("a-b");
    expect(planPosts("Title,Body\nOne,Words\n", []).lines).toHaveLength(1);
    expect(planPosts("nothing here", []).problem).toBeTruthy();
  });
  it("drops anything that could run", () => {
    const out = safePostHtml(`<p onclick="x()">a<script>x()</script><a href="javascript:x()">b</a><img src="https://a.example/i.jpg" onerror="x()"></p>`);
    expect(out).not.toMatch(/script|onclick|onerror|javascript/);
    expect(out).toContain('src="https://a.example/i.jpg"');
  });
});
