// Online store › Languages (24 December 2026): which languages shoppers can read the shop in, what is still to write in
// each, and the window to write it. The rules are shared/shopLanguages; the list of things to write is languageWork.
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Check, FileText, Languages, Menu as MenuIcon, Megaphone, Newspaper, Palette, PanelsTopLeft, ScrollText, Store, type LucideIcon } from "lucide-react";
import toast from "react-hot-toast";
import { cleanWebsiteWords, primaryLanguage, SHOP_LANGUAGES, type ShopLanguage, type WebsiteWords } from "../../../shared/shopLanguages";
import { loadLanguageWords } from "../../features/site/siteLanguage";
import { BASE } from "../../features/site/languageAddress";
import { adminApi } from "../api";
import { openInDesigner } from "../studioBridge";
import { plainError } from "../plainError";
import { usePhotoFinder } from "../productPhotos";
import { FilterTabs, Photo } from "../riso/board";
import { Dialog, ErrorState, LoadingState, PageActions, PrimaryButton, SearchField, SecondaryButton, TextArea, TextField } from "../riso/components";
import { getBlockFields, getBlocksKey, getSectionFields, PAGE_TEMPLATES } from "../ThemeEditorExtensions";
import { allWork, isDone, isShort, leftLine, mergedWords, plainWords, progress, readyWord, translationOf, type Part, type Schema, type WorkItem } from "./languageWork";
import "./languages.css";

const PageBodyEditor = lazy(() => import("../studio/PageBodyEditor").then((m) => ({ default: m.PageBodyEditor })));
const SCHEMA: Schema = { sectionFields: getSectionFields as any, blockFields: getBlockFields as any, blocksKey: getBlocksKey, templates: PAGE_TEMPLATES };
const LOOK: Record<ShopLanguage, { name: string; hello: string }> = { en: { name: "English", hello: "Hello" }, fr: { name: "French", hello: "Bonjour" }, es: { name: "Spanish", hello: "Hola" }, de: { name: "German", hello: "Hallo" } };
const PAGE = 8;
type Shop = { books: any[]; pages: any[]; posts: any[]; words: Partial<Record<ShopLanguage, WebsiteWords>> };

const Ring = ({ percent }: { percent: number }) => (
  <span className="lw-ring" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" />{percent > 0 && <circle cx="50" cy="50" r="42" pathLength="100" strokeDasharray={`${percent} 100`} />}</svg><b>{percent}%</b></span>
);
const WEBSITE_PIC: Record<string, LucideIcon> = { every: Megaphone, menus: MenuIcon, shop: Store, policies: ScrollText };
function Pic({ item, photo, size = 62 }: { item: WorkItem; photo: ReturnType<typeof usePhotoFinder>; size?: number }) {
  if (item.kind === "product") return <Photo src={photo(item.record)} name={item.title} size={size} />;
  const Icon = item.kind === "page" ? FileText : item.kind === "post" ? Newspaper : WEBSITE_PIC[item.id] || PanelsTopLeft;
  return <span className="lw-pic" data-tone={item.kind === "website" ? "sky" : "lilac"} aria-hidden="true"><Icon size={24} strokeWidth={1.7} /></span>;
}

