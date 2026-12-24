// Made-up launches for Products › Launches in the admin fixture. Nothing here reaches a server.
import type { ComingLaunch, launchesApi, LaunchPerson, OneLaunch } from "../app/admin/launches/launchesApi";
import { suggestedLocal } from "../app/admin/launches/launchDates";
import { torontoLocalToIso } from "../app/features/site/shopTime";
import type { EarlyChoice } from "../app/admin/launches/earlyWords";
import { BUSY_PRODUCTS } from "./busyShop";

const DAY = 86400000;
const NAMES = ["Ruth Hale", "Maya Lind", "Sam Ito", "Ann Leduc", "Priya Shah", "Tom Okafor", "Jo Park", ""];
const ahead = (days: number) => torontoLocalToIso(suggestedLocal(Date.now() + (days - 21) * DAY)) || "";
const LONG = "Hand-thrown stoneware serving platter with a tenmoku glaze";

export function sampleLaunches(kind: string): Partial<typeof launchesApi> {
  const product = (key: string, title = "") => { const p: any = BUSY_PRODUCTS.find((b: any) => b.id === key) || BUSY_PRODUCTS[0]; return { id: `launch-${key}`, title: title || p.title, slug: p.slug || p.id, photo: String(p.photos[0]?.url || "") }; };
  let upcoming: ComingLaunch[] = kind === "none" ? [] : kind === "one" ? [{ ...product("plates"), launchAt: ahead(22), waiting: 0, early: null }] : [
    { ...product("plates"), launchAt: ahead(22), waiting: 214, early: kind === "off" ? null : { who: "best" as const, people: 45, at: ahead(21) } },
    { ...product("bowls", kind === "long" ? LONG : ""), launchAt: ahead(50), waiting: 58, early: null },
    { ...product("candle"), launchAt: "", waiting: 23, early: null },
  ];
  const past = kind === "none" || kind === "one" ? [] : [
    { ...product("mug"), launchedAt: ahead(-20), waited: 186, firstDay: 3192 },
    { ...product("stool"), launchedAt: ahead(-48), waited: 97, firstDay: 1904 },
  ];
  const weeks = (of: number[]) => of.map((n, i) => ({ from: new Date(Date.now() - (4 - i) * 7 * DAY).toISOString(), n }));
  const people = (n: number): LaunchPerson[] => Array.from({ length: n }, (_, i) => {
    const name = NAMES[i % NAMES.length];
    return { email: `${(name || "reader").toLowerCase().replace(/ /g, ".")}.${i}@example.com`, name, best: i % 4 === 1, joinedAt: new Date(Date.now() - (i < 2 ? 0 : i < 4 ? 1 : 2 + i / 9) * DAY).toISOString() };
  });
  const REACH = { best: [38, 7], list: [214, 0], first: [50, 0], group: [12, 3] };
  const reach = (who: EarlyChoice["who"], first: number) => { const [mailed, others] = REACH[who]; return { mailed: who === "first" ? first : mailed, others, names: ["Maya Lind", "Priya Shah", "Tom Okafor", "Jo Park", "Ann Leduc"] }; };
  let choice: EarlyChoice = { on: true, who: "best", groupId: "", first: 50, minutes: 1440, keep: 20, max: 2 };
  const one = async (id: string): Promise<OneLaunch> => {
    const soon = upcoming.find((l) => l.id === id), gone = past.find((l) => l.id === id), l = (soon || gone)!;
    const list = people(soon ? soon.waiting : gone!.waited);
    return { ...l, upcoming: !!soon, launchAt: soon?.launchAt || "", launchedAt: gone?.launchedAt || "", waiting: list.length, newest: list.slice(0, 4), people: list, weeks: weeks(soon && list.length ? [18, 39, 61, 96] : [0, 0, 0, 0]),
      early: soon ? { ...choice, on: !!soon.early, opened: false, pieces: 60, groups: [{ id: "g1", name: "Bought at the winter market" }], reach: reach(choice.who, choice.first) } : null,
      results: soon ? null : kind === "quiet" ? { over: false, money: 0, pieces: 0, orders: 0, left: null, early: null, list: { of: 0, people: 0, money: 0 }, others: { people: 0, money: 0 }, hours: new Array(12).fill(0), waiting: 0 }
        : { over: true, money: 3192, pieces: 84, orders: 64, left: 36, early: { who: "best", first: 0, of: 38, people: 14, money: 722 }, list: { of: 186, people: 41, money: 2090 }, others: { people: 9, money: 380 }, hours: [22, 9, 6, 5, 3, 2, 2, 1, 1, 1, 0, 1], waiting: 145 } };
  };
  const change = async (id: string, patch: { launchAt: string }) => { upcoming = upcoming.map((l) => (l.id === id ? { ...l, ...patch } : l)); };
  return {
    list: async () => { if (kind === "error") throw new Error("offline"); return { upcoming, past, weeks: weeks(kind === "one" ? [0, 0, 0, 0] : [31, 52, 84, 128]) }; },
    one,
    plan: async (id, title, launchAt) => { upcoming = [...upcoming, { ...product("jumper", title), id, launchAt, waiting: 0, early: null }]; },
    early: async (id, _title, next) => { choice = next; upcoming = upcoming.map((l) => (l.id === id ? { ...l, early: next.on ? { who: next.who, people: 45, at: new Date(Date.parse(l.launchAt) - next.minutes * 60000).toISOString() } : null } : l)); },
    who: async (_id, next) => reach(next.who, next.first),
    setDate: (id, _title, launchAt) => change(id, { launchAt }),
    sellNow: async (id) => { upcoming = upcoming.filter((l) => l.id !== id); },
    callOff: async (id) => { upcoming = upcoming.filter((l) => l.id !== id); },
  };
}
