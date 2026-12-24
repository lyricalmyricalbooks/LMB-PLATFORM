// Made-up points for Customers › Points in the admin fixture. Nothing here reaches a server.
import { cleanLoyalty } from "../shared/loyalty";
import type { PointsPerson, pointsApi } from "../app/admin/points/pointsApi";

const inDays = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA");
const PEOPLE: Array<[string, number, number]> = [["Priscilla Okoro", 84, 3], ["Marcus Bell", 81, 5], ["Ada Moreau", 76, 2], ["Kit Alder", 62, 4], ["Harbour Goods", 40, 1], ["Hana Ito", 38, 2], ["Tom Wells", 22, 1], ["Dee Walsh", 9, 1]];

export function samplePoints(kind: string): Partial<typeof pointsApi> {
  const people: PointsPerson[] = kind === "none" ? [] : PEOPLE.map(([name, points, buys]) => ({ name, points, buys, email: `${name.toLowerCase().replace(/ /g, ".")}@example.com` }));
  let settings = cleanLoyalty({ on: true, bonusWeeks: kind === "none" ? [] : [{ from: inDays(13), to: inDays(19), times: 2 }] });
  return {
    look: async () => { if (kind === "error") throw new Error("offline"); return { settings, people, withPoints: kind === "none" ? 0 : 38, near: kind === "none" ? 0 : 6, birthdays: kind === "none" ? 0 : 14, rewards: kind === "none" ? { sent: 0, used: 0, spentMinor: 0 } : { sent: 14, used: 9, spentMinor: 61240 } }; },
    find: async (text) => (text.toLowerCase().startsWith("zoe") ? [{ name: "Zoe Frank", email: "zoe.frank@example.com", points: 4, buys: 1 }] : []),
    save: async (next) => (settings = cleanLoyalty(next)),
  };
}
