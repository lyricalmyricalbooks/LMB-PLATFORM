// "Delete this product?" with the question that keeps its visitors (Marketing › SEO, 29 December 2026): where should people
// go who still have the old link? The collection it was in is chosen already.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { adminApi } from "./api";
import { googleAnalyticsApi } from "./googleAnalytics";
import { oldAddress } from "./deleteProduct";
import { placeAfter, placesToSend, typedProblem } from "./searchFinding";
import { searchedPlace, searchedRange } from "../../shared/searchedPages";
import { DestructiveButton, Dialog, LoadingState, SecondaryButton } from "./riso/components";
import { SendTo, sentTo, type Sent } from "./SendTo";
import { redirectProblem } from "../features/site/redirects";
import "./searchFigures.css";

type Choice = "near" | "other" | "none";

export function DeleteProductDialog({ book, books, title, note, onDelete, onClose }: {
  book: any; books: any[]; title: string; /** What else losing it touches. */ note?: string; onDelete: (to: string) => void; onClose: () => void;
}) {
  const [shop, setShop] = useState<{ settings: any; pages: any[] } | null>(null);
  const [visits, setVisits] = useState(0);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [other, setOther] = useState<Sent>({ pick: "", own: "" });
  useEffect(() => {
    let live = true;
    void Promise.all([adminApi.getSettings(), adminApi.getPages()]).then(([settings, pages]) => { if (live) setShop({ settings, pages: pages as any[] }); }, () => { if (live) setShop({ settings: {}, pages: [] }); });
    // Only told when Google can say; the question doesn't wait for it.
    void googleAnalyticsApi.searchConsoleReport(searchedRange(28)).then(({ report }) => {
      if (live && report) setVisits(report.pages.filter((r) => searchedPlace(r.key, { books: [book], pages: [] })?.key === `product:${book.id}`).reduce((n, r) => n + r.clicks, 0));
    }).catch(() => {});
    return () => { live = false; };
  }, [book]);
  const left = useMemo(() => books.filter((b) => b.id !== book.id), [books, book]);
  const near = useMemo(() => (shop ? placeAfter(book, { books: left, pages: shop.pages }, shop.settings) : null), [shop, book, left]);
  const groups = useMemo(() => (shop ? placesToSend({ books: left, pages: shop.pages }, shop.settings) : []), [shop, left]);
  const picked: Choice = choice ?? (near ? "near" : "other");
  const to = picked === "near" ? near?.to || "" : picked === "other" ? sentTo(other) : "";
  const problem = to && picked === "other" ? redirectProblem({ from: oldAddress(book), to }, []) || typedProblem(to, { books: left, pages: shop!.pages }, shop!.settings) : "";
  const ready = !!shop && (picked === "none" || (!!to && !problem));
  const option = (id: Choice, name: string, line: ReactNode, more?: ReactNode) => (
    <li data-on={picked === id || undefined}>
      <label><input type="radio" name="old-link" checked={picked === id} onChange={() => setChoice(id)} /><span><b>{name}</b><small>{line}</small></span></label>
      {picked === id && more}
    </li>
  );
  return (
    <Dialog open onClose={onClose} title={title} size="md"
      description={visits ? `People opened it ${visits.toLocaleString("en-CA")} ${visits === 1 ? "time" : "times"} from Google in the last 28 days.` : "It goes for good, with its photos."}
      footer={<>
        <SecondaryButton data-autofocus onClick={onClose}>Keep it</SecondaryButton>
        <DestructiveButton disabled={!ready} onClick={() => onDelete(to)}>{picked === "none" ? "Delete it" : "Delete and send them there"}</DestructiveButton>
      </>}>
      {!shop ? <LoadingState label="One moment…" /> : (
        <div className="sf-after">
          {note && <p className="sf-after-note">{note}</p>}
          <h3 id="sf-after-ask">Where should people go who still have the old link?</h3>
          <ul role="radiogroup" aria-labelledby="sf-after-ask">
            {near && option("near", near.name, near.why)}
            {option("other", near ? "Another page" : "A page of your shop", "Pick any page, or type an address", <><SendTo label="Send them to" hideLabel groups={groups} value={other} onChange={setOther} />{problem && <p className="rp-hint" role="alert">{problem}</p>}</>)}
            {option("none", "Nowhere", "They see that the page is gone")}
          </ul>
        </div>
      )}
    </Dialog>
  );
}
