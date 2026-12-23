// Settings › Move your shop: the same path setup opens (move/MovePath.tsx), for an old shop brought over later or in
// parts. Under it, each part's own window, for a file with something unusual in it; the windows are the ones Books,
// Customers and Orders already use.
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Check, Gift, Link2, Newspaper, Package, ReceiptText, Tag, Users } from "lucide-react";
import { shopProfile } from "../../lib/shopProfile";
import { adminApi } from "./api";
import type { FirstWeekDoc } from "./firstWeek";
import { planDiscounts, planPosts } from "./moveImports";
import { MoveListDialog, type MovePreview } from "./MoveListDialog";
import type { MoveStepId } from "./moveProgress";
import { MovePath } from "./move/MovePath";
import { OpenerShopContext, type OpenerShop } from "./overview/openerShop";
import { publicAddress } from "./overview/publicAddress";
import { SetupPage } from "./overview/SetupPage";
import { LoadingState, SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import { currentSells } from "./sells";
import { leadSideOf, shopKindOf } from "./servicesSetup";
import { StIcon } from "./settingsBoards";
import { jumpWhenShown } from "./settingsLayout";
import { useShopWords } from "./shopWords";
import { SPREADSHEET_ACCEPT, readSpreadsheet } from "./spreadsheetFile";

const BookImportDialog = lazy(() => import("./BookImportDialog").then((m) => ({ default: m.BookImportDialog })));
const CustomerMoveDialog = lazy(() => import("./ShopMoveDialogs").then((m) => ({ default: m.CustomerMoveDialog })));
const PastOrdersDialog = lazy(() => import("./PastOrdersDialog").then((m) => ({ default: m.PastOrdersDialog })));

type Window = "products" | "customers" | "orders" | "discounts" | "posts" | null;

/** What the move's pages know about the shop, as setup's do (openerShop.ts). */
function shopOf(settings: any, doc: FirstWeekDoc | null, books: any[]): OpenerShop {
  return {
    name: settings?.info?.name || shopProfile.name, address: publicAddress(settings).replace(/^https?:\/\//, "").replace(/\/$/, ""), look: null,
    sells: currentSells(doc) || null, groups: [], kind: shopKindOf(doc as any), lead: leadSideOf(doc as any), settings, books,
  };
}

export function MoveShopPage() {
  const w = useShopWords();
  const [open, setOpen] = useState<Window>(null);
  const [onePart, setOnePart] = useState(false);
  const [books, setBooks] = useState<any[] | null>(null);
  const [settings, setSettings] = useState<any>(undefined);
  const [doc, setDoc] = useState<FirstWeekDoc | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  const reload = () => {
    setFailed(false);
    adminApi.getAllBooks().then(setBooks).catch(() => setFailed(true));
    adminApi.getSettings().then((s: any) => setSettings(s ?? {})).catch(() => setFailed(true));
    adminApi.getFirstWeek().then(setDoc).catch(() => setDoc((was) => was ?? null));
  };
  useEffect(reload, []);

  const goTo = (hash: string, anchor?: string) => { window.location.hash = hash; if (anchor) jumpWhenShown(anchor); };
  const came = (id: MoveStepId) => !!doc?.done?.[id];

  const parts: { key: string; icon: ReactNode; tone: "mint" | "sky" | "lilac"; title: string; why: string; done?: boolean; action: string; run: () => void }[] = [
    { key: "products", icon: <Package size={18} />, tone: "sky", title: "Products", why: "Your product file or your old shop's address. They arrive as drafts.", done: came("move-books"), action: "Bring over", run: () => setOpen("products") },
    { key: "customers", icon: <Users size={18} />, tone: "lilac", title: "Customers", why: "Your customer file. Nobody is emailed.", done: came("move-customers"), action: "Bring over", run: () => setOpen("customers") },
    { key: "orders", icon: <ReceiptText size={18} />, tone: "mint", title: "Past orders", why: "Kept as history: they count in your reports and change no stock.", done: came("move-orders"), action: "Bring over", run: () => setOpen("orders") },
    { key: "giftCards", icon: <Gift size={18} />, tone: "mint", title: "Gift cards", why: "Cards people already hold keep working here.", done: came("move-giftcards"), action: "Open Gift cards", run: () => goTo("#giftCards") },
    { key: "discounts", icon: <Tag size={18} />, tone: "mint", title: "Discount codes", why: "Codes your customers already know, with their limits and end dates.", action: "Bring over", run: () => setOpen("discounts") },
    { key: "posts", icon: <Newspaper size={18} />, tone: "sky", title: "Blog posts", why: "Arrive as drafts for you to read and publish.", action: "Bring over", run: () => setOpen("posts") },
    { key: "links", icon: <Link2 size={18} />, tone: "sky", title: "Pages and old links", why: "So nothing old lands on page not found.", done: came("move-links"), action: "Open", run: () => goTo("#design", "gs-redirects") },
  ];

  const readDiscounts = async (file: File): Promise<MovePreview> => {
    const [{ text }, have] = await Promise.all([readSpreadsheet(file), adminApi.getDiscounts()]);
    const plan = planDiscounts(text, have.map((d: any) => d.code).filter(Boolean));
    return {
      problem: plan.problem, skipped: plan.skipped,
      items: plan.lines.map((l) => ({ key: l.code, title: l.code, detail: l.summary, save: async () => (await adminApi.saveDiscount(l.record)).id })),
    };
  };
  const readPosts = async (file: File): Promise<MovePreview> => {
    const sheet = /\.(xlsx|xls|ods)$/i.test(file.name);
    const [text, have] = await Promise.all([sheet ? readSpreadsheet(file).then((r) => r.text) : file.text(), adminApi.getPosts()]);
    const plan = planPosts(text, have.map((p) => p.slug));
    return {
      problem: plan.problem, skipped: plan.skipped,
      items: plan.lines.map((l) => ({ key: l.slug, title: l.title, detail: "Draft", save: async () => (await adminApi.createPost(l.data as any)).id })),
    };
  };
  const close = () => { setOpen(null); reload(); };

  const ready = books !== null && settings !== undefined && doc !== undefined;
  const shop = ready ? shopOf(settings, doc, books) : null;

  return (
    <div className="rp-stack mv-settings" style={{ gap: 16 }}>
      {shop ? (
        <OpenerShopContext.Provider value={shop}>
          <SetupPage><MovePath books={books} settings={settings} sells={shop.sells} services={shop.kind !== "products"} servicesOnly={shop.kind === "services"} onChanged={reload} /></SetupPage>
        </OpenerShopContext.Provider>
      ) : failed ? (
        <SectionCard title="Move your shop" collapsible={false}>
          <p role="alert" className="rp-hint" style={{ margin: "0 0 12px", color: "var(--rp-danger)" }}>Your shop couldn't be read. Check your connection.</p>
          <SecondaryButton onClick={reload}>Try again</SecondaryButton>
        </SectionCard>
      ) : <LoadingState label="Opening your shop…" />}

      <button type="button" className="rp-link-btn mv-onepart" aria-expanded={onePart} onClick={() => setOnePart(!onePart)}>{onePart ? "Hide the single parts" : "Bring just one part instead"}</button>
      {onePart && <SectionCard title="One part at a time" description="Every line shows before anything is saved." collapsible={false}>
        {parts.some((p) => p.done) && <div className="st-steps" aria-hidden="true">{parts.map((p) => <i key={p.key} data-on={p.done || undefined} />)}</div>}
        <ul className="st-rows">
          {parts.map((p) => (
            <li key={p.key} className="st-row">
              <StIcon tone={p.tone}>{p.icon}</StIcon>
              <span className="st-row-words"><strong>{w(p.title)}</strong><small>{w(p.why)}</small></span>
              <span className="st-row-side">
                {p.done && <StatusBadge tone="success" glyph={false}><Check size={13} aria-hidden /> Came over</StatusBadge>}
                <SecondaryButton size="sm" aria-label={`${p.action}: ${p.title}`} onClick={p.run}>{p.action}</SecondaryButton>
              </span>
            </li>
          ))}
        </ul>
      </SectionCard>}

      <Suspense fallback={null}>
        {open === "products" && <BookImportDialog books={books ?? []} onClose={close} onDone={reload} />}
        {open === "customers" && <CustomerMoveDialog onClose={close} onDone={reload} />}
        {open === "orders" && <PastOrdersDialog onClose={close} onDone={reload} />}
      </Suspense>
      {open === "discounts" && <MoveListDialog id="discounts" title="Bring discount codes over" description="Your old shop's discount code file (CSV or Excel)." noun="code" nouns="codes"
        accept={SPREADSHEET_ACCEPT} read={readDiscounts} remove={(id) => adminApi.deleteDiscount(id)} after="They work at checkout now." onClose={close} />}
      {open === "posts" && <MoveListDialog id="posts" title="Bring blog posts over" description="Your old shop's blog export (JSON, feed, CSV or Excel)." noun="post" nouns="posts"
        accept={`${SPREADSHEET_ACCEPT},.json,.xml,.rss,.atom`} read={readPosts} remove={(id) => adminApi.deletePost(id)} after="They're drafts: publish the ones you want." onClose={close} />}
    </div>
  );
}
