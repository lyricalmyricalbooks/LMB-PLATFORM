// Stockroom › QR codes › New code (24 December 2026): pick what it opens (the shop, a product, a page people book or join
// on) and the link fills in; any other link can still be pasted. The code is drawn as soon as there is a link.
import { useEffect, useState } from "react";
import { productHref } from "../../lib/productHref";
import { useBookingsOn } from "../bookingsApi";
import { loadOrderBooks } from "../ordersStore";
import { priceNote, ProductPicks } from "../ProductPicks";
import { Dialog, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { Chips, Pan, TwoCols } from "../riso/popup";
import { useShopWords } from "../shopWords";
import type { WayId } from "../../../shared/waysToSell";
import { useWaysOn } from "../waysApi";
import { CodePicture } from "./CodePicture";
import { linkOk } from "./qrCodes";
import { SaveNoteLine, type SaveNote } from "./SaleWriter";

type Draft = { name: string; url: string };
const PAGES: { way: WayId; label: string; path: string; name: string }[] = [
  { way: "events", label: "Events", path: "/events", name: "Our events" }, { way: "classes", label: "Classes", path: "/classes", name: "Our classes" },
  { way: "rentals", label: "Rentals", path: "/rentals", name: "Rent from us" }, { way: "memberships", label: "Membership", path: "/membership", name: "Become a member" },
  { way: "giving", label: "Donations", path: "/support", name: "Support us" },
];

export function NewCodeWindow({ siteUrl, draft, errors, busy, problem, onDraft, onClose, onSave }: {
  siteUrl: string; draft: Draft; errors: { name?: string; url?: string }; busy: boolean; problem: SaveNote | null; onDraft: (d: Draft) => void; onClose: () => void; onSave: () => void;
}) {
  const w = useShopWords();
  const ways = useWaysOn();
  const bookings = useBookingsOn(true);
  const site = siteUrl.replace(/\/$/, "");
  const [opens, setOpens] = useState<string>("other");
  const [books, setBooks] = useState<any[] | null>(null);
  const [picked, setPicked] = useState("");
  // The name this window filled in itself, replaced by the next pick; one the owner typed stays.
  const [filled, setFilled] = useState("");
  useEffect(() => {
    if (opens !== "product" || books) return;
    let live = true;
    loadOrderBooks().then((all) => { if (live) setBooks((all || []).filter((b: any) => b.status === "published" && b.slug)); }, () => { if (live) setBooks([]); });
    return () => { live = false; };
  }, [opens, books]);
  const fill = (name: string, url: string) => { onDraft({ name: !draft.name.trim() || draft.name === filled ? name : draft.name, url }); setFilled(name); };
  const pages = [...(bookings ? [{ value: "book", label: "Book a time", path: "/book", name: "Book a time" }] : []), ...PAGES.filter((p) => ways.includes(p.way)).map((p) => ({ value: p.way as string, label: p.label, path: p.path, name: p.name }))];
  const choose = (v: string) => {
    setOpens(v); setPicked("");
    const page = pages.find((p) => p.value === v);
    if (page) fill(page.name, `${site}${page.path}`); else onDraft({ ...draft, url: "" });
  };
  const ready = linkOk(draft.url.trim());
  return (
    <Dialog open onClose={busy ? () => {} : onClose} title="New code" size="wide" description="Print it on a poster, a card or a price list. People point their phone at it."
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton><PrimaryButton onClick={onSave} busy={busy}>Make code</PrimaryButton></>}>
      <TwoCols left={<>
        <Pan title="What does it open?">
          <Chips label="What does it open?" hideLabel value={opens} onChange={choose}
            options={[...(linkOk(site) ? [{ value: "product", label: w("A product") }, ...pages] : []), { value: "other", label: "Something else" }]} />
          {opens === "product" && (books ? <ProductPicks books={books} tick where="picked" inIt={(id) => (id === picked ? 1 : 0)} note={priceNote}
            onPick={(b) => { setPicked(b.id); fill(String(b.title || "").slice(0, 80), `${site}${productHref(encodeURIComponent(b.slug))}`); }} /> : <p className="rp-hint">Loading…</p>)}
          {opens === "other" && <TextField label="Link" type="url" inputMode="url" value={draft.url} error={errors.url} placeholder="https://" hint="A sign-up form, a price list, a video: any page." onChange={(e) => onDraft({ ...draft, url: e.target.value })} />}
          {opens === "product" && errors.url && <p className="rp-error-text" role="alert">{w("Pick a product.")}</p>}
        </Pan>
        <Pan title="Name">
          <TextField label="Name" hideLabel value={draft.name} error={errors.name} placeholder="Join the mailing list" hint="Printed under the code." onChange={(e) => onDraft({ ...draft, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") onSave(); }} />
        </Pan>
      </>} right={
        <div className="rp-qr-detail">
          {ready ? <CodePicture url={draft.url.trim()} size={220} /> : <span className="rp-qr-wait">The code shows here once it has a link</span>}
          <strong>{draft.name.trim() || "Its name"}</strong>
          {ready && <span className="rp-qr-link">{draft.url.trim()}</span>}
        </div>
      } />
      <SaveNoteLine note={problem} />
    </Dialog>
  );
}
