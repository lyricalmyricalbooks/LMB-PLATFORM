import { isPostLive, type JournalPost } from "../../../shared/journalPosts";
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
