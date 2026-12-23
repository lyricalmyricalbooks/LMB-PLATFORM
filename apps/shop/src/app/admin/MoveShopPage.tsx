// Settings › Move your shop: one page for everything that can come over from an old shop. First it says what would come
// across (nothing is saved), then each part opens its own window, which shows every line before the owner says yes and
// can take it back. The windows are the same ones Books, Customers and Orders already use.
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Check, Gift, Link2, Newspaper, Package, ReceiptText, Search, Tag, Users } from "lucide-react";
import { adminApi } from "./api";
import { readOldLinks, readOldShopAddress } from "./oldShopApi";
import { checkOldLinks } from "./oldLinks";
import { reportProducts, type ProductReport } from "./moveReport";
import { planDiscounts, planPosts } from "./moveImports";
import { PrimaryButton, SecondaryButton, SectionCard, StatusBadge, TextField } from "./riso/components";
import { Board, BoardTile } from "./riso/board";
import { StIcon } from "./settingsBoards";
import { SPREADSHEET_ACCEPT, readSpreadsheet } from "./spreadsheetFile";
import { jumpWhenShown } from "./settingsLayout";
import { useShopWords } from "./shopWords";
import type { FirstWeekDoc } from "./firstWeek";
import type { MoveStepId } from "./moveProgress";
import { MoveListDialog, type MovePreview } from "./MoveListDialog";

const BookImportDialog = lazy(() => import("./BookImportDialog").then((m) => ({ default: m.BookImportDialog })));
const CustomerMoveDialog = lazy(() => import("./ShopMoveDialogs").then((m) => ({ default: m.CustomerMoveDialog })));
const PastOrdersDialog = lazy(() => import("./PastOrdersDialog").then((m) => ({ default: m.PastOrdersDialog })));

type Window = "products" | "customers" | "orders" | "discounts" | "posts" | null;
interface Report { host: string; products: ProductReport | null; oldPages: number; missing: number; notes: string[] }

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

export function MoveShopPage() {
  const w = useShopWords();
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [open, setOpen] = useState<Window>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [doc, setDoc] = useState<FirstWeekDoc | null>(null);

  const reload = () => {
    adminApi.getAllBooks().then(setBooks).catch(() => {});
    adminApi.getFirstWeek().then(setDoc).catch(() => {});
  };
  useEffect(reload, []);

  async function check(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !address.trim()) return;
    setBusy(true); setError(""); setReport(null);
    const at = address.trim();
    const [shop, links] = await Promise.allSettled([readOldShopAddress(at), readOldLinks(at)]);
    try {
      if (shop.status === "rejected" && links.status === "rejected") throw shop.reason;
      let missing = 0, oldPages = 0, host = at;
      if (links.status === "fulfilled") {
        const [all, pages, settings] = await Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getPages(), adminApi.getSettings()]);
        const redirects = await adminApi.getRedirects();
        const found = checkOldLinks(links.value.paths, { books: all, pages: pages as any[], settings, redirects });
        oldPages = found.length;
        missing = found.filter((l) => l.state === "missing").length;
        host = links.value.host;
      }
      let products: ProductReport | null = null;
      const notes: string[] = [];
      if (shop.status === "fulfilled") { products = reportProducts(shop.value.csv); host = shop.value.host; notes.push(...shop.value.notes); }
      else notes.push("The products couldn't be read from that address. Bring them over with your old shop's product file instead.");
      if (links.status === "rejected") notes.push("The old pages couldn't be listed from that address.");
      setReport({ host, products, oldPages, missing, notes });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That address couldn't be read. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  }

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

  return (
    <div className="rp-stack" style={{ gap: 16, maxWidth: 880 }}>
      <Board label="See what comes across" wide>
        <BoardTile title="See what comes across" tone="sky">
          <p className="rp-btile-line">We look at your old shop. Nothing is saved.</p>
          <form className="st-ask" onSubmit={(e) => void check(e)}>
            <div>
              <TextField label="Your old shop's web address" placeholder="yourshop.com" inputMode="url" autoComplete="url" value={address}
                error={error || undefined} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <PrimaryButton type="submit" icon={<Search size={16} aria-hidden />} busy={busy} disabled={busy || !address.trim()}>Check my old shop</PrimaryButton>
          </form>
          {busy && <p className="rp-btile-note" role="status">Reading your shop. A big one can take up to a minute.</p>}
          {report && (
            <div role="status">
              <div className="st-figures">
                {report.products && <Figure n={report.products.products} label={w("books ready to come over")} />}
                {report.products && <Figure n={report.products.noPhoto} label="without a photo" />}
                <Figure n={report.missing} label={`old links need a redirect${report.oldPages ? ` (of ${report.oldPages.toLocaleString("en")})` : ""}`} />
              </div>
              {[...(report.products?.problems || []), ...report.notes].map((n, i) => <p key={i} className="rp-btile-note">{n}</p>)}
              {report.missing > 0 && <p className="rp-btile-note">Bring your products over first, then check {plural(report.missing, "link")} under Pages and old links.</p>}
            </div>
          )}
        </BoardTile>
      </Board>

      <SectionCard title="Bring it over" description="Each part shows every line before anything is saved, and can be taken back.">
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
      </SectionCard>

      <Suspense fallback={null}>
        {open === "products" && <BookImportDialog books={books} onClose={close} onDone={reload} />}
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

function Figure({ n, label }: { n: number; label: string }) {
  return <div><strong>{n.toLocaleString("en")}</strong>{label}</div>;
}
