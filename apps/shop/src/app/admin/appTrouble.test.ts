import { describe, expect, it, vi } from "vitest";
vi.mock("../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));
const { createAppTrouble, troubleIn } = await import("./appTrouble");
const { alertRoute, alertSignature, appAlert } = await import("./adminAlerts");
const { hashForRoute } = await import("./adminRoute");

const names: Record<string, string> = { discord: "Discord", stallion: "Stallion Express", slack: "Slack" };
const found = (connections: any) => troubleIn(connections, (id) => names[id]);

describe("the alert about an app", () => {
  it("names one that stopped, with the reason and what waits, and opens its page", () => {
    const a = appAlert(found({ stallion: { state: "fix", problem: "Stallion didn't accept the token.", failed: 1, waiting: 2 }, slack: { state: "working" } }))!;
    expect(a).toMatchObject({ title: "Stallion Express has stopped", detail: "Stallion didn't accept the token. 3 orders are still to go.", action: "apps" });
    expect(hashForRoute({ tab: "settings", ...alertRoute(a)! } as any)).toBe("#settings/apps/stallion");
  });
  it("says how many orders didn't go when the app itself works", () => {
    expect(appAlert(found({ discord: { state: "working", failed: 2, waiting: 1 } }))!.title).toBe("2 orders didn't reach Discord");
    expect(appAlert(found({ discord: { state: "working", waiting: 1 } })), "a waiting order goes by itself").toBeNull();
  });
  it("puts several in one alert that opens the Connected list, and comes back when they change", () => {
    const a = appAlert(found({ discord: { state: "working", failed: 1 }, slack: { state: "fix", problem: "Gone." } }))!;
    expect(a).toMatchObject({ title: "2 apps need you", detail: "Slack, Discord. Each one's page says what to do." });
    expect(hashForRoute({ tab: "settings", ...alertRoute(a)! } as any)).toBe("#settings/apps/connected");
    expect(alertSignature(a)).not.toBe(alertSignature(appAlert(found({ discord: { state: "working", failed: 2 }, slack: { state: "fix" } }))!));
  });
});

describe("reading it", () => {
  it("asks once in a shop with no apps, hourly in one with some, and keeps the last answer when a read fails", async () => {
    let time = 0, asked = 0;
    let answer: any = { discord: { state: "off" } };
    const trouble = createAppTrouble({ now: () => time, connections: async () => { asked += 1; if (answer instanceof Error) throw answer; return answer; } });
    await trouble.read(); time += 9 * 3600e3; await trouble.read();
    expect(asked).toBe(1);
    answer = { discord: { state: "fix", problem: "Gone." } };
    expect((await trouble.read({ again: true }))[0].name).toBe("Discord");
    time += 1800e3; await trouble.read();
    expect(asked).toBe(2);
    answer = new Error("down");
    time += 3600e3;
    expect(await trouble.read()).toHaveLength(1);
    expect(asked).toBe(3);
  });
});
