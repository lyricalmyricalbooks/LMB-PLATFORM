// Reviews › Blog comments (2 December 2026, plan "Studio to Shopify/Squarespace level", phase 3): readers' comments on
// blog posts wait here until the owner approves them (only approved ones show on the post, firestore.rules). Shown
// once any comment has arrived or any post takes comments.
import { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, updateDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { adminApi } from "./api";
import type { PostComment } from "../lib/comments";
import { ConfirmButton, EmptyState, IconButton, SecondaryButton, SectionCard, Tabs, useRisoToast } from "./riso/components";
import { shopMoment } from "./shopMoments";

type Filter = "pending" | "approved";

/** Where the comments are read, so the admin's sample page can bring its own. */
export const blogCommentsData = {
  load: async (): Promise<PostComment[]> => (await getDocs(query(collection(db, "comments"), orderBy("createdAt", "desc"), limit(300)))).docs.map(d => ({ id: d.id, ...(d.data() as any) })),
};

/** `onOpenPost` opens the post a comment is on in the designer, on its words. */
export function BlogComments({ onOpenPost }: { onOpenPost?: (post: { slug: string; kind: "post" }) => void }) {
  const toast = useRisoToast();
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [posts, setPosts] = useState<Record<string, { title: string; slug: string; open: boolean }>>({});
  const [filter, setFilter] = useState<Filter>("pending");
  const load = async () => {
    try {
      const [list, pages] = await Promise.all([
        blogCommentsData.load(),
        adminApi.getPages().catch(() => []),
      ]);
      setComments(list);
      setPosts(Object.fromEntries((pages as any[]).filter(p => p.kind === "post").map(p => [p.id, { title: p.title, slug: p.slug, open: !!p.commentsOn }])));
    } catch { setComments([]); }
  };
  useEffect(() => { void load(); }, []);
  if (!comments) return null;
  const anyOpen = Object.values(posts).some(p => p.open);
  if (!comments.length && !anyOpen) return null;
  const waiting = comments.filter(c => c.status === "pending");
  const shown = comments.filter(c => c.status === filter);
  const approve = async (c: PostComment) => {
    try { await updateDoc(doc(collection(db, "comments"), c.id), { status: "approved" }); toast("Comment approved: it shows on the post now"); }
    catch { toast("The comment wasn't approved. Try again.", { tone: "err" }); }
    void load();
  };
  const remove = async (c: PostComment) => {
    try { await deleteDoc(doc(collection(db, "comments"), c.id)); toast("Comment deleted"); }
    catch { toast("The comment wasn't deleted. Try again.", { tone: "err" }); }
    void load();
  };
  return (
    <SectionCard title="Blog comments" description="Readers' comments show on the post once you approve them.">
      <div data-blog-comments id="blog-comments" style={{ display: "grid", gap: 20 }}>
        <Tabs<Filter> label="Comment status" value={filter} onChange={setFilter}
          tabs={[{ id: "pending", label: "Waiting", count: waiting.length }, { id: "approved", label: "Published", count: comments.length - waiting.length }]} />
        {!shown.length ? (
          <EmptyState title={filter === "pending" ? "No comments waiting" : "No published comments yet"}
            description={filter === "pending" ? "New comments on your blog posts arrive here." : "Comments you approve show here and on their post."} />
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 16 }}>
            {shown.map(c => {
              const post = posts[c.pageId];
              return (
                <li key={c.id} data-blog-comment={c.id} style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 16, borderBottom: "1px solid var(--rp-border)" }}>
                  <div style={{ minWidth: 0, flex: "1 1 320px" }}>
                    <div className="rp-row-meta" style={{ marginBottom: 6 }}>
                      <time dateTime={c.createdAt}>{shopMoment(c.createdAt)}</time>
                    </div>
                    <p style={{ margin: "0 0 6px", lineHeight: 1.55, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{c.body}</p>
                    <p className="rp-hint" style={{ margin: 0 }}>{c.authorName} · on {post
                      ? <a href={`${import.meta.env.BASE_URL}page/${post.slug}`} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 2 }}>{post.title}</a>
                      : "a post that was deleted"}</p>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    {post && onOpenPost && <SecondaryButton size="sm" aria-label={`Open the post “${post.title}” in the designer`} onClick={() => onOpenPost({ slug: post.slug, kind: "post" })}>Open the post</SecondaryButton>}
                    {c.status !== "approved" && <ConfirmButton size="sm" icon={<Check size={16} aria-hidden />} aria-label={`Approve comment by ${c.authorName}`} onClick={() => approve(c)}>Approve</ConfirmButton>}
                    <IconButton label={`Delete comment by ${c.authorName}`} onClick={() => remove(c)}><Trash2 size={18} aria-hidden /></IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}
