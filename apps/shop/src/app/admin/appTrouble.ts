// Apps that have stopped, or have orders they never got, for the alerts every admin page carries (adminAlerts.ts
// `appAlert`). Before this an owner only found out by opening Settings › Apps. Asked for once when the admin opens and
// then at most once an hour, and only again in a shop that has an app connected, so it adds nothing to a shop's costs.
import { appsApi, type AppConnection } from "./appActivity";

/** One app that needs the owner: it stopped, or it works and some orders didn't go. */
export type AppInTrouble = { id: string; name: string; why: "stopped" | "left"; problem: string; left: number };
const HOUR = 60 * 60_000;

/** Which connections need the owner, stopped ones first. `nameOf` gives an app's own name. */
export function troubleIn(connections: Record<string, AppConnection>, nameOf: (id: string) => string | undefined): AppInTrouble[] {
  return Object.entries(connections).flatMap(([id, c]): AppInTrouble[] => {
    const name = nameOf(id);
    if (!name || (c.state !== "fix" && !c.failed)) return [];
    const left = (c.failed ?? 0) + (c.state === "fix" ? c.waiting ?? 0 : 0);
    return [{ id, name, why: c.state === "fix" ? "stopped" : "left", problem: c.problem ?? "", left }];
  }).sort((a, b) => Number(b.why === "stopped") - Number(a.why === "stopped") || a.name.localeCompare(b.name));
}

/** Reads it when it's due; between reads, and when a read fails, answers what the last one found. */
export function createAppTrouble({ connections = () => appsApi.connections(), now = () => Date.now() } = {}) {
  let last: { at: number; any: boolean; found: AppInTrouble[] } | null = null;
  return {
    async read({ again = false } = {}): Promise<AppInTrouble[]> {
      if (last && !again && (!last.any || now() - last.at < HOUR)) return last.found;
      let all: Record<string, AppConnection>;
      try { all = await connections(); } catch { last = { at: now(), any: true, found: last?.found ?? [] }; return last.found; }
      const on = Object.values(all).some((c) => c.state !== "off");
      const inTrouble = Object.values(all).some((c) => c.state === "fix" || c.failed);
      // The app names live with the store's pages, fetched only when there is something to say.
      const found = inTrouble ? await import("./apps/catalog").then(({ appEntry }) => troubleIn(all, (id) => appEntry(id)?.name)) : [];
      last = { at: now(), any: on, found };
      return found;
    },
  };
}
