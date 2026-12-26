import { useEffect, useState } from "react";
import { priceNote, ProductPicks } from "./ProductPicks";
import { Pan } from "./riso/popup";
import { useHandOver } from "./helper/handOver";
import { adminApi } from "./api";
import { unitPrice } from "../features/site/merchantFeed.mjs";
import {
  ActionMenu, Checkbox, Dialog, EmptyState, ErrorState, GhostButton, InkButton, LoadingState, PageActions, PrimaryButton, SecondaryButton, SectionCard,
  StatusBadge, TextArea, Toggle, useConfirm,
} from "./riso/components";
import { Board, BoardTile, ListCard, Photo, TileList, TileRow } from "./riso/board";
import { BrandLogo } from "../components/brand/BrandLogo";
import { usePhotoFinder } from "./productPhotos";
import { PostStory } from "./PostStory";
import { PLACE_LOGO } from "./socialLogos";
import { lastPosted, postIdeas } from "./socialIdeas";
import "./lists.css";
import "./socialPosts.css";
import {
  CHANNELS, PLACE_WORDS, fromLocalInput, inFilter, localInputValue, maybeNotJpeg, postPhotos, postState, postablePlaces, socialError,
  starterCaption, whenText, type SocialPost, type SocialStatus,
} from "./socialChannels";
import { timeZoneWords } from "../features/site/shopTime";
import { shopShortDay } from "./shopMoments";

type Props = {
  /** Opens another admin page ("channels"). */
  onOpen: (page: string) => void;
  /** A product to start a post with (Books › a book › Post to social). */
  startWithBook?: string | null;
  onStarted?: () => void;
};

const CAPTION_MAX = 2200;
/** The places that turned a post down, with their reasons. */
const refusedOf = (post: SocialPost) => post.places.filter((p) => post.results?.[p.id]?.state === "failed").map((p) => ({ id: p.id, message: post.results?.[p.id]?.message }));

/** A post's first line of words, cut short for the table. */
const firstLine = (caption: string) => { const line = String(caption || "").split("\n").find((l) => l.trim()) || ""; return line.length > 80 ? `${line.slice(0, 79)}…` : line; };

/**
 * Social posts (code plan 27.6), like Shopify's Marketing posts: post one product to the connected Facebook Pages,
 * Instagram accounts, Pinterest boards and TikTok, now or at a time, and see what went out, what is waiting and what
 * needs another try. The server keeps the posts and sends scheduled ones every five minutes (functions/socialLink.js).
 */
