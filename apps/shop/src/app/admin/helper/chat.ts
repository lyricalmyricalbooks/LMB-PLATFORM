import { useSyncExternalStore } from "react";

// One conversation, shared by the Helper tab and the pop-up. This is the screen design stage: the answers come from
// `helperChatApi`, which the admin fixture fills with samples. The server side is built after Julian's yes.

export type HelperCard =
  | { kind: "jobs"; jobs: { title: string; detail: string; action: string; ask: string }[] }
  | { kind: "plan"; title: string; lines: { label: string; from: string; to: string }[]; status?: "done" | "dismissed" | "undone" }
  | { kind: "product"; photos: string[]; name: string; price: string; text: string; check: string }
  | { kind: "stock"; supplier: string; lines: { item: string; got: number; now: number }[]; bill: string; status?: "done" | "dismissed" | "undone" }
  | { kind: "reply"; to: string; theirs: string; draft: string };
export type HelperMessage = { id: number; from: "you" | "helper"; text?: string; photos?: string[]; card?: HelperCard };

export const helperChatApi = {
  async open(): Promise<Omit<HelperMessage, "id">[]> { return [{ from: "helper", text: "Hi. What should we do?" }]; },
  async send(_words: string): Promise<Omit<HelperMessage, "id">[]> { throw new Error("The helper isn't connected yet."); },
};

let messages: HelperMessage[] = [];
let thinking = false;
let opened = false;
let next = 1;
let snapshot = { messages, thinking };
const listeners = new Set<() => void>();
const emit = () => { snapshot = { messages, thinking }; listeners.forEach((l) => l()); };
const add = (items: Omit<HelperMessage, "id">[]) => { messages = [...messages, ...items.map((m) => ({ ...m, id: next++ }))]; emit(); };

export function openChat() {
  if (opened) return;
  opened = true;
  void helperChatApi.open().then(add);
}

export async function say(words: string, photos?: string[]) {
  if (!words.trim() || thinking) return;
  add([{ from: "you", text: words.trim(), photos }]);
  thinking = true; emit();
  try { const reply = await helperChatApi.send(words); thinking = false; add(reply); }
  catch (e) { thinking = false; add([{ from: "helper", text: e instanceof Error ? e.message : "That didn't work. Try again in a minute." }]); }
}

export function settle(id: number, status: "done" | "dismissed" | "undone") {
  messages = messages.map((m) => (m.id === id && m.card && (m.card.kind === "plan" || m.card.kind === "stock") ? { ...m, card: { ...m.card, status } } : m));
  emit();
}

export function useChat() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => snapshot, () => snapshot);
}
