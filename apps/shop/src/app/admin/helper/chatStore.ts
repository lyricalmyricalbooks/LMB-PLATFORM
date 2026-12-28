// Per-user persistent chat threads and saved shortcuts (F18), scoped strictly by uid in localStorage.
// Zero customer PII is stored: photos, write jobs, waiting customer messages, reply drafts, open prefill/rows,
// private change lines, emails, and phone numbers are scrubbed before saving.
import type { HelperOpen } from "../shopHelper";
import type { HelperMessage } from "./chat";

export const MAX_THREADS = 10;
export const MAX_MESSAGES = 30;
export const MAX_SHORTCUTS = 12;

export type SavedThread = {
  id: string;
  title: string;
  updatedAt: string;
  messages: HelperMessage[];
};

export type OwnerShortcut = {
  id: string;
  label: string;
  prompt: string;
  createdAt: string;
};

const threadsKey = (uid: string) => `colophon-helper-threads:${uid}`;
const shortcutsKey = (uid: string) => `colophon-helper-shortcuts:${uid}`;

const hasStorage = () => typeof localStorage !== "undefined";

/** Redacts email addresses and phone numbers while leaving ISO dates intact. */
export function scrubPii(value: string): string {
  const withoutEmails = value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]");
  return withoutEmails.replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, (match) => {
    const trimmed = match.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return match;
    const digits = trimmed.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15 ? "[phone]" : match;
  });
}

function sanitizeOpen(open: HelperOpen): HelperOpen {
  return {
    ...(open.tab ? { tab: open.tab } : {}),
    title: scrubPii(open.title || ""),
    ...(open.button ? { button: open.button } : {}),
    ...(open.hint ? { hint: scrubPii(open.hint) } : {}),
    ...(open.finish
      ? {
          finish: {
            run: open.finish.run,
            id: open.finish.id,
            request: undefined,
            args: {},
            ...(open.finish.status ? { status: open.finish.status } : {}),
            ...(open.finish.said ? { said: scrubPii(open.finish.said) } : {}),
          },
        }
      : {}),
  };
}

/** Strips ephemeral handles, private change lines, customer replies, and PII before persisting to localStorage. */
export function sanitizeMessageForStorage(message: HelperMessage): HelperMessage {
  const { photos: _photos, write, waiting: _waiting, product: _product, file: _file, reply, busy: _busy, open, finish, change, text, asked, ...rest } = message;
  let nextText = text ? scrubPii(text) : undefined;
  if (write) {
    const note = write.status === "used" ? "You used it." : "That page was reloaded, so ask again from it.";
    nextText = `${nextText || ""} ${note}`.trim();
  }
  if (reply) {
    const note = reply.sent ? "Replied to a customer message." : "Customer reply draft removed on save.";
    nextText = `${nextText || ""} ${note}`.trim();
  }
  return {
    ...rest,
    ...(nextText !== undefined ? { text: nextText } : {}),
    ...(asked !== undefined ? { asked: scrubPii(asked) } : {}),
    ...(open ? { open: sanitizeOpen(open) } : {}),
    ...(finish ? { finish: finish.map(sanitizeOpen) } : {}),
    ...(change ? { change: { ...change, changes: (change.changes || []).filter((l) => !l.private) } } : {}),
  };
}

