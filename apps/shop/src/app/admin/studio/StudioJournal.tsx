import { LANGUAGE_NAMES, type ShopLanguage } from "../../../shared/shopLanguages";
import { journalInstant, journalMatches, journalState } from "./journalDesk";
import { isoToTorontoLocal, SHOP_TZ } from "../../features/site/shopTime";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, Plus, Sparkles, Trash2 } from "lucide-react";
import { adminApi } from "../api";
import { useHandOver } from "../helper/handOver";
import { cleanPost, postSlug, type JournalPost, type PostStatus } from "../../../shared/journalPosts";
import { PageBodyEditor } from "./PageBodyEditor";
import { ImageUploadButton } from "./ImageUploadButton";
import { useConfirm } from "../riso/components";
import { friendlyError } from "./friendlyError";
import { AiWriteError, askAi } from "../aiWriter";
import { useAiWriter } from "../shopHelper";
import { sanitizeRichText } from "./richText";
import { richTextSignature } from "./aiStudio";

const btn =
  "inline-flex items-center gap-1.5 px-3 h-9 text-xs font-bold border border-neutral-300 rounded-lg bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed";
const btnPrimary =
  "inline-flex items-center gap-1.5 px-4 h-9 text-xs font-bold rounded-lg bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed";
const input = "w-full border border-neutral-200 rounded-lg px-3 h-9 text-xs";

type Say = (kind: "ok" | "err", text: string, action?: { label: string; run: () => void }) => void;

