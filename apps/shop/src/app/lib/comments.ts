// Blog comments (2 December 2026, plan "Studio to Shopify/Squarespace level", phase 3). A reader's comment lands
// "pending" in `comments` (firestore.rules: only on a published post with comments on, a name and words, nothing else);
// the owner approves it in Reviews › Blog comments, and only approved comments show on the post.
import { lite } from "../../lib/lite";
import { inEditorPreview } from "./trackingGuard";

export type PostComment = { id: string; pageId: string; authorName: string; body: string; status: "pending" | "approved"; createdAt: string };

/** Comments shown on a post (oldest first, as a conversation reads). */
export const COMMENT_PAGE = 100;
export const COMMENT_NAME_MAX = 80;
export const COMMENT_BODY_MAX = 2000;

/** The comment as the rules accept it, or a reason it can't be sent. */
export function cleanComment(name: string, body: string): { authorName: string; body: string } | { problem: "name" | "body" | "long" } {
  const authorName = String(name || "").replace(/\s+/g, " ").trim().slice(0, COMMENT_NAME_MAX);
  const words = String(body || "").replace(/\r\n/g, "\n").trim();
  if (!authorName) return { problem: "name" };
  if (!words) return { problem: "body" };
  if (words.length > COMMENT_BODY_MAX) return { problem: "long" };
  return { authorName, body: words };
}

export const commentsApi = {
  listApproved: async (pageId: string): Promise<PostComment[]> => {
    const { collection, getDocs, limit, orderBy, query, where, liteDb } = await lite();
    const snap = await getDocs(query(collection(liteDb, "comments"), where("pageId", "==", pageId), where("status", "==", "approved"),
      orderBy("createdAt", "asc"), limit(COMMENT_PAGE)));
    return snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
  },
  create: async (pageId: string, authorName: string, body: string): Promise<PostComment> => {
    const payload = { pageId, authorName, body, status: "pending" as const, createdAt: new Date().toISOString() };
    // The Studio preview runs the real storefront: it shows the thank-you line but never saves a comment.
    if (inEditorPreview()) return { id: "preview", ...payload };
    const { collection, doc, setDoc, liteDb } = await lite();
    const ref = doc(collection(liteDb, "comments"));
    await setDoc(ref, payload);
    return { id: ref.id, ...payload };
  },
};