export function LanguagesPage({ settings, onSaved }: { settings: any; onSaved: (patch: any) => void }) {
  const own = primaryLanguage(settings?.design);
  const others = useMemo(() => SHOP_LANGUAGES.filter((l) => l !== own).sort((a, b) => Number(b === "es") - Number(a === "es")), [own]);
  const [shop, setShop] = useState<Shop | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<ShopLanguage | null>(null);
  const [tab, setTab] = useState<"left" | "done">("left");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<ShopLanguage | null>(null);
  const photo = usePhotoFinder();
  const load = () => {
    setFailed(false);
    Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getPages(), adminApi.getPosts(), ...others.map((l) => adminApi.getWebsiteWords(l))])
      .then(([books, pages, posts, ...words]) => setShop({ books: books as any[], pages: pages as any[], posts: posts as any[], words: Object.fromEntries(others.map((l, i) => [l, words[i] as WebsiteWords])) }), () => setFailed(true));
  };
  useEffect(load, [others]);
  const work = useMemo(() => Object.fromEntries(others.map((l) => [l, shop ? allWork({ ...shop, settings, words: shop.words[l] || cleanWebsiteWords(null) }, l, SCHEMA) : []])) as Record<ShopLanguage, WorkItem[]>, [shop, settings, others]);
  if (failed) return <ErrorState title="Your words couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={load} />;
  if (!shop) return <LoadingState label="Loading…" />;

  const isOn = (l: ShopLanguage) => settings?.languages?.[l] === true;
  const lang = picked ?? others.find((l) => isOn(l) && progress(work[l]).percent < 100) ?? others.find(isOn) ?? others[0];
  const items = work[lang], { name } = LOOK[lang], left = items.filter((i) => !isDone(i)), done = items.filter(isDone);
  const q = search.trim().toLowerCase(), list = (tab === "left" ? left : done).filter((i) => !q || i.title.toLowerCase().includes(q));
  const pick = (l: ShopLanguage) => { setPicked(l); setTab("left"); setSearch(""); setShown(PAGE); };
  const flip = async (l: ShopLanguage) => {
    const on = !isOn(l);
    setBusy(l);
    try {
      await adminApi.setShopLanguage(l, on);
      onSaved({ languages: { ...settings?.languages, [l]: on } });
      if (on) pick(l);
      toast.success(on ? `Shoppers can read your shop in ${LOOK[l].name} now` : `${LOOK[l].name} is off. What you wrote is kept.`);
    } catch (err) { toast.error(plainError(err, "That didn't save")); } finally { setBusy(null); }
  };
  const save = async (item: WorkItem, written: Record<string, string>) => {
    if (item.kind === "website") {
      const words = mergedWords(shop.words[lang] || cleanWebsiteWords(null), items, item, written);
      await adminApi.saveWebsiteWords(lang, words);
      setShop({ ...shop, words: { ...shop.words, [lang]: cleanWebsiteWords(words) } });
      return;
    }
    const kind = item.kind === "product" ? "books" : item.kind === "page" ? "pages" : "posts", words = translationOf(item, written);
    await adminApi.saveTranslation(kind, item.id, lang, words);
    setShop({ ...shop, [kind]: shop[kind].map((r) => (r.id === item.id ? { ...r, translations: { ...r.translations, [lang]: words } } : r)) });
  };
  const current = items.find((i) => i.key === open);
  // The next one still to write, after this one and round to the start.
  const at = items.findIndex((i) => i.key === open), next = [...items.slice(at + 1), ...items.slice(0, Math.max(0, at))].find((i) => !isDone(i));

  return (
    <div className="lw-page">
      <PageActions>
        <SecondaryButton size="sm" icon={<Palette size={15} aria-hidden />} onClick={() => openInDesigner({ templateId: "heroPage", leftTab: "sections" })}>Design shop header</SecondaryButton>
      </PageActions>
      <div className="lw-tiles rp-board">{others.map((l) => {
        const p = progress(work[l]), on = isOn(l);
        return (
          <section key={l} className="lw-tile" data-lang={l} data-off={!on || undefined} data-picked={l === lang || undefined} aria-labelledby={`lw-${l}`}>
            <header><span id={`lw-${l}`}>{LOOK[l].name}</span>
              <button type="button" role="switch" aria-checked={on} aria-labelledby={`lw-${l}`} disabled={busy === l} className="rp-fk-switch" onClick={() => { void flip(l); }} /></header>
            <h2 lang={l}>{LOOK[l].hello}</h2>
            <footer><Ring percent={p.percent} />
              <p><button type="button" aria-pressed={l === lang} aria-label={`${LOOK[l].name}: ${p.left}`} onClick={() => pick(l)}>{p.left}</button>
                {on ? <a href={`${BASE}/${l}`} target="_blank" rel="noreferrer" aria-label={`See your website in ${LOOK[l].name}`}>On your website</a> : <span>Only you can see it</span>}</p></footer>
          </section>
        );
      })}</div>
      <section className="lw-list" aria-labelledby="lw-list">
        <header><h2 id="lw-list">{left.length ? `Still to write in ${name}` : `Everything is written in ${name}`}</h2>
          {left.length > 0 && <SecondaryButton onClick={() => setOpen(left[0].key)}>{done.length ? "Keep writing" : "Start writing"}</SecondaryButton>}</header>
        {done.length > 0 && left.length > 0 && <div className="lw-bar"><FilterTabs label={`Your words in ${name}`} tabs={[{ id: "left", label: "To write", count: left.length }, { id: "done", label: "Written", count: done.length }]} value={tab} onChange={(t) => { setTab(t); setShown(PAGE); }} />
          {items.length > 12 && <SearchField label="Find something to write" placeholder="Find" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} />}</div>}
        {!items.length ? <p className="lw-none">Your products and pages show here once they're on your website.</p>
          : <Rows items={left.length ? list : done.filter((i) => !q || i.title.toLowerCase().includes(q))} shown={shown} photo={photo} onOpen={setOpen} onMore={() => setShown(shown + PAGE * 2)} />}
      </section>
      <section className="lw-ready" aria-labelledby="lw-ready"><Check size={26} strokeWidth={2.6} aria-hidden /><h2 id="lw-ready">Buttons and checkout are done for you</h2><p>Cart, delivery, payment and order emails come ready in each language.</p></section>
      {current && <WriteWindow key={`${lang}:${current.key}`} item={current} lang={lang} own={own} progress={progress(items)} next={next} photo={photo} onClose={() => setOpen(null)}
        onSave={async (written, go) => { await save(current, written); setOpen(go && next ? next.key : null); if (!go || !next) toast.success(`${current.title}: saved in ${name}`); }} />}
    </div>
  );
}

