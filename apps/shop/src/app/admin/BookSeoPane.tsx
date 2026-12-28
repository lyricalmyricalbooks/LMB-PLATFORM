import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { SectionCard, TextField, TextArea, useConfirm } from './riso/components';
import { adminApi } from './api';
import { loadCatalog } from '../features/site/loadCatalog';
import { resolveProductRoutes } from '../features/site/productRoutes';
import { getCopy } from '../features/site/storeCopy';
import { autoBookSeo, bookCreators, bookMetadata, defaultBookTitle, seoChecks } from '../lib/bookSeo';
import type { Book } from '../features/site/types';
import { askAi, bookAiInput } from './aiWriter';
import { withAiWords } from '../../shared/aiWords';
import { aiWriterPlace, useAiWriter, useHelperChat } from './shopHelper';
import { writeInChat } from './helper/chat';
import { useSamePage } from './helper/samePage';
import { runsOnColophon } from '../../lib/shopProfile';
import { useShopWords } from "./shopWords";
import { productSegment } from "../lib/productHref";
import { isBookKind, productKind } from "../../shared/productOptions";

// Settings + whole catalog, shared by every opening of this pane for a minute (it used to reload both each time).
let seoCache: { at: number; promise: Promise<[any, Book[]]> } | null = null;
function loadSeoData(): Promise<[any, Book[]]> {
  if (seoCache && Date.now() - seoCache.at < 60_000) return seoCache.promise;
  const promise = Promise.all([adminApi.getSettings(), loadCatalog((size, cursor) => adminApi.getStorefrontBooks(size, cursor))]) as Promise<[any, Book[]]>;
  seoCache = { at: Date.now(), promise };
  promise.catch(() => { if (seoCache?.promise === promise) seoCache = null; });
  return promise;
}

const TITLE_MAX = 60;
const SUMMARY_MAX = 160;
const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** "42 / 60": turns amber past the length Google shows, and says so to screen readers. */
function Counter({ count, max, label }: { count: number; max: number; label: string }) {
  const over = count > max;
  return <p className="be-count" data-over={over ? 'true' : undefined} aria-live="polite">
    {count} / {max}{over ? ` · Google may cut the ${label} short` : ''}
  </p>;
}

