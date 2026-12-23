// The helper works a page while the owner watches: it opens the page, finds the boxes, types what was asked for, and
// stops. The owner checks it and presses Save. A switch or tick box may work the moment it is touched, so those are
// pointed at and left to the owner. PageWorker.tsx shows how it is going; pageBoxes.ts holds what may be touched.
import { useSyncExternalStore } from "react";
import { askAi } from "../aiWriter";
import { boxesOn, doorsOn, pageRoot, readBox, saveButton, typeInto, valueFor, type Box, type BoxType, type Control } from "./pageBoxes";

export type Work = { page: string; words: string; people: boolean };
export type Filled = { label: string; type: BoxType; was: string; now: string; el: HTMLElement; /** Left for the owner to press. */ yours?: boolean };
export type WorkState = Work & { step: "opening" | "reading" | "filling" | "done" | "none" | "failed" | "back"; filled: Filled[]; missing: string; save: string; /** The page opened a window for it: the panel moves out of its way. */ beside?: boolean; problem?: string };

let state: WorkState | null = null, run = 0;
const listeners = new Set<() => void>();
const put = (next: WorkState | null) => { state = next; listeners.forEach((l) => l()); };
export const useWork = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
export const workNow = () => state;

export const pace = { settle: 350, tries: 24, between: 420 };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mark = (el: HTMLElement, how: "now" | "done" | "yours" | "") => { const at = el.closest<HTMLElement>("label") && (el as HTMLInputElement).type === "checkbox" ? el.closest<HTMLElement>("label")! : el; if (how) at.setAttribute("data-hp-fill", how); else at.removeAttribute("data-hp-fill"); };
export const clearMarks = () => document.querySelectorAll("[data-hp-fill]").forEach((el) => el.removeAttribute("data-hp-fill"));

/** The page once it has stopped changing: its boxes and buttons twice in a row the same. */
async function settled(people: boolean, live: () => boolean) {
  let before = "";
  for (let i = 0; i < pace.tries && live(); i++) {
    await wait(pace.settle);
    const root = pageRoot(), boxes = boxesOn(root, people), doors = doorsOn(root, people);
    const now = [...boxes, ...doors].map((x) => x.label).join("|");
    if (now && now === before) return { root, boxes, doors };
    before = now;
  }
  const root = pageRoot();
  return { root, boxes: boxesOn(root, people), doors: doorsOn(root, people) };
}

export async function workPage(work: Work): Promise<void> {
  const mine = ++run, live = () => run === mine;
  const say = (more: Partial<WorkState>) => { if (live()) put({ ...state!, ...more }); };
  clearMarks();
  put({ ...work, step: "opening", filled: [], missing: "", save: "Save" });
  try {
    for (let round = 0; round < 4 && live(); round++) {
      const { root, boxes, doors } = await settled(work.people, live);
      if (!live()) return;
      say({ step: "reading" });
      const plain = (b: Box) => ({ n: b.n, label: b.label, type: b.type, ...(b.options ? { options: b.options } : {}) });
      const answer = await askAi("pageFill", { page: work.page, words: work.words, today: new Date().toLocaleDateString("en-CA"), boxes: boxes.map(plain), doors: doors.map(({ n, label }) => ({ n, label })) });
      if (!live()) return;
      const fills = (answer.fills as { n: number; value: string }[]).flatMap((f) => {
        const box = boxes.find((b) => b.n === f.n), to = box && valueFor(box, f.value);
        return box && to ? [{ box, ...to }] : [];
      });
      const door = !fills.length && doors.find((d) => d.n === answer.press);
      if (door) { door.el.click(); continue; }
      const filled: Filled[] = [];
      for (const { box, value, shown } of fills) {
        if (!live()) return;
        const el = box.el, was = readBox(box);
        if (was === shown || !el.isConnected) continue;
        const yours = box.type === "switch";
        el.scrollIntoView?.({ block: "center", behavior: matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        mark(el, "now");
        filled.push({ label: box.label, type: box.type, was, now: shown, el, ...(yours ? { yours } : {}) });
        say({ step: "filling", filled: [...filled], beside: root.matches("[role='dialog'], dialog") });
        await wait(pace.between);
        if (!live()) return mark(el, "");
        if (!yours) typeInto(el as Control, value);
        mark(el, yours ? "yours" : "done");
      }
      if (filled.length > 1) filled[0].el.scrollIntoView?.({ block: "center", behavior: "auto" });
      return say(filled.length ? { step: "done", missing: String(answer.missing || ""), save: saveButton(root) } : { step: "none", missing: String(answer.missing || "") });
    }
    say({ step: "none" });
  } catch (error) {
    say({ step: "failed", problem: error instanceof Error ? error.message : "That didn't work just now." });
  }
}

/** Puts every box back as it was. Nothing was saved, so nothing else needs undoing. */
export function putBack() {
  if (!state) return;
  run++;
  for (const f of [...state.filled].reverse()) {
    if (f.yours || !f.el.isConnected) continue;
    const el = f.el as Control;
    typeInto(el, el instanceof HTMLSelectElement ? [...el.options].find((o) => o.textContent?.replace(/\s+/g, " ").trim() === f.was)?.value ?? "" : f.was);
  }
  clearMarks();
  put({ ...state, step: "back" });
}
/** Stops where it is. What is already typed stays, unsaved. */
export function stopWork() {
  run++;
  clearMarks();
  if (state?.filled.length && state.step === "filling") put({ ...state, step: "done", save: saveButton(pageRoot()) });
  else put(null);
}
export function closeWork() { run++; clearMarks(); put(null); }