function Rows({ items, shown, photo, onOpen, onMore }: { items: WorkItem[]; shown: number; photo: ReturnType<typeof usePhotoFinder>; onOpen: (key: string) => void; onMore: () => void }) {
  if (!items.length) return <p className="lw-none">Nothing matches that.</p>;
  return <><ul>{items.slice(0, shown).map((i) => <li key={i.key}><button type="button" onClick={() => onOpen(i.key)}><Pic item={i} photo={photo} /><span><strong>{i.title}</strong><em>{leftLine(i)}</em></span></button></li>)}</ul>
    {items.length > shown && <SecondaryButton onClick={onMore}>Show more</SecondaryButton>}</>;
}

function WriteWindow({ item, lang, own, progress: p, next, photo, onSave, onClose }: { item: WorkItem; lang: ShopLanguage; own: ShopLanguage; progress: ReturnType<typeof progress>; next?: WorkItem; photo: ReturnType<typeof usePhotoFinder>;
  onSave: (written: Record<string, string>, next: boolean) => Promise<void>; onClose: () => void }) {
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(item.parts.map((part) => [part.key, part.to])));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const { name } = LOOK[lang], home = LOOK[own].name;
  // Small words the shop already knows ("Sold out") arrive filled in; they count once saved.
  useEffect(() => {
    let live = true;
    void Promise.all([loadLanguageWords(lang), own === "en" ? null : loadLanguageWords(own)]).then(() => {
      if (live) setText((was) => ({ ...was, ...Object.fromEntries(item.parts.filter((part) => !was[part.key] && part.look === "line").map((part) => [part.key, readyWord(part.from, own, lang)]).filter(([, word]) => word)) }));
    });
    return () => { live = false; };
  }, [item, lang, own]);
  const write = (key: string, value: string) => { setTouched(true); setText((was) => ({ ...was, [key]: value })); };
  const run = async (go: boolean) => {
    setBusy(true);
    try { await onSave(text, go); } catch (err) { toast.error(plainError(err, "That didn't save. Your words are still on screen")); setBusy(false); }
  };
  return (
    <Dialog open size="lg" onClose={onClose} unsaved={touched} title={`${item.title} in ${name}`} mark={{ icon: <Languages size={22} aria-hidden />, tone: "lilac" }}
      footer={next ? <><SecondaryButton disabled={busy} onClick={() => { void run(false); }}>Save and close</SecondaryButton><PrimaryButton disabled={busy} onClick={() => { void run(true); }}>{busy ? "Saving…" : `Save, next ${next.kind === "website" ? "page" : next.kind}`}</PrimaryButton></>
        : <><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={() => { void run(false); }}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
      <div className="lw-window">
        <div className="lw-prog" role="progressbar" aria-valuemin={0} aria-valuemax={p.of} aria-valuenow={p.done} aria-label={`Written in ${name}`}><i style={{ width: `${p.percent}%` }} /><span>{p.done} of {p.of} done</span></div>
        <div className="lw-pairs">
          <div className="lw-pair lw-top"><h3>{home}</h3><h3>{name}</h3></div>
          {item.kind === "product"
            ? <div className="lw-pair"><div>{photo(item.record) && <Photo className="lw-photo" src={photo(item.record)} name={item.title} />}{item.parts.map((part) => <Said key={part.key} part={part} />)}</div>
              <div>{item.parts.map((part) => <Box key={part.key} part={part} home={home} lang={lang} value={text[part.key] || ""} onChange={(v) => write(part.key, v)} />)}</div></div>
            : item.parts.map((part) => <div key={part.key} className="lw-pair"><div><Said part={part} /></div><div><Box part={part} home={home} lang={lang} value={text[part.key] || ""} onChange={(v) => write(part.key, v)} /></div></div>)}
          <div className="lw-pair lw-last"><div /><p>Anything you leave empty shows in {home}.</p></div>
        </div>
      </div>
    </Dialog>
  );
}

const saidWords = (part: Part) => (part.look === "line" ? part.from : plainWords(part.from));
const Said = ({ part }: { part: Part }) => <div className="lw-part"><span className="lw-label">{part.label}</span><p data-line={isShort(part) || undefined}>{saidWords(part)}</p></div>;

function Box({ part, home, lang, value, onChange }: { part: Part; home: string; lang: ShopLanguage; value: string; onChange: (value: string) => void }) {
  const rows = Math.min(14, Math.max(2, Math.ceil(saidWords(part).length / 44) + 1));
  return (
    <div className="lw-part">
      {part.look === "rich" ? <div className="lw-rich"><span className="rp-label">{part.label}</span><Suspense fallback={<LoadingState label="Opening…" />}><PageBodyEditor value={value} onChange={onChange} title={part.label} /></Suspense></div>
        : part.look === "long" ? <TextArea label={part.label} lang={lang} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
          : <TextField label={part.label} lang={lang} value={value} onChange={(e) => onChange(e.target.value)} />}
      {part.changed ? <p className="lw-note">You changed the {home} since you wrote this.</p>
        : !value.trim() ? <button type="button" className="lw-copy" aria-label={`Copy the ${home}: ${part.label}`} onClick={() => onChange(part.from)}>Copy the {home}</button> : null}
    </div>
  );
}