export function BookSeoPane({ book, onChange }: { book: Partial<Book>; onChange: (key: string, value: unknown) => void }) {
  const w = useShopWords();
  const [design, setDesign] = useState<any>(null);
  const [catalog, setCatalog] = useState<Book[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [askConfirm, confirmNode] = useConfirm();
  useEffect(() => {
    let cancelled = false;
    loadSeoData()
      .then(([settings, books]) => { if (!cancelled) { setDesign(settings?.design); setCatalog(books as Book[]); setLoaded(true); } })
      .catch(() => { /* Show pending URL guidance; never pretend the route was verified. */ });
    return () => { cancelled = true; };
  }, []);
  const meta = bookMetadata(book);
  const title = meta.exactTitle ? meta.title : getCopy(design, 'siteTitleFormat', { title: defaultBookTitle(book, (t, author) => getCopy(design, 'seoBookTitleByline', { title: t, author })) || meta.title });
  const description = meta.description || getCopy(design, 'seoBookDescription', { title: book.title || '' });
  const resolved = loaded && book.id ? resolveProductRoutes([...catalog.filter(b => b.id !== book.id), { ...book, id: book.id }]).find(b => b.id === book.id) : null;
  const url = resolved ? new URL(`${import.meta.env.BASE_URL}${productSegment()}/${encodeURIComponent(resolved.slug)}`, window.location.origin).href : '';
  const image = meta.image || design?.shareImageUrl || '';
  const checks = seoChecks(book, title);
  // Before the first save there is no checked address yet: show the one the product will get.
  const productLink = new URL(`${import.meta.env.BASE_URL}${productSegment()}/${encodeURIComponent(book.slug || 'your-product')}`, window.location.origin).href;
  const host = (() => { try { return new URL(url || productLink).host; } catch { return ''; } })();
  // Fills blank search boxes from the book's own catalog facts; asks before replacing written ones.
  const autoFill = async () => {
    const auto = autoBookSeo(book, getCopy(design, 'siteName'));
    if (!auto.metaTitle && !auto.metaDescription) { toast.error(w('Add the book title and description first, then auto-fill.')); return; }
    const blankTitle = !(book.metaTitle || '').trim(), blankDescription = !(book.metaDescription || '').trim();
    if (blankTitle || blankDescription) {
      if (blankTitle && auto.metaTitle) onChange('metaTitle', auto.metaTitle);
      if (blankDescription && auto.metaDescription) onChange('metaDescription', auto.metaDescription);
      toast.success(w('Search listing filled in from the book. Check it, then save the book.'));
      return;
    }
    if (auto.metaTitle === book.metaTitle && auto.metaDescription === book.metaDescription) { toast.success(w('The search listing already matches the book.')); return; }
    if (!(await askConfirm({ title: 'Replace the search listing?', message: w('The search title and description will be rewritten from the book’s title, author and description. Nothing is saved until you save the book.'), confirmLabel: 'Replace' }))) return;
    if (auto.metaTitle) onChange('metaTitle', auto.metaTitle);
    if (auto.metaDescription) onChange('metaDescription', auto.metaDescription);
    toast.success(w('Search listing rewritten from the book. Check it, then save the book.'));
  };
  // Write with AI (Gemini, Settings › General › AI writing assistant): same rule as Auto-fill — blank boxes are
  // filled straight away, written ones only after asking. The title is used exactly, so it may carry the shop name.
  const [aiBusy, setAiBusy] = useState(false);
  const aiOn = useAiWriter();
  const inChat = useHelperChat();
  const stillHere = useSamePage(book);
  const writeListingInChat = () => writeInChat({ ask: w('Write the search listing for “{t}”').replace('{t}', String(book.title)), draft: async () => {
    const out = await askAi('bookSeo', bookAiInput(book), { siteName: getCopy(design, 'siteName') });
    const made = ([['metaTitle', 'Search title'], ['metaDescription', 'Search description']] as const).filter(([key]) => out[key]);
    return { lines: made.map(([key, label]) => ({ label, text: String(out[key]) })), use: () => {
      const now = stillHere();
      if (!now) return null;
      const before = made.map(([key]) => [key, now[key] || ''] as const);
      made.forEach(([key]) => onChange(key, out[key]));
      if (out.metaDescription) onChange('aiWords', withAiWords(now.aiWords, { metaDescription: out.metaDescription }));
      return () => { if (stillHere()) before.forEach(([key, value]) => onChange(key, value)); };
    } };
  } });
  const writeWithAi = async () => {
    if (!(book.title || '').trim()) { toast.error(w('Give the book a title first.')); return; }
    if (inChat) { void writeListingInChat(); return; }
    const written = (book.metaTitle || '').trim() || (book.metaDescription || '').trim();
    if (written && !(await askConfirm({ title: 'Rewrite the search listing with AI?', message: w('The AI writes a new search title and description from the book’s details. Nothing is saved until you save the book.'), confirmLabel: 'Rewrite' }))) return;
    setAiBusy(true);
    try {
      const out = await askAi('bookSeo', bookAiInput(book), { siteName: getCopy(design, 'siteName') });
      if (out.metaTitle) onChange('metaTitle', out.metaTitle);
      if (out.metaDescription) { onChange('metaDescription', out.metaDescription); onChange('aiWords', withAiWords(book.aiWords, { metaDescription: out.metaDescription })); }
      toast.success(w('Search listing drafted with AI. Check it, then save the book.'));
    } catch (err: any) {
      toast.error(err?.message || 'The AI assistant couldn’t answer.');
    } finally {
      setAiBusy(false);
    }
  };
  return <>
    {confirmNode}
    <SectionCard title="Search and sharing" description={w("How this product looks on Google and when someone shares its link. Google may rewrite titles and summaries.")}>
      <div><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={autoFill}
        title={w("Write the search title and summary again from the name and description")}>{w("Write again from the product")}</button>
        {aiOn && <>{' '}<button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => void writeWithAi()} disabled={aiBusy}
          title={`Draft the search title and description with AI (${aiWriterPlace()})`}>{aiBusy ? 'Writing…' : '✦ Write with AI'}</button></>}</div>
      <label className="rp-hint"><input type="checkbox" checked={book.seoNoindex === true} onChange={event => onChange('seoNoindex', event.target.checked)} /> Keep this product off Google</label>
      <p className="rp-hint">{w("For test and duplicate products. It stays in your shop, but Google is asked to leave it out.")}</p>
      <div className="be-grid">
        <div className="be-span-2"><TextField label="Search title" name="metaTitle" value={book.metaTitle || ''} onChange={e => onChange('metaTitle', e.target.value)} placeholder={getCopy(design, 'siteTitleFormat', { title: book.title || '' })}
          hint={w("Written for you from the name as you type. Change it and it stays as you wrote it.")} />
          <Counter count={title.length} max={TITLE_MAX} label="search title" /></div>
        <div className="be-span-2"><TextArea label="Search summary" value={book.metaDescription || ''} onChange={e => onChange('metaDescription', e.target.value)} rows={3} placeholder={meta.description}
          hint={w("Written for you from the description as you type. Change it and it stays as you wrote it.")} />
          <Counter count={description.length} max={SUMMARY_MAX} label="search summary" /></div>
        <div className="be-span-2"><TextField label="Sharing image address" type="url" value={book.seoImage || ''} onChange={e => onChange('seoImage', e.target.value)} placeholder={w("Uses the first photo")} hint={w("Optional. Paste a picture's web address to share a different one.")} /></div>
      </div>
      <div className="be-previews">
        <div className="be-serp" aria-label="Google preview" aria-live="polite">
          <span className="be-label-xs">On Google · approximate</span>
          <p className="be-serp-url">{url || productLink}</p>
          <p className="be-serp-title">{cut(title, TITLE_MAX) || w('Your product name')}</p>
          <p className="be-serp-desc">{cut(description, SUMMARY_MAX) || w('Add a description and the summary appears here.')}</p>
        </div>
        <div className="be-share" aria-label="Sharing preview">
          <span className="be-label-xs">When someone shares the link</span>
          <div className="be-share-card">
            {image ? <img src={image} alt="" /> : <div className="be-share-blank">{w('Add a photo to show a picture here')}</div>}
            <div className="be-share-text">
              <p className="be-share-host">{host}</p>
              <p className="be-share-title">{title || w('Your product name')}</p>
              <p className="be-share-desc">{description}</p>
            </div>
          </div>
        </div>
      </div>
      <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => { onChange('metaTitle', ''); onChange('metaDescription', ''); onChange('seoImage', ''); }}>Use catalog defaults</button>
    </SectionCard>
    {isBookKind(productKind(book)) && <ArtistLinks book={book} onChange={onChange} />}
    <SectionCard title={`What would help · ${checks.filter(c => c.ok).length} of ${checks.length} done`} description={w("Guidance, not a Google score. Changes save with the product.")}>
      <ul className="be-check">{checks.map(c => <li key={c.id} className={c.ok ? 'is-ok' : ''}><span aria-hidden>{c.ok ? '✓' : '○'}</span> {c.label}<span className="rp-sr-only">{c.ok ? ' Complete.' : ' Needs attention.'}</span></li>)}</ul>
      {/* A shop run by Colophon sets up its search listing on its own: there is no sitemap or tool for the press to use (code plan 6.16). */}
      {runsOnColophon()
        ? <p className="rp-hint">{w("Your shop's web addresses and book details are set up for search engines automatically. Nothing to do here.")}</p>
        : <p className="rp-hint">{w("Canonical URLs and product details are generated automatically. The public price, currency and availability feed structured data. Submit the deployed sitemap in Google Search Console and inspect the book URL after publishing.")}</p>}
      {url && !runsOnColophon() && <a className="rp-btn rp-btn-ghost rp-btn-sm" href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Test deployed URL with Google</a>}
    </SectionCard>
  </>;
}

