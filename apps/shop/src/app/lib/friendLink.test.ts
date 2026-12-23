import { beforeEach, describe, expect, it } from "vitest";
import { friendCode, rememberFriendLink } from "./friendLink";

const DAY = 24 * 60 * 60 * 1000;

describe("a friend's share link", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    (globalThis as any).window = { location: { search: "" }, localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) } };
  });

  it("keeps its code for 30 days", () => {
    expect(rememberFriendLink("?ref=ref-abc234", 0)).toBe(true);
    expect(friendCode(29 * DAY)).toBe("REF-ABC234");
    expect(friendCode(31 * DAY)).toBe("");
  });

  it("leaves other ref words alone", () => {
    expect(rememberFriendLink("?ref=instagram")).toBe(false);
    expect(friendCode()).toBe("");
  });
});
