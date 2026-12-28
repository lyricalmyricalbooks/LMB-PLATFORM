// Marketing › Campaign links: a short address and QR code for each poster, parcel card or post, and what each one sold.
// The page saves the links (adminApi, `campaignLinks/{slug}`); the front door answers `/go/<slug>` and counts the visits
// (functions/campaignVisits.js). An address never changes once saved: it may be printed on something.
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Copy, Mail, MapPin, Megaphone, Package, Printer, Store, Tent, type LucideIcon } from "lucide-react";
import toast from "react-hot-toast";
import { shopProfile } from "../../lib/shopProfile";
import { CAMPAIGN_NAME_MAX, campaignPath, campaignSlug, type CampaignLink, type CampaignOpens, type CampaignPlace } from "../../shared/campaignLinks";
import { shopCollections } from "../features/site/categoryMembership.mjs";
import { adminApi } from "./api";
import { useBookingsOn } from "./bookingsApi";
import { campaignBoard, campaignRate, type CampaignRow } from "./campaignStats";
import { copyText } from "./clipboard";
import { describeDiscount } from "./discountDescribe";
import { discountState } from "./discountState";
import { LinkStory } from "./LinkStory";
import { MONEY_SIGN } from "./moneySign";
import { getOrdersCached } from "./ordersCache";
import { plainError } from "./plainError";
import { printQr } from "./printQr";
import { Bars, Board, BoardTile, ListCard, Meter, RowPic, type BoardTone } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { EmptyState, ErrorState, LoadingState, PageActions, PageHead, PrimaryButton, SecondaryButton, SelectField, TextField, useConfirm } from "./riso/components";
import { useSettingsDirty } from "./settingsDirty";
import { useShopWords } from "./shopWords";
import { qrPicture } from "./stockroom/qrCodesStore";
import { linkOptions, type PickOption } from "./studio/pickers";
import { usePhone } from "./usePhone";
import { useWaysOn } from "./waysApi";
import "./newsletter.css";
import "./campaignLinks.css";

