import { isPostLive, type JournalPost, type PostStatus } from "../../../shared/journalPosts";
import { isoToTorontoLocal, isNonexistentTorontoTime, torontoLocalToIso } from "../../features/site/shopTime";

export function journalInstant(local: string, original?: string) {
  if (!local || isNonexistentTorontoTime(local)) return null;
  // Preserve sub-minute precision and the second occurrence of a repeated autumn hour.
  if (original && isoToTorontoLocal(original) === local) return original;
  return torontoLocalToIso(local);
}

export function journalState(post: Partial<JournalPost>, now: number) {
  return isPostLive(post, now) ? "live" : post.status === "scheduled" ? "scheduled" : "draft";
}

export function journalMatches(post: JournalPost, query: string, filter: string, now: number) {
  if (filter !== "all" && filter !== journalState(post, now)) return false;
  const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const text = normalize([post.title, post.slug, post.authorName, post.excerpt, ...(post.tags || []),
    ...Object.values(post.translations || {}).flatMap(t => [t?.title, t?.excerpt])].join(" "));
  return normalize(query.trim()).split(/\s+/).every(word => text.includes(word));
}

export type JournalLocalDraft = {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  tags: string[];
  status: PostStatus;
  publishedAt: string;
  coverImage: string;
  translations?: JournalPost["translations"];
  savedAt: number;
};

export const journalDraftKey = (id?: string) => `lmb:studio:journal-draft:${id || "new"}`;

function editableFields(post: Partial<JournalPost> | JournalLocalDraft | null | undefined) {
  return {
    title: String(post?.title ?? ""),
    slug: String(post?.slug ?? ""),
    excerpt: String(post?.excerpt ?? ""),
    body: String(post?.body ?? ""),
    tags: Array.isArray(post?.tags) ? post.tags.map(String) : [],
    status: (post?.status === "published" || post?.status === "scheduled" ? post.status : "draft") as PostStatus,
    publishedAt: String(post?.publishedAt ?? ""),
    coverImage: String(post?.coverImage ?? ""),
    translations: post?.translations ?? undefined,
  };
}

export function journalDraftComparable(post: Partial<JournalPost> | JournalLocalDraft | null | undefined): string {
  return JSON.stringify(editableFields(post));
}

export function hasJournalDraftContent(draft: JournalLocalDraft | null | undefined): boolean {
  if (!draft) return false;
  if (draft.title.trim() || draft.excerpt.trim() || draft.body.trim() || draft.coverImage.trim()) return true;
  if (draft.tags.length > 0) return true;
  return Object.values(draft.translations || {}).some(t =>
    Boolean(t?.title?.trim() || t?.excerpt?.trim() || t?.body?.trim()),
  );
}

export function readJournalDraft(id?: string): JournalLocalDraft | null {
  try {
    const raw = window.localStorage.getItem(journalDraftKey(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || typeof parsed.savedAt !== "number") return null;
    return { ...editableFields(parsed), savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

export function writeJournalDraft(id: string | undefined, post: Partial<JournalPost>): void {
  try {
    const payload: JournalLocalDraft = { ...editableFields(post), savedAt: Date.now() };
    window.localStorage.setItem(journalDraftKey(id), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-browsing failures.
  }
}

export function clearJournalDraft(id?: string): void {
  try {
    window.localStorage.removeItem(journalDraftKey(id));
  } catch {
    // Ignore storage errors.
  }
}
