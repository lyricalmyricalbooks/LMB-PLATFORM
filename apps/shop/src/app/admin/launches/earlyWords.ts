// Early access in words (pure, tested): the choices offered, and how far ahead it opens.
export type EarlyWho = "best" | "list" | "first" | "group";
export type EarlyReach = { mailed: number; others: number; names: string[] };
/** What the owner chose for one launch, as the page edits it. */
export type EarlyChoice = { on: boolean; who: EarlyWho; groupId: string; first: number; minutes: number; keep: number; max: number };
/** The choice as saved, with who it lets in and the pieces there are (null when the shop doesn't count them). */
export type EarlySaved = EarlyChoice & { opened: boolean; pieces: number | null; groups: { id: string; name: string }[]; reach: EarlyReach };

export const HOUR = 60, DAY = 1440;
export const LEADS = [HOUR, DAY, 2 * DAY];
/** "1 hour", "2 days", "36 hours" */
export function leadWords(minutes: number): string {
  const [n, unit] = minutes % DAY === 0 ? [minutes / DAY, "day"] : minutes % HOUR === 0 ? [minutes / HOUR, "hour"] : [minutes, "minute"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}
/** "the day before", "2 days before" */
export const beforeWords = (minutes: number) => (minutes === DAY ? "the day before" : `${leadWords(minutes)} before`);

/** Easy amounts to keep back: about a sixth, a third and a half of the pieces. */
export function keepChoices(pieces: number): number[] {
  const round = (n: number) => (n >= 20 ? Math.round(n / 5) * 5 : Math.round(n));
  return [...new Set([pieces / 6, pieces / 3, pieces / 2].map(round))].filter((n) => n > 0 && n < pieces);
}
export const MOST = [1, 2, 5];
export const mostWords = (max: number) => (max === 0 ? "any number" : max === 1 ? "1" : `up to ${max}`);

/** "38 best customers", "the first 50 to join", "214 people from the list" */
export function whoWords(who: EarlyWho, people: number): string {
  const n = people.toLocaleString("en-US"), one = people === 1;
  if (who === "best") return `${n} best customer${one ? "" : "s"}`;
  if (who === "first") return one ? "The first person to join" : `The first ${n} to join`;
  if (who === "list") return `${n} ${one ? "person" : "people"} from the list`;
  return `${n} ${one ? "person" : "people"}`;
}

/** What happens to the people chosen, under the sentence. */
export function reachWords({ mailed, others }: EarlyReach, mailOn: boolean): string {
  const all = mailed + others;
  if (!all) return "Nobody fits yet. Whoever does when it opens gets in.";
  if (!mailOn) return `The email is switched off, so ${all === 1 ? "they get" : "they all get"} in by signing in on your website.`;
  if (!mailed) return `can't be emailed, so ${others === 1 ? "this person gets" : "they get"} in by signing in on your website.`;
  const more = others ? ` ${others.toLocaleString("en-US")} more can't be emailed, so they get in by signing in on your website.` : "";
  return `${mailed === 1 ? "gets" : "get"} an email with their own link.${more}`;
}

/** Why this can't be saved as it stands, or "". */
export function choiceProblem(c: EarlyChoice, pieces: number | null): string {
  if (!c.on) return "";
  if (!(c.minutes > 0)) return "Say how early it opens.";
  if (c.who === "first" && !(c.first > 0)) return "Say how many people get in.";
  if (pieces !== null && pieces > 0 && c.keep >= pieces) return "Keeping them all back leaves nothing to buy early.";
  return "";
}
export const sameChoice = (a: EarlyChoice, b: EarlyChoice) => (["on", "who", "groupId", "first", "minutes", "keep", "max"] as const).every((k) => a[k] === b[k]);
