// "Try it first" in the designer (stage 12): starting and ending a half-and-half test. What each document holds, and how a
// shopper meets it, is at the top of features/site/tryout.ts.
import { addDoc, collection, deleteField, doc, getDoc, getDocs, limit, orderBy, query, runTransaction } from "firebase/firestore";
import { db, firestore } from "../../lib/firebase";
import { runningTryout } from "../features/site/tryout";
import { auditLog } from "./auditLog";
import type { TryoutCounts } from "./studio/tryoutAnswer";

export type Tryout = TryoutCounts & {
  id: string; name: string; startedAt: string; endedAt?: string;
  /** Running: half the shoppers see the new look. Over: something else went live meanwhile, which ended it. */
  state: "running" | "over" | "kept-new" | "kept-old";
};
export type TryoutApi = {
  list: () => Promise<Tryout[]>;
  /** The look the other half sees. */
  design: () => Promise<any>;
  start: (test: { name: string; design: any }) => Promise<void>;
  finish: (id: string, keep: "new" | "old") => Promise<void>;
};

const SETTINGS = () => doc(db, "settings", "website"), OTHER = () => doc(db, "settings", "tryout"), TEST = (id: string) => doc(db, "designTests", id);
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? null));
/** Changed on the live design outside Publish, so a design kept earlier never puts an old value back (functions/themeSchedule.js). */
const LIVE_ONLY = ["categories", "showUnderConstruction"];

export const tryoutApi: TryoutApi = {
  list: async () => {
    const [settings, tests] = await Promise.all([getDoc(SETTINGS()), getDocs(query(collection(db, "designTests"), orderBy("startedAt", "desc"), limit(20)))]);
    const running = runningTryout(settings.data());
    return tests.docs.map((d: any) => { const t = d.data(); return { ...t, id: d.id, state: t.status === "running" ? d.id === running ? "running" : "over" : t.status } as Tryout; });
  },
  design: async () => ((await getDoc(OTHER())).data() as any)?.design ?? null,
  start: async ({ name, design }) => {
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20), startedAt = new Date().toISOString();
    await runTransaction(firestore, async (tx: any) => {
      const live = (await tx.get(SETTINGS())).data() || {};
      if (runningTryout(live)) throw new Error("You are already trying something. End that first.");
      tx.set(OTHER(), { id, design: clone(design ?? {}) });
      tx.set(TEST(id), { name: name.trim().slice(0, 80) || "New look", status: "running", startedAt, seenA: 0, seenB: 0, boughtA: 0, boughtB: 0 });
      tx.set(SETTINGS(), { tryout: { id, base: live.designPublishedAt ?? null } }, { mergeFields: ["tryout"] });
    });
    void auditLog.record("settings", `Try it first: started “${name}”`);
  },
  finish: async (id, keep) => {
    const now = new Date().toISOString();
    let live: any = null;
    await runTransaction(firestore, async (tx: any) => {
      live = null;
      const settings = (await tx.get(SETTINGS())).data() || {}, other = (await tx.get(OTHER())).data() || {}, test = (await tx.get(TEST(id))).data();
      if (!test || test.status !== "running") throw new Error("This has already ended.");
      if (keep === "new") {
        if (runningTryout(settings) !== id || other.id !== id || !other.design) throw new Error("Something else went live meanwhile, so the new look can't be put on from here. Publish it instead.");
        live = { ...other.design };
        for (const key of LIVE_ONLY) { if (settings.design?.[key] === undefined) delete live[key]; else live[key] = settings.design[key]; }
        tx.set(SETTINGS(), { design: live, designPublishedAt: now, tryout: deleteField() }, { mergeFields: ["design", "designPublishedAt", "tryout"] });
      } else if (settings.tryout?.id === id) tx.set(SETTINGS(), { tryout: deleteField() }, { mergeFields: ["tryout"] });
      if (other.id === id) tx.delete(OTHER());
      tx.update(TEST(id), { status: keep === "new" ? "kept-new" : "kept-old", endedAt: now });
    });
    if (live) await addDoc(collection(db, "theme-versions"), { kind: "published", label: "Kept after trying it", createdAt: now, design: live }).catch(() => {});
    void auditLog.record("settings", `Try it first: ended, kept the ${keep} look`);
  },
};

/** Changes a planned look's times or name: one that hasn't started, or the end of a running one. */
export async function changeThemeSchedule(id: string, to: { name?: string; startAt?: string; endAt?: string | null }) {
  await runTransaction(firestore, async (tx: any) => {
    const ref = doc(db, "themeSchedule", id), entry = (await tx.get(ref)).data();
    if (!entry || (entry.status !== "scheduled" && entry.status !== "live")) throw new Error("It has already finished.");
    if (entry.status === "live" && to.startAt && to.startAt !== entry.startAt) throw new Error("It has already started, so only its end can change.");
    tx.update(ref, { ...(to.name !== undefined ? { name: to.name.trim().slice(0, 80) || entry.name } : {}), ...(to.startAt && entry.status === "scheduled" ? { startAt: to.startAt } : {}), ...(entry.kind === "campaign" && to.endAt ? { endAt: to.endAt } : {}) });
  });
}
/** A planned look's own design, and the one it gives way to when it ends (only while it runs). */
export async function scheduledDesign(id: string): Promise<{ design: any; back: any }> {
  const entry: any = (await getDoc(doc(db, "themeSchedule", id))).data() || {};
  return { design: entry.design ?? null, back: entry.revertDesign ?? null };
}