function readList<T>(key: string): T[] {
  if (!hasStorage()) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadThreads(uid: string): SavedThread[] {
  if (!uid || !hasStorage()) return [];
  return readList<SavedThread>(threadsKey(uid))
    .filter((t) => t && typeof t.id === "string" && Array.isArray(t.messages))
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
    .slice(0, MAX_THREADS);
}

export function saveThreads(uid: string, threads: SavedThread[]): void {
  if (!uid || !hasStorage()) return;
  const list = threads.slice(0, MAX_THREADS);
  for (let count = list.length; count >= 0; count -= 1) {
    try {
      localStorage.setItem(threadsKey(uid), JSON.stringify(list.slice(0, count)));
      return;
    } catch {
      // Storage full (QuotaExceededError): evict the oldest thread and retry.
    }
  }
}

function deriveTitle(messages: HelperMessage[], explicit?: string): string {
  const raw = explicit || messages.find((m) => m.from === "you" && (m.text || m.asked))?.text || messages.find((m) => m.asked)?.asked || "Chat";
  const cleaned = scrubPii(String(raw)).replace(/\s+/g, " ").trim();
  if (!cleaned) return "Chat";
  return cleaned.length > 60 ? `${cleaned.slice(0, 57)}...` : cleaned;
}

export function upsertThread(uid: string, thread: { id: string; title?: string; messages: HelperMessage[] }): SavedThread[] {
  if (!uid || !hasStorage() || !thread.id || !thread.messages.length) return loadThreads(uid);
  const sanitized = thread.messages.slice(-MAX_MESSAGES).map(sanitizeMessageForStorage);
  const entry: SavedThread = {
    id: thread.id,
    title: deriveTitle(sanitized, thread.title),
    updatedAt: new Date().toISOString(),
    messages: sanitized,
  };
  const existing = loadThreads(uid).filter((t) => t.id !== thread.id);
  const next = [entry, ...existing].slice(0, MAX_THREADS);
  saveThreads(uid, next);
  return next;
}

export function deleteThread(uid: string, threadId: string): SavedThread[] {
  if (!uid || !hasStorage()) return [];
  const next = loadThreads(uid).filter((t) => t.id !== threadId);
  saveThreads(uid, next);
  return next;
}

export function clearChatStore(uid: string): void {
  if (!uid || !hasStorage()) return;
  try {
    localStorage.removeItem(threadsKey(uid));
    localStorage.removeItem(shortcutsKey(uid));
  } catch {
    // Blocked storage: nothing to clear.
  }
}

export function searchThreads(threads: SavedThread[], query: string): SavedThread[] {
  const q = query.trim().toLowerCase();
  if (!q) return threads;
  return threads.filter((thread) => {
    if (thread.title.toLowerCase().includes(q)) return true;
    return (thread.messages || []).some((m) =>
      [m.text, m.asked, m.report?.title, m.change?.summary, m.job?.title].some((part) => String(part || "").toLowerCase().includes(q)),
    );
  });
}

export function loadShortcuts(uid: string): OwnerShortcut[] {
  if (!uid || !hasStorage()) return [];
  return readList<OwnerShortcut>(shortcutsKey(uid))
    .filter((s) => s && typeof s.id === "string" && typeof s.label === "string" && typeof s.prompt === "string")
    .slice(0, MAX_SHORTCUTS);
}

function saveShortcuts(uid: string, shortcuts: OwnerShortcut[]): void {
  if (!uid || !hasStorage()) return;
  try {
    localStorage.setItem(shortcutsKey(uid), JSON.stringify(shortcuts.slice(0, MAX_SHORTCUTS)));
  } catch {
    // Full or blocked storage.
  }
}

export function saveShortcut(uid: string, input: { label: string; prompt: string }): OwnerShortcut[] {
  if (!uid || !hasStorage()) return [];
  const label = scrubPii(input.label.trim()).slice(0, 48);
  const prompt = scrubPii(input.prompt.trim()).slice(0, 200);
  if (!label || !prompt) return loadShortcuts(uid);
  const existing = loadShortcuts(uid).filter((s) => s.prompt.toLowerCase() !== prompt.toLowerCase());
  const next: OwnerShortcut[] = [
    { id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label, prompt, createdAt: new Date().toISOString() },
    ...existing,
  ].slice(0, MAX_SHORTCUTS);
  saveShortcuts(uid, next);
  return next;
}

export function removeShortcut(uid: string, id: string): OwnerShortcut[] {
  if (!uid || !hasStorage()) return [];
  const next = loadShortcuts(uid).filter((s) => s.id !== id);
  saveShortcuts(uid, next);
  return next;
}
