// Add a page: finished pages as real pictures in the shop's own look, over the page being designed. A click adds one as a
// draft and opens it (finishedPages.ts). Blank page opens the plain form under Pages, as New page always did.
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, PanelsTopLeft } from "lucide-react";
import type { FinishedPage } from "./finishedPages";
import type { Snap } from "./pageCamera";
import { PagePicture } from "./PagePicture";

export function StudioAddPage({ pages, picture, onPick, onBlank, onBack }: {
  pages: FinishedPage[]; picture: (page: FinishedPage, wanted: () => boolean) => Promise<Snap | null>;
  /** Adds the page and opens it; resolves when done or failed. */
  onPick: (page: FinishedPage) => Promise<void>; onBlank: () => void; onBack: () => void;
}) {
  const [pictures, setPictures] = useState<Record<string, Snap | null>>({});
  const [adding, setAdding] = useState("");
  const root = useRef<HTMLElement>(null);
  useEffect(() => { root.current?.querySelector<HTMLElement>("[data-finished-page]")?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    let open = true;
    for (const page of pages) void picture(page, () => open).then(snap => { if (open) setPictures(was => ({ ...was, [page.id]: snap })); });
    return () => { open = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <section ref={root} className="studio-all-pages" aria-label="Add a page" data-studio-add-page onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onBack(); } }}>
    <header className="studio-all-pages-head">
      <div className="studio-all-pages-title"><h2>Add a page</h2><p>Pick one and make it yours. Shoppers can't see it until you put it online.</p></div>
      <button type="button" className="studio-whole-look" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />All pages</button>
    </header>
    <div className="studio-all-pages-group"><div className="studio-all-pages-grid" aria-busy={Boolean(adding)}>
      {pages.map(page => <button key={page.id} type="button" className="studio-page-card" data-finished-page={page.id} disabled={Boolean(adding)}
        onClick={async () => { setAdding(page.id); await onPick(page); setAdding(""); }}>
        <span className="studio-page-shot" data-waiting={!(page.id in pictures) || undefined}>{pictures[page.id] ? <PagePicture snap={pictures[page.id]} /> : page.id in pictures ? <PanelsTopLeft size={26} aria-hidden /> : null}</span>
        <span className="studio-page-name"><strong>{page.label}</strong><small>{adding === page.id ? "Adding…" : page.summary}</small></span>
      </button>)}
      <button type="button" className="studio-page-card" data-finished-page="blank" disabled={Boolean(adding)} onClick={onBlank}>
        <span className="studio-page-shot studio-page-new"><FileText size={20} aria-hidden /><strong>Blank page</strong><small>Write it from scratch</small></span>
      </button>
    </div></div>
  </section>;
}