const PLACES: Record<CampaignPlace, { pick: string; row: string; icon: LucideIcon; tone: BoardTone }> = {
  poster: { pick: "Poster or flyer", row: "Poster", icon: MapPin, tone: "sky" },
  parcel: { pick: "Card in a parcel", row: "Parcel card", icon: Package, tone: "apricot" },
  market: { pick: "Market stall", row: "Market stall", icon: Tent, tone: "lilac" },
  window: { pick: "Shop window", row: "Window sign", icon: Store, tone: "mint" },
  instagram: { pick: "Instagram", row: "Instagram", icon: Camera, tone: "lilac" },
  email: { pick: "Email", row: "Email", icon: Mail, tone: "apricot" },
  other: { pick: "Somewhere else", row: "Somewhere else", icon: Megaphone, tone: "sky" },
};
const addressOf = (slug: string) => `${shopProfile.siteUrl}/go/${slug}`;
const shownAddress = (slug: string) => addressOf(slug).replace(/^https?:\/\//, "");
const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-CA", n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined)}`;
const whereWords = (l: CampaignLink) => `${l.place === "other" ? l.placeName || PLACES.other.row : PLACES[l.place].row}, opens ${l.opens === "home" ? "your home page" : l.opensName || l.path}`;

async function print(slug: string) {
  const ok = await printQr({ url: addressOf(slug), shown: shownAddress(slug) }).catch(() => false);
  if (!ok) toast.error("The print window didn't open. Allow pop-ups for this page, then try again.");
}

function Qr({ slug, faint }: { slug: string; faint?: boolean }) {
  const [src, setSrc] = useState("");
  useEffect(() => { let live = true; qrPicture(addressOf(slug), 10).then((s) => { if (live) setSrc(s); }, () => { /* the address under it still works */ }); return () => { live = false; }; }, [slug]);
  return <span className="cl-qr" data-faint={faint || undefined}>{src ? <img src={src} alt={`QR code for ${shownAddress(slug)}`} /> : null}</span>;
}

export function CampaignLinks({ settings }: { settings: any }) {
  const [links, setLinks] = useState<CampaignLink[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [orders, setOrders] = useState<any[] | null | "failed">(null);
  const [open, setOpen] = useState<CampaignLink | "new" | null>(null);
  const [like, setLike] = useState<CampaignLink | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const phone = usePhone();
  const alive = useRef(true);

  const load = () => {
    setFailed(false);
    adminApi.getCampaignLinks().then((l: CampaignLink[]) => { if (alive.current) setLinks(l); }, () => { if (alive.current) setFailed(true); });
    getOrdersCached().then((o) => { if (alive.current) setOrders(o); }, () => { if (alive.current) setOrders("failed"); });
  };
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, []);
  const board = useMemo(() => campaignBoard(links || [], Array.isArray(orders) ? orders : null), [links, orders]);

  if (failed) return <ErrorState title="Your links couldn't be loaded" description="They still work for anyone who opens one. Check your connection, then try again." onRetry={load} />;
  if (!links || orders === null) return <LoadingState label="Loading…" />;
  if (open) return (
    <LinkForm key={open === "new" ? "new" : open.slug} link={open === "new" ? null : open} taken={links.map((l) => l.slug)} like={like} settings={settings} onBack={() => { setOpen(null); setLike(null); }}
      onSaved={(saved) => setLinks((list) => [saved, ...(list || []).filter((l) => l.slug !== saved.slug)])} />
  );

  const remove = async (link: CampaignLink) => {
    if (!(await confirm({ title: `Delete ${link.name}?`, message: "Anyone who scans or opens it after this lands on your home page. This can't be undone.", confirmLabel: "Delete" }))) return;
    try {
      await adminApi.deleteCampaignLink(link.slug);
      setLinks((list) => (list || []).filter((l) => l.slug !== link.slug));
      toast.success("Deleted");
    } catch (err) { toast.error(plainError(err, "It wasn't deleted")); }
  };
  const another = (link: CampaignLink) => { setShown(null); setLike(link); setOpen("new"); };
  const story = links.find((l) => l.slug === shown);
  const most = Math.max(...board.rows.map((r) => r.visits), 0);
  const sales = orders !== "failed";
  const best = board.best;
  const row = ({ link, visits, orders: n, sold }: CampaignRow) => {
    const place = PLACES[link.place];
    return (
      <li key={link.slug}>
        <RowPic icon={place.icon} tone={place.tone} />
        <span className="cl-name"><strong><button type="button" className="rp-openname" onClick={() => setShown(link.slug)}>{link.name}</button></strong><em>{whereWords(link)}</em></span>
        <span className="cl-visits"><span>{visits.toLocaleString("en-CA")} {visits === 1 ? "visit" : "visits"}</span><Meter value={visits} of={most} label={`${visits} of ${most}`} /></span>
        {sales && <span className="cl-orders"><b>{n.toLocaleString("en-CA")}</b> {n === 1 ? "order" : "orders"}</span>}
        {sales && <span className="cl-sold">{money(sold)}</span>}
        {!phone && <SecondaryButton size="sm" onClick={() => { void copyText(addressOf(link.slug), "Link"); }} aria-label={`Copy the link for ${link.name}`}><Copy size={15} aria-hidden /> Copy link</SecondaryButton>}
        <MoreMenu label={`More for ${link.name}`} actions={[
          phone && { label: "Copy link", onSelect: () => { void copyText(addressOf(link.slug), "Link"); } },
          { label: "Print the QR code", onSelect: () => { void print(link.slug); } },
          { label: "Change it", onSelect: () => setOpen(link) },
          { label: "Make another like it", onSelect: () => another(link) },
          { label: "Delete", tone: "danger", onSelect: () => { void remove(link); } },
        ]} />
      </li>
    );
  };

  return (
    <div className="es-page cl-page">
      <PageActions><PrimaryButton onClick={() => setOpen("new")}>Make a link</PrimaryButton></PageActions>
      {!best ? (
        <EmptyState sketch="rows" title="No links yet" description="Make one for a poster, a parcel card or a post. You'll see how many people opened it and what they bought." action={<PrimaryButton onClick={() => setOpen("new")}>Make a link</PrimaryButton>} />
      ) : (
        <>
          <Board label="At a glance">
            <BoardTile title={best.orders ? "Selling the most" : best.visits ? "Opened the most" : "Ready to share"} tone="mint" className="cl-best" media={<Qr slug={best.link.slug} />}>
              <p className="rp-btile-big" data-size="name">{best.link.name}</p>
              <p className="rp-btile-line">{campaignRate(best)}</p>
              <div className="rp-btile-foot"><SecondaryButton onClick={() => { void print(best.link.slug); }}><Printer size={16} aria-hidden /> Print the code</SecondaryButton></div>
            </BoardTile>
            <BoardTile title="Visits from links" aside="Last 4 weeks" chart="sky" className="cl-weeks" phone>
              <p className="rp-btile-big">{board.visits.toLocaleString("en-CA")}</p>
              {board.visits > 0 ? <Bars ends label="Visits each week" bars={board.bars} /> : <p className="rp-btile-note">Each time someone opens or scans a link, it counts here.</p>}
            </BoardTile>
          </Board>
          {!sales && <p className="cl-note">Your orders couldn't be read, so only visits show. <button type="button" onClick={load}>Try again</button></p>}
          <ListCard label="Your links, last 4 weeks"><ul className="cl-links" data-visits-only={sales ? undefined : ""}>{board.rows.map(row)}</ul></ListCard>
        </>
      )}
      {story && <LinkStory link={story} where={whereWords(story)} address={shownAddress(story.slug)} qr={<Qr slug={story.slug} />} orders={Array.isArray(orders) ? orders : null} onClose={() => setShown(null)}
        onCopy={() => { void copyText(addressOf(story.slug), "Link"); }} onPrint={() => { void print(story.slug); }} onChange={() => { setShown(null); setOpen(story); }} onAnother={() => another(story)} onDelete={() => { setShown(null); void remove(story); }} />}
      {confirmNode}
    </div>
  );
}

type Draft = Pick<CampaignLink, "name" | "place" | "placeName" | "opens" | "path" | "opensName" | "discount">;
const BLANK: Draft = { name: "", place: "poster", placeName: "", opens: "home", path: "/", opensName: "", discount: "" };
type Choices = Record<"product" | "collection" | "page", PickOption[]>;

function LinkForm({ link, like = null, taken, settings, onBack, onSaved }: { link: CampaignLink | null; /** A link to start the new one from. */ like?: CampaignLink | null; taken: string[]; settings: any; onBack: () => void; onSaved: (link: CampaignLink) => void }) {
  const w = useShopWords();
  const bookings = useBookingsOn(true);
  const ways = useWaysOn().join(" ");
  const [saved, setSaved] = useState<CampaignLink | null>(link);
  const first: Draft = saved ? { name: saved.name, place: saved.place, placeName: saved.placeName, opens: saved.opens, path: saved.path, opensName: saved.opensName, discount: saved.discount } : BLANK;
  const [draft, setDraft] = useState<Draft>(like && !link ? { ...BLANK, opens: like.opens, path: like.path, opensName: like.opensName, discount: like.discount } : first);
  const [errors, setErrors] = useState<{ name?: string; path?: string }>({});
  const [shop, setShop] = useState<{ books: any[]; pages: any[]; collections: any[]; discounts: any[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  const dirty = JSON.stringify(draft) !== JSON.stringify(first);
  useSettingsDirty("campaignLink", dirty);
  const set = (patch: Partial<Draft>) => { setDraft((d) => ({ ...d, ...patch })); setErrors({}); };

  const load = () => {
    setFailed(false);
    Promise.all([adminApi.getAllBooks(), adminApi.getPages(), adminApi.getCollections(), adminApi.getDiscounts()])
      .then(([books, pages, collections, discounts]) => setShop({ books, pages, collections, discounts }), () => setFailed(true));
  };
  useEffect(load, []);

  const choices = useMemo((): Choices => {
    const all = linkOptions({ books: shop?.books, pages: (shop?.pages || []).filter((p) => p.status === "published"), categories: settings?.design?.categories });
    const on: Record<string, boolean> = { "/": false, "/wishlist": false, "/account": false, "/track": false, "/book": bookings, "/events": ways.includes("events"), "/classes": ways.includes("classes"), "/support": ways.includes("giving") };
    return {
      product: all.filter((o) => o.id.startsWith("book:") && o.hint !== "Not on sale yet"),
      collection: [...shopCollections(shop?.collections || []).filter((c) => !c.hidden).map((c) => ({ id: `col:${c.id}`, value: `/collections/${c.slug}`, label: c.name, group: "Collections" })), ...all.filter((o) => o.id.startsWith("cat:"))],
      page: all.filter((o) => o.id.startsWith("page:") || (o.id.startsWith("fixed:") && on[o.value] !== false)),
    };
  }, [shop, settings, bookings, ways]);
  const codes = (shop?.discounts || []).filter((d) => d.method !== "automatic" && d.code && ["active", "scheduled"].includes(discountState(d).key));

  const slug = saved?.slug || campaignSlug(draft.name || "your link", taken);
  const leave = async () => { if (!dirty || await confirm({ title: "Leave without saving?", message: "Your changes to this link haven't been saved.", confirmLabel: "Leave without saving" })) onBack(); };
  const save = async () => {
    const name = draft.name.replace(/\s+/g, " ").trim();
    const path = draft.opens === "home" ? "/" : campaignPath(draft.path.replace(shopProfile.siteUrl, ""));
    const problems = {
      ...(name ? {} : { name: "Give it a name, so you can tell your links apart." }),
      ...(draft.opens === "home" || (path && path !== "/") ? {} : { path: draft.opens === "own" ? "Paste the address of a page on your own website." : "Pick what it opens." }),
    };
    setErrors(problems);
    if (problems.name || problems.path) return;
    setSaving(true);
    try {
      const done: CampaignLink = await adminApi.saveCampaignLink(saved?.slug || null, { ...draft, name, path, placeName: draft.place === "other" ? draft.placeName.trim() : "", opensName: draft.opens === "home" ? "" : draft.opens === "own" ? path : draft.opensName });
      setSaved(done);
      setDraft({ name: done.name, place: done.place, placeName: done.placeName, opens: done.opens, path: done.path, opensName: done.opensName, discount: done.discount });
      onSaved(done);
      toast.success("Saved");
    } catch (err) { toast.error(plainError(err, "That didn't save. Your choices are still on screen")); } finally { setSaving(false); }
  };

  const kinds: Array<[CampaignOpens, string]> = [["home", "Your home page"], ["product", w("A book")], ["collection", "A collection"], ["page", "Another page"], ["own", "Something else on your website"]];
  const list = draft.opens === "product" || draft.opens === "collection" || draft.opens === "page" ? choices[draft.opens] : null;
  const gone = !!list && !!draft.path && !list.some((o) => o.value === draft.path);
  return (
    <div className="es-page cl-new">
      <PageHead title={saved ? saved.name : "New link"} back={{ label: "Campaign links", onClick: () => { void leave(); } }} />
      <PageActions><PrimaryButton onClick={() => { void save(); }} disabled={saving || (!!saved && !dirty)}>{saving ? "Saving…" : "Save"}</PrimaryButton></PageActions>
      <div className="nl-two">
        <section className="nl-card" aria-label="The link">
          <TextField label="Name" value={draft.name} maxLength={CAMPAIGN_NAME_MAX} placeholder="Winter market poster" onChange={(e) => set({ name: e.target.value })} error={errors.name}
            hint={saved ? "The address stays the same, so anything you printed still works." : "The address is made from it, and stays the same once you save."} />
          <SelectField label="Where will people see it?" value={draft.place} onChange={(e) => set({ place: e.target.value as CampaignPlace })}>
            {(Object.keys(PLACES) as CampaignPlace[]).map((p) => <option key={p} value={p}>{PLACES[p].pick}</option>)}
          </SelectField>
          {draft.place === "other" && <TextField label="Where?" value={draft.placeName} maxLength={40} placeholder="Local paper" onChange={(e) => set({ placeName: e.target.value })} />}
          <SelectField label="What does it open?" value={draft.opens} onChange={(e) => set({ opens: e.target.value as CampaignOpens, path: e.target.value === "home" ? "/" : "", opensName: "" })}>
            {kinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </SelectField>
          {list && (
            <SelectField label={draft.opens === "product" ? w("Which book?") : draft.opens === "collection" ? "Which collection?" : "Which page?"} value={draft.path} error={errors.path}
              hint={shop && !list.length ? "There's nothing here to pick yet." : undefined} disabled={!shop && !failed}
              onChange={(e) => set({ path: e.target.value, opensName: w(list.find((o) => o.value === e.target.value)?.label || "") })}>
              <option value="">{shop || failed ? "Pick one" : "Loading…"}</option>
              {gone && <option value={draft.path}>{draft.opensName || draft.path}</option>}
              {list.map((o) => <option key={o.id} value={o.value}>{o.id.startsWith("fixed:") ? w(o.label) : o.label}</option>)}
            </SelectField>
          )}
          {draft.opens === "own" && <TextField label="Its address" value={draft.path} error={errors.path} placeholder={`${shopProfile.siteUrl}/…`} onChange={(e) => set({ path: e.target.value })} />}
          <SelectField label="Discount that fills itself in (optional)" value={draft.discount} onChange={(e) => set({ discount: e.target.value })}
            hint={shop && !codes.length && !draft.discount ? "Make a code in Discounts first to use one here." : undefined}>
            <option value="">None</option>
            {draft.discount && !codes.some((d) => String(d.code).toUpperCase() === draft.discount) && <option value={draft.discount}>{draft.discount}{shop ? ", not running now" : ""}</option>}
            {codes.map((d) => <option key={d.id} value={String(d.code).toUpperCase()}>{String(d.code).toUpperCase()}, {w(describeDiscount(d, shop?.books))}</option>)}
          </SelectField>
          {failed && <p className="cl-note">Your {w("books")}, pages and discounts couldn't be read. <button type="button" onClick={load}>Try again</button></p>}
        </section>
        <div className="nl-stage cl-stage">
          <figure><Qr slug={slug} faint={!saved} /><figcaption>{shownAddress(slug)}</figcaption></figure>
          {saved ? (
            <div className="cl-acts">
              <SecondaryButton onClick={() => { void copyText(addressOf(slug), "Link"); }}><Copy size={16} aria-hidden /> Copy link</SecondaryButton>
              <SecondaryButton onClick={() => { void print(slug); }}><Printer size={16} aria-hidden /> Print</SecondaryButton>
            </div>
          ) : <p>Save it, then copy or print it.</p>}
        </div>
      </div>
      {confirmNode}
    </div>
  );
}
