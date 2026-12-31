import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeLiveQueue, NEED, type Turn } from "./liveQueue";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const log: string[] = [];
const turn = (name: string): Turn => ({ need: NEED.gone, wake: () => log.push(`+${name}`), sleep: () => log.push(`-${name}`) });
const said = () => log.splice(0).join(" ");

describe("which sample shops are awake", () => {
  it("starts one at a time, computers before phones", () => {
    const q = makeLiveQueue(4), [a, b, c] = ["a", "phone", "c"].map(turn);
    q.want(a, NEED.computer); q.want(b, NEED.phone); q.want(c, NEED.computer);
    expect(said()).toBe("+a");
    q.done(a);
    expect(said()).toBe("+c");
    q.done(c);
    expect(said()).toBe("+phone");
  });
  it("never puts one in sight to sleep for another in sight, and makes room from what is out of sight", () => {
    const q = makeLiveQueue(2), [a, b, c] = ["a", "b", "c"].map(turn);
    for (const t of [a, b, c]) { q.want(t, NEED.computer); q.done(t); }
    expect(said()).toBe("+a +b");
    q.want(a, NEED.gone);
    expect(said()).toBe("-a +c");
  });
  it("the card under the pointer goes first and takes a phone's place", () => {
    const q = makeLiveQueue(2), [a, b, c] = ["a", "phone", "c"].map(turn);
    q.want(a, NEED.computer); q.done(a); q.want(b, NEED.phone); q.done(b); said();
    q.want(c, NEED.pointed);
    expect(said()).toBe("-phone +c");
  });
  it("one that never draws, or leaves while it starts, holds nobody up", () => {
    const q = makeLiveQueue(4, 1000), [a, b, c] = ["a", "b", "c"].map(turn);
    q.want(a, NEED.computer); q.want(b, NEED.computer); q.want(c, NEED.computer);
    vi.advanceTimersByTime(1000);
    expect(said()).toBe("+a +b");
    q.leave(b);
    expect(said()).toBe("+c");
  });
  it("one scrolled past before its turn is not started", () => {
    const q = makeLiveQueue(4), [a, b] = ["a", "b"].map(turn);
    q.want(a, NEED.computer); q.want(b, NEED.computer); q.want(b, NEED.gone); q.done(a);
    expect(said()).toBe("+a");
  });
});