type LinkRow = { name: string; url: string };

/** Books › edit › Search (SEO) › Artist links: each credited artist's own website. It is linked from the book page's
 *  Details tab and given to Google with the artist's name, which is how a search for the name finds the book. */
function ArtistLinks({ book, onChange }: { book: Partial<Book>; onChange: (key: string, value: unknown) => void }) {
  const w = useShopWords();
  const rows: LinkRow[] = Array.isArray(book.creatorLinks) ? book.creatorLinks.map(r => ({ name: String(r?.name || ''), url: String(r?.url || '') })) : [];
  const creators = bookCreators(book as any);
  const save = (next: LinkRow[]) => onChange('creatorLinks', next);
  const edit = (i: number, key: keyof LinkRow, value: string) => save(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  const unlinked = creators.find(name => !rows.some(r => r.name.trim().toLowerCase() === name.toLowerCase()));
  const badUrl = (url: string) => !!url.trim() && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url.trim());
  return (
    <SectionCard title="Artist links" description={w("The artist’s own website (or main profile). It shows as a link in the book page’s Details tab and tells Google which person this book is by. Google decides rankings; the strongest help is the artist linking back to this book page from their site.")}>
      {rows.map((row, i) => (
        <div className="be-grid" key={i}>
          <div><TextField label="Artist name" value={row.name} list="be-artist-names" onChange={e => edit(i, 'name', e.target.value)}
            hint={creators.length ? 'Spelled as in Author / contributors.' : w('Spelled as on the book.')} /></div>
          <div><TextField label="Website" type="url" value={row.url} onChange={e => edit(i, 'url', e.target.value)} placeholder="https://"
            hint="Their official website." error={badUrl(row.url) ? 'Enter the full address, starting with https://' : undefined} /></div>
          <div className="be-span-2"><button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => save(rows.filter((_, j) => j !== i))}>Remove link</button></div>
        </div>
      ))}
      <datalist id="be-artist-names">{creators.map(name => <option key={name} value={name} />)}</datalist>
      {rows.length < 10 && (
        <div><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => save([...rows, { name: unlinked || '', url: '' }])}>
          {unlinked ? `Add ${unlinked}’s website` : 'Add an artist link'}
        </button></div>
      )}
    </SectionCard>
  );
}
