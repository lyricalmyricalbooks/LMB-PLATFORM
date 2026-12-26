/**
 * What an edit changed in a settings record of named parts ({ welcome_offer: { subject, … }, brand: { … } }): only the
 * fields that differ, and where they sit, so a save leaves alone everything another page or window has changed since.
 * A field that went is marked with `gone`.
 */
export function changedFields(was: Record<string, any>, next: Record<string, any>, gone: unknown): { data: Record<string, any>; paths: string[] } {
  const data: Record<string, any> = {}, paths: string[] = [];
  const isPart = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
  for (const part of new Set([...Object.keys(was), ...Object.keys(next)])) {
    if (sameField(was[part], next[part])) continue;
    if (!isPart(next[part])) { data[part] = next[part] === undefined ? gone : next[part]; paths.push(part); continue; }
    const before = isPart(was[part]) ? was[part] : {}, after = next[part];
    for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (sameField(before[field], after[field])) continue;
      (data[part] ||= {})[field] = after[field] === undefined ? gone : after[field];
      paths.push(`${part}.${field}`);
    }
  }
  return { data, paths };
}

/** Keys in any order: the database gives them back in its own. */
const steady = (v: any): any => (Array.isArray(v) ? v.map(steady) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, steady(v[k])])) : v);
const sameField = (a: unknown, b: unknown) => JSON.stringify(steady(a)) === JSON.stringify(steady(b));
