// Made-up launches for Products › Launches in the admin fixture. Nothing here reaches a server.
import type { launchesApi, LaunchPerson, OneLaunch } from "../app/admin/launches/launchesApi";
import { suggestedLocal } from "../app/admin/launches/launchDates";
import { torontoLocalToIso } from "../app/features/site/shopTime";
import { BUSY_PRODUCTS } from "./busyShop";

const DAY = 86400000;
const NAMES = ["Ruth Hale", "Maya Lind", "Sam Ito", "Ann Leduc", "Priya Shah", "Tom Okafor", "Jo Park", ""];
const ahead = (days: number) => torontoLocalToIso(suggestedLocal(Date.now() + (days - 21) * DAY)) || "";
const LONG = "Hand-thrown stoneware serving platter with a tenmoku glaze";

export function sampleLaunches(kind: string): Partial<typeof launchesApi> {
  const product = (key: string, title = "") => { const p: any = BUSY_PRODUCTS.find((b: any) => b.id === key) || BUSY_PRODUCTS[0]; return { id: `launch-${key}`, title: title || p.title, slug: p.slug || p.id, photo: String(p.photos[0]?.url || "") }; };
  let upcoming = kind === "none" ? [] : kind === "one" ? [{ ...product("plates"), launchAt: ahead(22), waiting: 0 }] : [
    { ...product("plates"), launchAt: ahead(22), waiting: 214 },
    { ...product("bowls", kind === "long" ? LONG : ""), launchAt: ahead(50), waiting: 58 },
    { ...product("candle"), launchAt: "", waiting: 23 },
  ];
  const past = kind === "none" || kind === "one" ? [] : [
    { ...product("mug"), launchedAt: ahead(-20), waited: 186 },
    { ...product("stool"), launchedAt: ahead(-48), waited: 97 },
  ];
  const weeks = (of: number[]) => of.map((n, i) => ({ from: new Date(Date.now() - (4 - i) * 7 * DAY).toISOString(), n }));
  const people = (n: number): LaunchPerson[] => Array.from({ length: n }, (_, i) => {
    const name = NAMES[i % NAMES.length];
    return { email: `${(name || "reader").toLowerCase().replace(/ /g, ".")}.${i}@example.com`, name, best: i % 4 === 1, joinedAt: new Date(Date.now() - (i < 2 ? 0 : i < 4 ? 1 : 2 + i / 9) * DAY).toISOString() };
  });
  const one = async (id: string): Promise<OneLaunch> => {
    const soon = upcoming.find((l) => l.id === id), gone = past.find((l) => l.id === id), l = (soon || gone)!;
    const list = people(soon ? soon.waiting : gone!.waited);
    return { ...l, upcoming: !!soon, launchAt: soon?.launchAt || "", launchedAt: gone?.launchedAt || "", waiting: list.length, newest: list.slice(0, 4), people: list, weeks: weeks(soon && list.length ? [18, 39, 61, 96] : [0, 0, 0, 0]) };
  };
  const change = async (id: string, patch: { launchAt: string }) => { upcoming = upcoming.map((l) => (l.id === id ? { ...l, ...patch } : l)); };
  return {
    list: async () => { if (kind === "error") throw new Error("offline"); return { upcoming, past, weeks: weeks(kind === "one" ? [0, 0, 0, 0] : [31, 52, 84, 128]) }; },
    one,
    plan: async (id, title, launchAt) => { upcoming = [...upcoming, { ...product("jumper", title), id, launchAt, waiting: 0 }]; },
    setDate: (id, _title, launchAt) => change(id, { launchAt }),
    sellNow: async (id) => { upcoming = upcoming.filter((l) => l.id !== id); },
    callOff: async (id) => { upcoming = upcoming.filter((l) => l.id !== id); },
  };
}
