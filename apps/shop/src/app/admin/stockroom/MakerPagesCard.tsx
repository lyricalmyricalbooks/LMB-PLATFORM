// Bookkeeping › Shares and royalties › A page for each artist (improvements plan, item 27): the owner opens a private
// page for one maker, copies or emails its link, says when they'll be paid, or closes it. Off for everyone at first.
import { useEffect, useMemo, useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import { Dialog, PrimaryButton, SecondaryButton, StatusBadge, TextField, useConfirm } from "../riso/components";
import { Initials, PhotoStack } from "../riso/board";
import { usePhotoFinder } from "../productPhotos";
import { FormToggle } from "../riso/FormKit";
import { useShopWords } from "../shopWords";
import { makerPagesApi, type MakerPageLink } from "./makerPagesApi";
import { makersOf } from "./makerView";
import { stockistReceiptApi } from "./stockistReceipt";
import "./makerPages.css";

type Row = Record<string, any>;
type Maker = ReturnType<typeof makersOf>[number];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The maker's address, when the stockroom already has one on their books. */
export const makerEmail = (books: Row[], titles: string[]): string =>
  books.filter((b) => titles.includes(String(b.title || b.id))).map((b) => String(b.authorEmail || "").trim()).find((e) => EMAIL.test(e)) || "";

function MakerDialog({ maker, page, email: known, onChange, onClose }: { maker: Maker; page: MakerPageLink | null; email: string; onChange: (page: MakerPageLink | null) => void; onClose: () => void }) {
  const [busy, setBusy] = useState("");
  const [payday, setPayday] = useState(page?.payday || "");
  const [email, setEmail] = useState(known);
  const [ask, confirmNode] = useConfirm();
  const run = async (what: string, step: () => Promise<void>) => {
    setBusy(what);
    try { await step(); } catch (err: any) { toast.error(err?.message || "That didn't save. Please try again."); }
    setBusy("");
  };
  const turn = (on: boolean) => run("turn", async () => {
    if (on) onChange(await makerPagesApi.open(maker.name));
    else { await makerPagesApi.close(maker.name); setPayday(""); onChange(null); }
  });
  const renew = async () => {
    if (!(await ask({ title: "Make a new link?", message: `The link ${maker.name} has now stops working.`, confirmLabel: "Make a new link" }))) return;
    await run("new", async () => { onChange(await makerPagesApi.open(maker.name)); toast.success("New link ready"); });
  };
  const saveDay = () => run("day", async () => { await makerPagesApi.payday(maker.name, payday); onChange({ ...page!, payday }); toast.success("Saved"); });
  const copy = async () => {
    try { await navigator.clipboard.writeText(page!.url); toast.success("Link copied"); }
    catch { toast.error("Couldn't copy. Select the link and copy it instead."); }
  };
  const send = () => run("send", async () => {
    await stockistReceiptApi.sendNote({ to: email.trim(), subject: "Your private page: what sold and what we owe you", text: `Hi ${maker.name},\n\nHere is your private page. It shows what sold this year, what we owe you and what we've paid. It's always up to date.\n\n${page!.url}\n\nAnyone with this link can open it, so keep it to yourself.` });
    toast.success(`Sent to ${email.trim()}`);
  });
  return (
    <Dialog open onClose={onClose} title={`${maker.name}'s page`} footer={<PrimaryButton onClick={onClose}>Done</PrimaryButton>}>
      <div className="mp-dialog">
        <FormToggle label="Private page" hint="What sold, what you owe them and what you've paid." checked={!!page} disabled={!!busy} onChange={(on) => void turn(on)} />
        {page && <>
          <div className="mp-line">
            <TextField label="Link" readOnly value={page.url} onFocus={(e) => e.target.select()} />
            <SecondaryButton icon={<Copy size={15} aria-hidden />} onClick={() => void copy()}>Copy</SecondaryButton>
          </div>
          <p className="mp-links">
            <a href={page.url} target="_blank" rel="noreferrer noopener">See the page <ExternalLink size={13} aria-hidden="true" /><span className="rp-sr-only"> (opens a new tab)</span></a>
            <button type="button" disabled={!!busy} onClick={() => void renew()}>Make a new link</button>
          </p>
          <div className="mp-line">
            <TextField label="Email it to them" type="email" value={email} placeholder="name@example.com" onChange={(e) => setEmail(e.target.value)} />
            <SecondaryButton busy={busy === "send"} disabled={!!busy || !EMAIL.test(email.trim())} onClick={() => void send()}>Send</SecondaryButton>
          </div>
          <div className="mp-line">
            <TextField label="Next payday (optional)" type="date" value={payday} onChange={(e) => setPayday(e.target.value)} />
            <SecondaryButton busy={busy === "day"} disabled={!!busy || payday === page.payday} onClick={() => void saveDay()}>Save</SecondaryButton>
          </div>
        </>}
      </div>
      {confirmNode}
    </Dialog>
  );
}

export function MakerPagesCard({ books }: { books: Row[] }) {
  const w = useShopWords();
  const makers = useMemo(() => makersOf(books), [books]);
  const [pages, setPages] = useState<MakerPageLink[] | null | "hidden" | "error">(null);
  const [open, setOpen] = useState("");
  const photoOf = usePhotoFinder();
  const load = () => { setPages(null); makerPagesApi.list().then(setPages, (err) => setPages(err?.code === "owner_only" ? "hidden" : "error")); };
  useEffect(() => { if (makers.length) load(); }, [makers.length]);
  if (!makers.length || pages === "hidden") return null;
  const pageOf = (key: string) => (Array.isArray(pages) ? pages.find((p) => p.key === key) || null : null);
  const chosen = makers.find((m) => m.key === open);
  return (
    <section className="rp-card mp-card" aria-labelledby="mp-title">
      <h2 id="mp-title">{w("A page for each author")}</h2>
      <p className="rp-hint">{w("Their sales, what you owe them and what you've paid. Only people with the link can open it.")}</p>
      {pages === "error" ? <p className="mp-error" role="alert">This couldn't be loaded. <button type="button" onClick={load}>Try again</button></p> : (
        <ul className="mp-list" aria-busy={pages === null}>
          {makers.map((m) => (
            <li key={m.key}>
              <Initials name={m.name} size={44} />
              <div><strong>{m.name}</strong><span>{m.titles.length === 1 ? m.titles[0] : `${m.titles.length} titles`}</span></div>
              <span className="mp-photos"><PhotoStack items={m.titles.map((title) => ({ src: photoOf({ title }), name: title }))} size={40} /></span>
              {pageOf(m.key) && <StatusBadge tone="success">On</StatusBadge>}
              <SecondaryButton size="sm" disabled={pages === null} onClick={() => setOpen(m.key)} aria-label={`${pageOf(m.key) ? "Manage" : "Set up"} ${m.name}'s page`}>{pageOf(m.key) ? "Manage" : "Set up"}</SecondaryButton>
            </li>
          ))}
        </ul>
      )}
      {chosen && <MakerDialog key={chosen.key} maker={chosen} page={pageOf(chosen.key)} email={makerEmail(books, chosen.titles)} onClose={() => setOpen("")}
        onChange={(page) => setPages((prev) => [...(Array.isArray(prev) ? prev : []).filter((p) => p.key !== chosen.key), ...(page ? [page] : [])])} />}
    </section>
  );
}
