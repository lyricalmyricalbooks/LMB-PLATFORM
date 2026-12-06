// Comments under a blog post (2 December 2026, plan "Studio to Shopify/Squarespace level", phase 3). Shown only on a
// post whose owner ticked "Let readers comment" (Studio › Pages › the post). Approved comments, oldest first, then a
// name-and-words form; a sent comment waits for the owner (Reviews › Blog comments). Words: Text & labels › Custom
// pages & 404 (blogComment…). Colours: theme tokens only.
import { useEffect, useState } from "react";
import { cleanComment, COMMENT_BODY_MAX, COMMENT_NAME_MAX, commentsApi, type PostComment } from "../../lib/comments";
import { getCopy } from "./storeCopy";

const CSS = `
.fm-cmt{max-width:42rem;margin-top:3.5rem;padding-top:3rem;border-top:1px solid rgba(var(--fg-rgb), .15)}
.fm-cmt h2{font-family:var(--heading-font, inherit);font-size:1.5rem;line-height:1.2;margin:0 0 1.5rem}
.fm-cmt-list{list-style:none;margin:0 0 2.5rem;padding:0;display:grid;gap:1.5rem}
.fm-cmt-item p{margin:0;line-height:1.6;white-space:pre-line;overflow-wrap:anywhere}
.fm-cmt-item .fm-cmt-meta{display:flex;flex-wrap:wrap;gap:.5rem;align-items:baseline;margin-bottom:.35rem;font-size:.85rem}
.fm-cmt-meta strong{font-weight:600}
.fm-cmt-meta time{opacity:.65}
.fm-cmt-form{display:grid;gap:1rem}
.fm-cmt-form label{display:grid;gap:.4rem;font-size:.85rem;font-weight:600}
.fm-cmt-form input,.fm-cmt-form textarea{width:100%;padding:.75rem .9rem;font:inherit;font-weight:400;color:inherit;background:transparent;border:1px solid rgba(var(--fg-rgb), .35);border-radius:min(var(--rp-card-radius, 0px), 12px)}
.fm-cmt-form input:focus-visible,.fm-cmt-form textarea:focus-visible{outline:2px solid var(--accent, #e8402a);outline-offset:1px}
.fm-cmt-form button{justify-self:start;min-height:44px;padding:0 1.5rem;background:var(--btn-bg, var(--accent, #e8402a));color:var(--btn-text, #ffffff);border-radius:var(--btn-radius, 0px);font-weight:600}
.fm-cmt-form button[disabled]{opacity:.6}
.fm-cmt-form .fm-cmt-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
`;

export function PostComments({ pageId, design }: { pageId: string; design: any }) {
  const c = (key: string) => getCopy(design, key);
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    // A failed read shows the form with no comments rather than an error over the post.
    commentsApi.listApproved(pageId).then(list => { if (live) setComments(list); }).catch(() => { if (live) setComments([]); });
    return () => { live = false; };
  }, [pageId]);
  const send = async () => {
    const clean = cleanComment(name, body);
    if ("problem" in clean) { setError(c(clean.problem === "name" ? "blogCommentNeedName" : clean.problem === "body" ? "blogCommentNeedWords" : "blogCommentTooLong")); return; }
    // The hidden box only robots fill in: thank them and send nothing.
    if (trap) { setSent(true); return; }
    setBusy(true); setError("");
    try { await commentsApi.create(pageId, clean.authorName, clean.body); setSent(true); setBody(""); }
    catch { setError(c("blogCommentError")); }
    finally { setBusy(false); }
  };
  return (
    <section className="fm-cmt" aria-labelledby="fm-cmt-title" data-post-comments="" data-studio-target="copy:Custom pages & 404" data-studio-label="Comments">
      <style>{CSS}</style>
      <h2 id="fm-cmt-title">{c("blogCommentsTitle")}</h2>
      {comments && comments.length > 0 && (
        <ol className="fm-cmt-list">
          {comments.map(cm => (
            <li key={cm.id} className="fm-cmt-item" data-comment="">
              <p className="fm-cmt-meta"><strong>{cm.authorName}</strong><time dateTime={cm.createdAt}>{new Date(cm.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</time></p>
              <p>{cm.body}</p>
            </li>
          ))}
        </ol>
      )}
      {comments && comments.length === 0 && <p className="fm-muted" style={{ margin: "0 0 2rem" }} data-comments-empty="">{c("blogCommentsEmpty")}</p>}
      {sent ? <p role="status" data-comment-sent="">{c("blogCommentThanks")}</p> : (
        <form className="fm-cmt-form" noValidate onSubmit={e => { e.preventDefault(); void send(); }}>
          <p className="fm-muted" style={{ margin: 0, fontSize: ".85rem" }}>{c("blogCommentNote")}</p>
          <label>{c("blogCommentName")}<input value={name} maxLength={COMMENT_NAME_MAX} autoComplete="name" onChange={e => { setName(e.target.value); setError(""); }} /></label>
          <label>{c("blogCommentBody")}<textarea rows={4} value={body} maxLength={COMMENT_BODY_MAX} onChange={e => { setBody(e.target.value); setError(""); }} /></label>
          <label className="fm-cmt-hp" aria-hidden="true"><input tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></label>
          {error && <p role="alert" style={{ margin: 0 }}>{error}</p>}
          <button type="submit" disabled={busy}>{c("blogCommentSend")}</button>
        </form>
      )}
    </section>
  );
}