export function StudioJournal({ say, languages = ["en"] }: { say: Say; /** The shop's own language first, then the others it offers. */ languages?: ShopLanguage[] }) {
  const [askConfirm, confirmNode] = useConfirm();
  const [posts, setPosts] = useState<JournalPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<JournalPost> | null>(null);
  const latest = useRef(editing); latest.current = editing;
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const aiOn = useAiWriter();
  const [editLang, setEditLang] = useState<ShopLanguage>(languages[0]);
  const fr = /^fr/i.test(document.documentElement.lang);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [now, setNow] = useState(Date.now);
  const labels = fr ? { live: "En ligne", scheduled: "Planifié", draft: "Brouillon" } : { live: "Live", scheduled: "Scheduled", draft: "Draft" };
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    adminApi
      .getPosts()
      .then((list) => {
        if (!cancelled) setPosts(list);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [retry]);

  const [baseline, setBaseline] = useState("");
  const begin = (post: Partial<JournalPost>) => {
    setBaseline(JSON.stringify(post));
    setEditing(post);
  };
  const dirty = !!editing && JSON.stringify(editing) !== baseline;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const leave = async () => {
    if (dirty && !(await askConfirm({
      title: fr ? "Abandonner les modifications?" : "Discard unsaved changes?",
      message: fr ? "Les modifications de cet article seront perdues." : "You will lose the changes to this post.",
      confirmLabel: fr ? "Abandonner" : "Discard changes",
    }))) return;
    setEditing(null);
  };

  const openNew = () => {
    setIsNew(true);
    setEditLang(languages[0]);
    setError("");
    begin({
      title: "",
      slug: "",
      excerpt: "",
      body: "",
      tags: [],
      status: "draft",
      publishedAt: isoToTorontoLocal(new Date().toISOString()),
    });
  };

  const openExisting = (p: JournalPost) => {
    setIsNew(false);
    setEditLang(languages[0]);
    setError("");
    begin({ ...p, publishedAt: p.publishedAt ? isoToTorontoLocal(p.publishedAt) : "" });
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!String(editing.title || "").trim()) {
      setError("Add a title for this post.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const original = posts.find(p => p.id === editing.id);
      const publishedAt = journalInstant(editing.publishedAt || "", original?.publishedAt);
      if (!publishedAt && (editing.publishedAt || editing.status === "scheduled")) {
        setError(fr ? "Choisissez une date et une heure valides pour la boutique." : "Choose a valid date and time in the shop time zone.");
        return;
      }
      if (editing.status === "scheduled" && publishedAt && Date.parse(publishedAt) <= Date.now() &&
        !(original?.status === "scheduled" && original.publishedAt === publishedAt)) {
        setError(fr ? "Choisissez une heure future ou publiez maintenant." : "Choose a future time or select Published to publish now.");
        return;
      }
      const cleaned = cleanPost({ ...editing, publishedAt: publishedAt || new Date().toISOString() });
      if (isNew || !editing.id) {
        const created = await adminApi.createPost(cleaned);
        setPosts((prev) => [created, ...prev]);
        begin({ ...created, publishedAt: isoToTorontoLocal(created.publishedAt) });
        setIsNew(false);
        say("ok", "Post saved.");
      } else {
        const updated = await adminApi.updatePost(editing.id, cleaned);
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        begin({ ...updated, publishedAt: isoToTorontoLocal(updated.publishedAt) });
        say("ok", "Post updated.");
      }
    } catch (err: any) {
      setError(friendlyError(err, "save the post"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post: JournalPost) => {
    const ok = await askConfirm({
      title: `Delete "${post.title}"?`,
      message: "Shoppers won't be able to read this post anymore.",
      confirmLabel: "Delete post",
    });
    if (!ok) return;
    try {
      await adminApi.deletePost(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (editing?.id === post.id) setEditing(null);
      say("ok", "Post deleted.", { label: "Undo", run: () => void putBack(post) });
    } catch (err: any) {
      say("err", friendlyError(err, "delete the post"));
    }
  };

  /** Undo of a deleted post: the same post under the same id and address. */
  const putBack = async (post: JournalPost) => {
    const { id, ...rest } = post;
    try { const back = await adminApi.createPost(rest, { id }); setPosts((prev) => [back, ...prev.filter((p) => p.id !== id)]); say("ok", `“${post.title}” is back.`); }
    catch (err: any) { say("err", friendlyError(err, "put the post back"), { label: "Try again", run: () => void putBack(post) }); }
  };

  const handleAiDraft = async () => {
    if (!editing || aiBusy) return;
    const { title = "", excerpt = "", body = "" } = editing;
    if (!title.trim() && !body.trim()) { say("err", "Give the post a title first, or a few notes to write from."); return; }
    setAiBusy(true);
    try {
      const reply = await askAi("postDraft", { title, notes: body || excerpt });
      const next = sanitizeRichText(String(reply.body || ""));
      // The owner kept typing, or opened another post, while the AI worked: their words win.
      const at = latest.current;
      if (!at || at.id !== editing.id || (at.body || "") !== body) { say("err", "This post changed while the AI was writing, so its draft was left out."); return; }
      setEditing((prev) => (prev ? { ...prev, body: next, excerpt: (prev.excerpt || "").trim() ? prev.excerpt : String(reply.excerpt || "") } : prev));
      say("ok", "Post drafted with AI. Check every fact, then save it.", { label: "Undo", run: () => {
        const now = latest.current;
        if (!now || now.id !== editing.id || richTextSignature(now.body || "") !== richTextSignature(next)) { say("err", "The post was edited or closed after the draft, so Undo left it as it is."); return; }
        setEditing({ ...now, body, excerpt });
      } });
    } catch (err: any) {
      say("err", err instanceof AiWriteError ? err.message : friendlyError(err, "draft the post"));
    } finally {
      setAiBusy(false);
    }
  };

  // A post the helper opened for the owner to publish: it waits until the list is here, and never replaces unsaved words.
  // With no post it is the list that is wanted, narrowed to `find`.
  const [handed, setHanded] = useState<{ id?: string; find?: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  useHandOver<{ id?: string; find?: string }>("post", setHanded);
  useEffect(() => {
    if (!handed || loading) return;
    const post = posts.find((p) => p.id === handed.id);
    setHanded(null);
    if (dirty) return;
    if (post) openExisting(post);
    else { setEditing(null); setQuery(handed.find || ""); setFilter("all"); }
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  });
  const matches = posts.filter(p => journalMatches(p, query, filter, now));
  if (editing) {
    const isSecondary = editLang !== languages[0] && languages.includes(editLang);
    const activeTitle = isSecondary ? editing.translations?.[editLang]?.title || "" : editing.title || "";
    const activeExcerpt = isSecondary ? editing.translations?.[editLang]?.excerpt || "" : editing.excerpt || "";
    const activeBody = isSecondary ? editing.translations?.[editLang]?.body || "" : editing.body || "";

    const setLocalized = (field: "title" | "excerpt" | "body", value: string) => {
      setEditing((prev) => {
        if (!prev) return prev;
        if (!isSecondary) {
          const next: Partial<JournalPost> = { ...prev, [field]: value };
          if (field === "title" && isNew) next.slug = postSlug(value, "");
          return next;
        }
        return {
          ...prev,
          translations: {
            ...(prev.translations || {}),
            [editLang]: { ...(prev.translations?.[editLang] || {}), [field]: value },
          },
        };
      });
    };

    return (
      <div ref={top} className="p-4 space-y-4">
        {confirmNode}
        <div className="flex items-center justify-between gap-2">
          <button type="button" className={btn} disabled={saving || aiBusy} onClick={() => void leave()}>
            <ArrowLeft className="w-3.5 h-3.5" /> {fr ? "Tous les articles" : "All posts"}
          </button>
          <div className="flex items-center gap-2">
            {editing.slug && editing.status === "published" && (
              <a
                href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/journal/${encodeURIComponent(editing.slug)}`}
                target="_blank"
                rel="noreferrer"
                className={btn}
              >
                <ExternalLink className="w-3.5 h-3.5" /> View
              </a>
            )}
            <button type="button" className={btnPrimary} disabled={saving || aiBusy} onClick={handleSave}>
              {saving ? "Saving…" : "Save post"}
            </button>
          </div>
        </div>

        {error && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}

        {languages.length > 1 && (
          <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg w-fit">
            {languages.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setEditLang(l)}
                className={`px-3 py-1 rounded-md text-xs font-bold ${editLang === l ? "bg-white shadow-sm" : "text-neutral-600"}`}
              >
                {LANGUAGE_NAMES[l]}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-neutral-700 mb-1">
              {isSecondary ? `Title in ${LANGUAGE_NAMES[editLang]}` : "Title"}
            </label>
            <input
              className={input}
              value={activeTitle}
              onChange={(e) => setLocalized("title", e.target.value)}
              placeholder="Spring release notes"
            />
          </div>

          {!isSecondary && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 mb-1">Web address</label>
                <input
                  className={input}
                  value={editing.slug || ""}
                  onChange={(e) => setEditing((prev) => (prev ? { ...prev, slug: postSlug(e.target.value, "") } : prev))}
                  placeholder="spring-release-notes"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 mb-1">Status</label>
                <select
                  className={input}
                  value={editing.status || "draft"}
                  onChange={(e) => setEditing((prev) => (prev ? { ...prev, status: e.target.value as PostStatus } : prev))}
                >
                  <option value="draft">{labels.draft}</option>
                  <option value="scheduled">{fr ? "Planifier" : "Scheduled"}</option>
                  <option value="published">{fr ? "Publier immédiatement" : "Published"}</option>
                </select>
              </div>
            </div>
          )}

          {!isSecondary && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 mb-1">{fr ? "Date de publication" : "Publish date"} · {SHOP_TZ}</label>
                <input
                  type="datetime-local"
                  className={input}
                  value={String(editing.publishedAt || "").slice(0, 16)}
                  onChange={(e) => setEditing((prev) => (prev ? { ...prev, publishedAt: e.target.value } : prev))}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 mb-1">Topics (comma separated)</label>
                <input
                  className={input}
                  value={Array.isArray(editing.tags) ? editing.tags.join(", ") : ""}
                  onChange={(e) =>
                    setEditing((prev) =>
                      prev ? { ...prev, tags: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) } : prev
                    )
                  }
                  placeholder="News, Releases"
                />
              </div>
            </div>
          )}

          {!isSecondary && (
            <div>
              <label className="block text-[11px] font-bold text-neutral-700 mb-1">Cover image</label>
              <div className="flex items-center gap-2">
                <input
                  className={input}
                  value={editing.coverImage || ""}
                  onChange={(e) => setEditing((prev) => (prev ? { ...prev, coverImage: e.target.value } : prev))}
                  placeholder="https://…"
                />
                <ImageUploadButton
                  label="Choose"
                  onUploaded={(url) => setEditing((prev) => (prev ? { ...prev, coverImage: url } : prev))}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-neutral-700 mb-1">
              {isSecondary ? `Summary in ${LANGUAGE_NAMES[editLang]}` : "Summary"}
            </label>
            <textarea
              rows={2}
              className="w-full border border-neutral-200 rounded-lg p-2 text-xs"
              value={activeExcerpt}
              onChange={(e) => setLocalized("excerpt", e.target.value)}
              placeholder="A short summary shown on the journal list and in search results."
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-neutral-700">{isSecondary ? `Post in ${LANGUAGE_NAMES[editLang]}` : "Post"}</label>
              {/* A draft replaces the words, so a post with pictures keeps to Rewrite with AI below, which holds them in place. */}
              {aiOn && !isSecondary && !/<(img|video|iframe)\b/i.test(activeBody) && (
                <button type="button" className={btn} disabled={aiBusy} onClick={handleAiDraft}>
                  <Sparkles className="w-3.5 h-3.5" /> {aiBusy ? "Writing…" : "Draft with AI"}
                </button>
              )}
            </div>
            <PageBodyEditor value={activeBody} onChange={(val) => setLocalized("body", val)} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={top} className="p-4 space-y-4">
      {confirmNode}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold">{fr ? "Articles du journal" : "Journal posts"}</h3>
          <p className="text-xs text-neutral-500">{fr ? "Articles et nouvelles sur /journal." : "Articles, release notes, and updates at /journal."}</p>
        </div>
        <button type="button" className={btnPrimary} disabled={loading || failed} onClick={openNew}>
          <Plus className="w-3.5 h-3.5" /> {fr ? "Nouvel article" : "New post"}
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-neutral-500">{fr ? "Chargement…" : "Loading posts…"}</p>
      ) : failed ? (
        <div role="alert">{fr ? "Chargement impossible." : "Could not load journal posts."}
          <button type="button" className={btn} onClick={() => setRetry(n => n + 1)}>{fr ? "Réessayer" : "Retry"}</button>
        </div>
      ) : posts.length === 0 ? (
        <div className="border border-dashed border-neutral-300 rounded-xl p-6 text-center text-xs text-neutral-500">
          {fr ? "Aucun article. Rédigez votre première nouvelle." : "No journal posts yet. Write your first update to share news and improve search visibility."}
        </div>
      ) : (
        <div className="space-y-2">
          <input type="search" className={input} aria-label={fr ? "Rechercher des articles" : "Search posts"} placeholder={fr ? "Titre, auteur ou étiquette" : "Title, author or tag"} value={query} onChange={e => setQuery(e.target.value)} />
          <select className={input} aria-label={fr ? "État" : "Post status"} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">{fr ? "Tous les articles" : "All posts"}</option>
            {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label} ({posts.filter(p => journalState(p, now) === key).length})</option>)}
          </select>
          <p role="status" className="text-xs">{fr ? "Résultats" : "Results"} · {matches.length} / {posts.length} · {SHOP_TZ}</p>
          {matches.map((post) => (
            <div key={post.id} className="flex items-center justify-between gap-2 border border-neutral-200 rounded-lg p-3 bg-white">
              <button type="button" className="text-left flex-1 min-w-0" onClick={() => openExisting(post)}>
                <div className="text-xs font-bold truncate">{post.title}</div>
                <div className="text-[11px] text-neutral-500">
                  {labels[journalState(post, now)]} · /journal/{post.slug}
                  {Number.isFinite(Date.parse(post.publishedAt)) && <time className="block" dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleString(fr ? "fr-CA" : "en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: SHOP_TZ })}</time>}
                </div>
              </button>
              <button
                type="button"
                aria-label={`Delete ${post.title}`}
                className="p-1.5 text-neutral-500 hover:text-red-700"
                onClick={() => handleDelete(post)}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
