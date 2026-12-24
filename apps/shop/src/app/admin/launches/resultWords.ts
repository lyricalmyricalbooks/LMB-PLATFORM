// How a launch went, in words (pure, tested).
import { whoWords } from "./earlyWords";
import { clockWords } from "./launchDates";
import type { LaunchResults } from "./launchesApi";

const HOUR = 3600000;
const n = (v: number) => v.toLocaleString("en-US");
const orders = (v: number) => `${n(v)} ${v === 1 ? "order" : "orders"}`;
/** "$3,192", "$12.50" */
export const takingsWords = (money: number, sign: string) => `${sign}${money.toLocaleString("en-US", Number.isInteger(money) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "84 sold in 64 orders. 36 are left." */
export function soldLine({ pieces, orders: count, left, over }: LaunchResults): string {
  const sold = count ? `${n(pieces)} sold in ${orders(count)}.` : over ? "Nobody bought on the first day." : "No orders yet. They show here as they come in.";
  return left === null ? sold : `${sold} ${left === 0 ? "None are left." : left === 1 ? "1 is left." : `${n(left)} are left.`}`;
}

/** Who bought by the end of the first day; early access only when there was some, the list only when there was one. */
export function buyerRows({ early, list, others }: LaunchResults) {
  return [
    ...(early ? [{ tone: "lilac", name: "Early access", of: early.of ? `${n(early.people)} of ${whoWords(early.who, early.of).replace(/^The/, "the")}` : "before everyone else", people: early.people, money: early.money }] : []),
    ...(list.of ? [{ tone: "mint", name: "The list", of: `${n(list.people)} of ${n(list.of)} ${list.of === 1 ? "person" : "people"} waiting`, people: list.people, money: list.money }] : []),
    { tone: "sky", name: early || list.of ? "Everyone else" : "Everyone", of: "found it on your website", people: others.people, money: others.money },
  ];
}

/** One bar an hour from the moment it opened to everyone. */
export function hourBars(hours: number[], launchedAt: string) {
  const start = Date.parse(launchedAt), best = Math.max(...hours), at = (i: number) => clockWords(new Date(start + i * HOUR).toISOString());
  const top = best > 0 ? hours.indexOf(best) : -1;
  return hours.map((value, i) => ({
    key: String(i), value, tip: `From ${at(i)}: ${orders(value)}`, axis: i === 0 || i === hours.length - 1 ? at(i) : "",
    label: i === top ? `${orders(value)} ${i === 0 ? "in the first hour" : `from ${at(i)}`}` : undefined, strong: i === top,
  }));
}
