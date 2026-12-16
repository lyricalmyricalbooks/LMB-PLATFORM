import { IMPORT_COLUMNS, type ImportField } from "./catalogImport";

type Matches = Record<string, ImportField>;
const allowed = new Set<string>(IMPORT_COLUMNS.map(c => c.field).filter(f => f !== "id"));
const own = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

// No filenames, headings or cell values in the draft. Include heading order so a parser change cannot
// silently move a saved choice to a different column. A different sheet or file starts fresh.
export async function fileKey(text: string, unknown: string[]) {
  const input = new TextEncoder().encode(JSON.stringify(unknown) + "\n" + text);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export function packMatches(unknown: string[], matches: Matches): string {
  const positions = unknown.flatMap((heading, index) => own(matches, heading) && matches[heading] ? [[index, matches[heading]]] : []);
  return JSON.stringify(positions);
}

export function unpackMatches(unknown: string[], used: ImportField[], value: string): Matches {
  const pairs: unknown = JSON.parse(value);
  if (!Array.isArray(pairs) || pairs.length > IMPORT_COLUMNS.length) throw new Error("Invalid matches");
  const taken = new Set(used);
  const result: Matches = Object.create(null);
  for (const pair of pairs) {
    if (!Array.isArray(pair) || pair.length !== 2) throw new Error("Invalid match");
    const [index, field] = pair;
    if (!Number.isSafeInteger(index) || index < 0 || index >= unknown.length || own(result, unknown[index])
      || !allowed.has(field) || taken.has(field)) throw new Error("Invalid column");
    taken.add(field);
    result[unknown[index]] = field;
  }
  return result;
}

export type MatchStore = {
  read: (key: string) => Promise<string | null>;
  save: (key: string, previous: string | null, next: string) => Promise<boolean>;
};

// Serialize rapid dropdown changes. A stale tab cannot replace another device's choices.
export function matchSession(store: MatchStore, key: string, initial: string | null) {
  let previous = initial;
  let pending = Promise.resolve(true);
  return (next: string) => {
    pending = pending.catch(() => true).then(async valid => {
      if (!valid) return false;
      const saved = await store.save(key, previous, next);
      if (saved) previous = next;
      return saved;
    });
    return pending;
  };
}