export function SocialPosts({ onOpen, startWithBook = null, onStarted }: Props) {
  const [status, setStatus] = useState<SocialStatus | null>(null);
  const [posts, setPosts] = useState<SocialPost[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [composing, setComposing] = useState<string | null | false>(false);
  // A post to start from: one that is waiting, to change (`editing`), or one that went out, to post again.
  const [from, setFrom] = useState<{ post: SocialPost; editing: boolean } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [books, setBooks] = useState<any[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "warning" | "danger"; text: string } | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const photoOf = usePhotoFinder();

  const load = async () => {
    setLoadError(null);
    try {
      const s = await adminApi.social("status");
      setStatus(s);
      setPosts(s.enabled ? (await adminApi.social("posts")).posts || [] : []);
    } catch (err) { setLoadError(socialError(err, "load your posts")); }
  };
  useEffect(() => { load(); adminApi.getAllBooks({ includePrivate: false }).then((all: any[]) => setBooks(all || []), () => { /* the page works without ideas */ }); }, []);
  const start = (post: SocialPost, editing: boolean) => { setOpenId(null); setFrom({ post, editing }); setComposing(post.bookId); };
  useEffect(() => {
    if (startWithBook && status) { setComposing(startWithBook); onStarted?.(); }
  }, [startWithBook, status]);

  // A post the helper wrote opens here with its product and words; it goes out when the owner posts it.
  const [written, setWritten] = useState("");
  useHandOver<{ bookId: string; caption: string }>("social", (p) => { setWritten(p.caption); setComposing(p.bookId); });

  const places = postablePlaces(status);
  // Needs you, then scheduled (soonest first), then what went out (newest first).
  const rank = (p: SocialPost) => (inFilter(p, "attention") ? 0 : inFilter(p, "upcoming") ? 1 : 2);
  const rows = [...(posts || [])].sort((a, b) => rank(a) - rank(b)
    || (rank(a) === 1 ? Date.parse(a.sendAt) - Date.parse(b.sendAt) : Date.parse(b.sendAt) - Date.parse(a.sendAt)));

  // Two weeks: an older one nobody retried stays in the list but no longer leads the page.
  const trouble = rows.find((p) => inFilter(p, "attention") && Date.parse(p.sendAt) > Date.now() - 14 * 86_400_000);
  const waiting = rows.filter((p) => inFilter(p, "upcoming"));
  const opened = rows.find((p) => p.id === openId) || null;
  const slugOf = (id: string) => String(books?.find((b) => String(b.id) === id)?.slug || "");
  const ideas = books && posts ? postIdeas(books, posts) : [];
  const postIt = (book: any) => { setFrom(null); setComposing(String(book.id)); };
  // Waiting, besides the one the wide tile already shows.
  const later = trouble ? waiting : waiting.slice(1);
  const photoFor = (p: SocialPost) => p.imageUrl || photoOf({ id: p.bookId, title: p.bookTitle });

  const cancel = async (post: SocialPost) => {
    if (!await confirm({ title: "Cancel this post?", message: `It won't go out ${whenText(post.sendAt)}.`, confirmLabel: "Cancel post" })) return;
    setBusy(post.id);
    try { await adminApi.social("cancelPost", { id: post.id }); await load(); } catch (err) { setNotice({ tone: "danger", text: socialError(err, "cancel the post") }); } finally { setBusy(null); }
  };
  const retry = async (post: SocialPost) => {
    setBusy(post.id);
    try {
      const { post: done } = await adminApi.social("retryPost", { id: post.id });
      setOpenId(null);
      setNotice(done?.status === "posted" ? { tone: "success", text: "Posted." } : { tone: "warning", text: "Some places still didn't take it. The reason is under the post." });
      await load();
    } catch (err) { setNotice({ tone: "danger", text: socialError(err, "post again") }); } finally { setBusy(null); }
  };

  if (!status && !loadError) return <LoadingState label="Loading your posts…" />;
  if (loadError) return <ErrorState title="Posts didn't load" description={loadError} onRetry={load} />;

  if (!places.length) {
    return (
      <SectionCard collapsible={false}>
        <EmptyState
          title={status?.enabled ? "Connect an account to start posting" : "Posting is coming soon"}
          description={status?.enabled
            ? "Connect Facebook & Instagram, Pinterest or TikTok first."
            : "Post to Facebook, Instagram, Pinterest and TikTok from here, soon."}
          action={<PrimaryButton onClick={() => onOpen("channels")}>Open Channels</PrimaryButton>}
        />
      </SectionCard>
    );
  }

  // The mockup: New post by the title, then one table of every post (what, where, a chip, when), the ones that need
  // you first, then what is scheduled, then what went out. A place that refused says why under its name.
  return (
    <div className="rp-stack" data-testid="social-posts">
      <PageActions>{trouble ? <SecondaryButton onClick={() => setComposing(null)}>New post</SecondaryButton> : <PrimaryButton onClick={() => setComposing(null)}>New post</PrimaryButton>}</PageActions>
      {notice && (
        <div role={notice.tone === "danger" ? "alert" : "status"} className="rp-alert" data-tone={notice.tone === "success" ? undefined : notice.tone}>
          <span className="rp-alert-glyph" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span>
          <div className="rp-alert-text"><span className="rp-alert-detail">{notice.text}</span></div>
        </div>
      )}
      {rows.length === 0 ? (
        <SectionCard collapsible={false}>
          <EmptyState sketch="cards" title="No posts yet" description="Share a product with the accounts you connected, now or later."
            action={<PrimaryButton onClick={() => setComposing(null)}>New post</PrimaryButton>} />
        </SectionCard>
      ) : (
        <>
        <Board label="Posts at a glance">
          {trouble ? (
            <BoardTile title="Needs another try" tone="apricot" media={<Photo src={photoFor(trouble)} name={trouble.bookTitle} />}>
              <p className="rp-btile-big" data-size="name">{trouble.bookTitle}</p>
              <p className="rp-btile-line">{refusedOf(trouble)[0]?.message || "Some places didn't take it."}</p>
              <div className="rp-btile-foot"><InkButton onClick={() => void retry(trouble)} busy={busy === trouble.id} disabled={!!busy}>Try again</InkButton></div>
            </BoardTile>
          ) : waiting[0] ? (
            <BoardTile title="Next to go out" tone="sky" media={<Photo src={photoFor(waiting[0])} name={waiting[0].bookTitle} />}>
              <p className="rp-btile-big" data-size="name">{waiting[0].bookTitle}</p>
              <p className="rp-btile-line">{whenText(waiting[0].sendAt)}</p>
              <p className="rp-btile-note">{firstLine(waiting[0].caption)}</p>
            </BoardTile>
          ) : (
            <BoardTile title="Last post" tone="mint" media={<Photo src={photoFor(rows[0])} name={rows[0].bookTitle} />}>
              <p className="rp-btile-big" data-size="name">{rows[0].bookTitle}</p>
              <p className="rp-btile-line">{whenText(rows[0].sendAt)}</p>
              <p className="rp-btile-note">{firstLine(rows[0].caption)}</p>
            </BoardTile>
          )}
          {!later.length && ideas.length > 0 ? (
            <BoardTile title="Good to post next" chart="lilac">
              <TileList label="Good to post next">{ideas.map(({ book, why }) => <TileRow key={book.id} media={<Photo src={postPhotos(book)[0]} name={String(book.title)} />} name={book.title} note={why} onOpen={() => postIt(book)} />)}</TileList>
            </BoardTile>
          ) : (
            <BoardTile title="Waiting to go out" chart="lilac">
              {later.length ? <TileList label="Waiting to go out">{later.slice(0, 3).map((p) => <TileRow key={p.id} media={<Photo src={photoFor(p)} name={p.bookTitle} />} name={p.bookTitle} note={whenText(p.sendAt)} onOpen={() => setOpenId(p.id)} />)}</TileList>
                : <p className="rp-btile-empty">{waiting.length ? "Nothing after that. " : ""}Pick a time when you write a post and it waits here.</p>}
            </BoardTile>
          )}
          <BoardTile title="Where you post">
            <TileList label="Where you post">{places.slice(0, 4).map((p) => <TileRow key={p.id} media={<BrandLogo id={PLACE_LOGO[p.kind]} />} name={p.name} note={PLACE_WORDS[p.kind]} />)}</TileList>
          </BoardTile>
        </Board>
        <ListCard label="Posts">
          <table className="rp-listtable sp-table" aria-label="Posts">
            <thead><tr>
              <th scope="col" colSpan={2}>Post</th>
              <th scope="col" className="rp-wide">Where</th>
              <th scope="col" className="rp-wide">When</th>
              <th scope="col">Status</th>
              <th scope="col"><span className="rp-sr-only">Actions</span></th>
            </tr></thead>
            <tbody>
              {rows.map((post) => {
                const badge = postState(post);
                const actions = [
                  ...(post.status === "scheduled" ? [{ label: "Change it", onSelect: () => start(post, true) }, { label: "Cancel", onSelect: () => { if (!busy) void cancel(post); } }] : []),
                  ...(post.status === "failed" || post.status === "partly" ? [{ label: "Try again", onSelect: () => { if (!busy) void retry(post); } }] : []),
                  ...(post.status === "posted" && slugOf(post.bookId) ? [{ label: "Post it again", onSelect: () => start(post, false) }] : []),
                ];
                return (
                  <tr key={post.id}>
                    <td className="ls-pic"><Photo src={photoFor(post)} name={post.bookTitle} /></td>
                    <td><button type="button" className="so-open" onClick={() => setOpenId(post.id)}><span className="rp-row-name">{post.bookTitle}</span><span className="rp-row-sub">{firstLine(post.caption)}</span></button></td>
                    <td className="rp-wide">
                      <span className="sp-logos">{[...new Set(post.places.map((p) => p.kind))].map((k) => <BrandLogo key={k} id={PLACE_LOGO[k]} size="sm" label={PLACE_WORDS[k]} />)}</span>
                      {post !== trouble && refusedOf(post).map((r) => <span key={r.id} className="rp-row-sub" data-warn>{r.message}</span>)}
                    </td>
                    <td className="rp-wide">{post.status === "scheduled" ? `Goes out ${whenText(post.sendAt)}` : whenText(post.sendAt)}</td>
                    <td><StatusBadge tone={badge.tone} glyph={false}>{busy === post.id ? "Working…" : badge.label}</StatusBadge></td>
                    <td className="ls-acts">{actions.length > 0 && <ActionMenu size="sm" label={`Actions for the ${post.bookTitle} post`} actions={actions} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ListCard>
        {later.length > 0 && ideas.length > 0 && (
          <section className="so-ideas" aria-labelledby="so-ideas">
            <h2 id="so-ideas">Good to post next</h2>
            <ul>{ideas.map(({ book, why }) => (
              <li key={book.id}><Photo src={postPhotos(book)[0]} name={String(book.title)} size={52} /><span><strong>{book.title}</strong><small>{why}</small></span>
                <SecondaryButton size="sm" onClick={() => postIt(book)} aria-label={`Post ${book.title}`}>Post it</SecondaryButton></li>
            ))}</ul>
          </section>
        )}
        </>
      )}
      {opened && <PostStory post={opened} posts={rows} photo={photoFor(opened)} slug={slugOf(opened.bookId)} busy={busy === opened.id} onClose={() => setOpenId(null)}
        onChange={() => start(opened, true)} onAgain={() => start(opened, false)} onRetry={() => void retry(opened)} onCancel={() => { setOpenId(null); void cancel(opened); }} />}
      {composing !== false && (
        <Composer places={places} bookId={composing} written={written} from={from} posts={posts || []} onClose={() => { setComposing(false); setWritten(""); setFrom(null); }}
          onDone={(post) => {
            setComposing(false); setWritten(""); setFrom(null);
            setNotice(post.status === "scheduled" ? { tone: "success", text: `Scheduled for ${whenText(post.sendAt)}.` }
              : post.status === "posted" ? { tone: "success", text: "Posted." } : { tone: "warning", text: "Some places didn't take it. The reason is under the post." });
            load();
          }} />
      )}
      {confirmNode}
    </div>
  );
}

function Composer({ places, bookId, written = "", from = null, posts, onClose, onDone }: {
  places: ReturnType<typeof postablePlaces>; bookId: string | null; written?: string; from?: { post: SocialPost; editing: boolean } | null; posts: SocialPost[]; onClose: () => void; onDone: (post: SocialPost) => void;
}) {
  const [books, setBooks] = useState<any[] | null>(null);
  const [chosen, setChosen] = useState<string>(bookId || "");
  const [photo, setPhoto] = useState("");
  const [caption, setCaption] = useState("");
  const [where, setWhere] = useState<string[]>(() => { const had = from?.post.places.map((p) => p.id).filter((id) => places.some((p) => p.id === id)); return had?.length ? had : places.filter((p) => p.kind !== "pinterestBoard").map((p) => p.id).slice(0, 2); });
  const [later, setLater] = useState(!!from?.editing);
  const [at, setAt] = useState(() => localInputValue(from?.editing ? Date.parse(from.post.sendAt) : Date.now() + 60 * 60 * 1000));
  const [tag, setTag] = useState(from?.post.tagProduct !== false);
  const [square, setSquare] = useState(from ? from.post.square !== false : true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.getAllBooks({ includePrivate: false })
      .then((all) => setBooks(all.filter((b: any) => b.slug && b.productType !== "giftCard" && postPhotos(b).length).sort((a: any, b: any) => String(a.title).localeCompare(String(b.title)))))
      .catch(() => setBooks([]));
  }, []);

  const book = books?.find((b) => b.id === chosen) || null;
  const photos = postPhotos(book);
  const last = lastPosted(posts);
  useEffect(() => {
    if (!book) return;
    const had = from && from.post.bookId === book.id ? from.post : null;
    setPhoto(had?.photoUrl && postPhotos(book).includes(had.photoUrl) ? had.photoUrl : postPhotos(book)[0] || "");
    if (had) { setCaption(had.caption); return; }
    // Today's price, as the shop shows it (a sale price while the sale is on; the first edition's for editions).
    const first = Array.isArray(book.variants) ? book.variants.find((v: any) => v?.id) : null;
    setCaption(written && book.id === bookId ? written : starterCaption({ ...book, price: unitPrice(book, first || null) }));
  }, [book?.id]);

  const toggle = (id: string) => setWhere((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  const toInstagram = places.some((p) => p.kind === "instagram" && where.includes(p.id));

  const save = async () => {
    setError(null);
    if (!book) return setError("Choose a product.");
    if (!caption.trim()) return setError("Write a few words for the post.");
    if (!where.length) return setError("Choose at least one place to post.");
    const sendAt = later ? fromLocalInput(at) : null;
    if (later && (!sendAt || Date.parse(sendAt) < Date.now())) return setError("Choose a time that hasn't passed yet.");
    setSaving(true);
    try {
      const { post } = await adminApi.social("savePost", { ...(from?.editing ? { id: from.post.id } : {}), bookId: book.id, imageUrl: photo, caption, placeIds: where, sendAt, tagProduct: tag, square });
      if (post) onDone(post);
    } catch (err) { setError(socialError(err, later ? "schedule the post" : "post")); } finally { setSaving(false); }
  };

  return (
    <Dialog open onClose={onClose} size="lg" title={from?.editing ? "Change this post" : "New post"}
      footer={<>
        <SecondaryButton onClick={onClose}>Close</SecondaryButton>
        <PrimaryButton disabled={saving || !book} onClick={save}>{saving ? (later ? "Scheduling…" : "Posting…") : later ? from?.editing ? "Save" : "Schedule post" : "Post now"}</PrimaryButton>
      </>}>
      <div className="rp-composer">
        <div className="rp-stack" style={{ gap: 16 }}>
          {books === null ? <LoadingState label="Loading your products…" /> : (
            <div className="rp-pop"><Pan title="Product">
              {book ? <div className="rp-pop-person"><Photo src={photos[0] || ""} name={String(book.title || "")} size={52} /><div><strong>{book.title}</strong><span>{priceNote(book)}</span></div><GhostButton size="sm" onClick={() => setChosen("")}>Change</GhostButton></div>
                : <ProductPicks books={books} tick where="picked" inIt={() => 0} onPick={(b) => setChosen(b.id)} note={(b) => { const p = last.get(String(b.id)); return `${priceNote(b)}, ${!p ? "never posted" : p.waiting ? "waiting to go out" : `posted ${shopShortDay(p.at)}`}`; }} />}
            </Pan></div>
          )}
          {books && books.length === 0 && <p className="rp-hint" style={{ margin: 0 }}>Add a photo to a product to post it.</p>}

          {photos.length > 0 && (
            <fieldset className="rp-composer-photos">
              <legend>Photo</legend>
              {photos.map((url, i) => (
                <label key={url} data-picked={photo === url || undefined}>
                  <input type="radio" name="post-photo" checked={photo === url} onChange={() => setPhoto(url)} />
                  <img src={url} alt={`Photo ${i + 1}`} loading="lazy" />
                </label>
              ))}
            </fieldset>
          )}
          {photo && <Toggle label="Square picture (whole photo, fits every feed)" checked={square} onChange={setSquare} />}
          {!square && toInstagram && photo && maybeNotJpeg(photo) && (
            <p className="rp-hint" role="note" style={{ margin: 0 }}>Instagram may refuse this photo (JPEG only).</p>
          )}

          <TextArea label="Words" rows={6} value={caption} maxLength={CAPTION_MAX} onChange={(e) => setCaption(e.target.value)}
            hint={`${caption.length}/${CAPTION_MAX} · product link added for you`} />

          <fieldset className="rp-composer-where">
            <legend>Where to post</legend>
            {CHANNELS.map((c) => {
              const mine = places.filter((p) => p.network === c.id);
              if (!mine.length) return null;
              return (
                <div key={c.id} className="rp-stack" style={{ gap: 4 }}>
                  <span className="rp-hint">{c.name}</span>
                  {mine.map((p) => <Checkbox key={p.id} label={`${PLACE_WORDS[p.kind]}: ${p.name}`} checked={where.includes(p.id)} onChange={() => toggle(p.id)} />)}
                </div>
              );
            })}
          </fieldset>

          {toInstagram && <Toggle label="Tag the product on Instagram" checked={tag} onChange={setTag} />}

          <fieldset className="rp-composer-when">
            <legend>When</legend>
            <label><input type="radio" name="post-when" checked={!later} onChange={() => setLater(false)} /> Now</label>
            <label><input type="radio" name="post-when" checked={later} onChange={() => setLater(true)} /> At a time I pick</label>
            {later && (
              <label className="rp-composer-time">
                <span className="rp-hint">Date and time ({timeZoneWords()})</span>
                <input type="datetime-local" value={at} min={localInputValue(Date.now())} onChange={(e) => setAt(e.target.value)} />
              </label>
            )}
          </fieldset>
          {error && <p role="alert" className="rp-post-failed" style={{ margin: 0 }}>{error}</p>}
        </div>

        <aside className="rp-composer-preview" aria-label="Preview">
          <span className="rp-hint">Preview</span>
          <div className="rp-composer-card" data-square={square}>
            {photo ? <img src={photo} alt="" /> : <div className="rp-composer-blank">Choose a product</div>}
            <p>{caption || "Your words show here."}</p>
            {book && <span className="rp-hint">Links to {book.title}</span>}
          </div>
        </aside>
      </div>
    </Dialog>
  );
}
