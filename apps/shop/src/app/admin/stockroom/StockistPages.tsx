// Stockroom › Stockists › Their pages (improvements plan, item 31): a page for each shop that carries the owner's work.
// A count they send waits as the first tile until it is added (their shelf, the sales and the shares follow), and an ask
// for more as the second. Off for every stockist at first. Server: functions/stockistPages.js.
import { useState } from "react";
import { deriveOnHand } from "@stockroom/inventory.js";
import { fmt, fmtD } from "@stockroom/money.js";

import type { PhotoFinder } from "../productPhotos";
import { Board, BoardTile, InitialsStack, Meter, Initials, ListCard, Photo, PhotoStack } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { ActionMenu, Dialog, EmptyState, ErrorState, LoadingState, PageHead, PrimaryButton, SecondaryButton, TextArea, TextField, useConfirm, useRisoToast } from "../riso/components";
import { copyWord, useShopWords } from "../shopWords";
import { fileCountLine, sendCopies } from "./stockistMoves";
import { stockistPagesApi, type AskedMore, type SentCount, type StockistPageLink } from "./stockistPagesApi";
import { stockistReceiptApi } from "./stockistReceipt";
import type { Stockist } from "./stockists";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import "./stockistPages.css";

type Row = Record<string, any>;
export type PagesState = StockistPageLink[] | "loading" | "error";
type Saved = (bookId: string, state: Row) => void;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const words = (e: unknown) => (e instanceof Error ? e.message : "That didn't save. Please try again.");
const listed = (items: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(items);
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA");
const dayWords = (iso: string) => (dayOf(iso) === dayOf(new Date().toISOString()) ? `Today, ${new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : fmtD(dayOf(iso)));

/** Saves one title's records through the stockroom, or throws words for the owner. */
async function saveBook(bookId: string, mutate: (s: Row) => Row, onSaved: Saved) {
  const result = await stockroomWriteApi.saveBookState(bookId, mutate);
  if (result.status !== "saved" && result.status !== "unchanged") throw new Error(describeResult(result).text);
  onSaved(bookId, result.state as Row);
}

function NoteDialog({ to, title, start, action, onClose, onSent }: { to: string; title: string; start: { subject: string; text: string }; action: string; onClose: () => void; onSent: (to: string) => Promise<void> | void }) {
  const [email, setEmail] = useState(to);
  const [text, setText] = useState(start.text);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const send = async () => {
    setBusy(true); setProblem("");
    try { await stockistReceiptApi.sendNote({ to: email.trim(), subject: start.subject, text }); await onSent(email.trim()); } catch (e) { setProblem(words(e)); setBusy(false); }
  };
  return (
    <Dialog open onClose={busy ? () => undefined : onClose} title={title}
      footer={<><SecondaryButton onClick={onClose} disabled={busy}>Cancel</SecondaryButton><PrimaryButton busy={busy} disabled={busy || !EMAIL.test(email.trim()) || !text.trim()} onClick={() => void send()}>{action}</PrimaryButton></>}>
      <div className="stp-form">
        <TextField label="To" type="email" value={email} placeholder="name@example.com" onChange={(e) => setEmail(e.target.value)} />
        <TextArea label="Message" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
        {problem && <p className="stp-problem" role="alert">{problem}</p>}
      </div>
    </Dialog>
  );
}

/** A shop counted its shelf: add it, or ask about it. */
export function CountTile({ shop, count, waiting, books, photoOf, onSaved, onDone }: { shop: Stockist; count: SentCount; waiting: number; books: Row[]; photoOf: PhotoFinder; onSaved: Saved; onDone: (said: string) => void }) {
  const w = useShopWords();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  const owed = count.unpriced ? "" : count.totals.map((t) => fmt(t.due, t.currency)).join(" + ");
  const items = listed(count.lines.map((l) => `${l.sold} ${l.title}`));
  const finish = (said: string) => onDone(waiting ? `${said} ${waiting === 1 ? "One more count is" : `${waiting} more counts are`} waiting.` : said);
  const add = async () => {
    if (busy) return;
    setBusy(true); setProblem("");
    try {
      const { paid } = await stockistPagesApi.take(shop.name, count.id);
      for (const line of count.lines) {
        const book = books.find((b) => String(b.id) === line.bookId);
        if (!book) throw new Error(`${line.title} isn't in your stock any more.`);
        await saveBook(line.bookId, fileCountLine(book, shop.name, count, line, paid), onSaved);
      }
      await stockistPagesApi.done(shop.name, count.id);
      finish(`${count.copies} sold at ${shop.name} added${paid ? ", and paid" : ""}.`);
    } catch (e) { setProblem(words(e)); setBusy(false); }
  };
  const byHand = async () => {
    setBusy(true);
    try { await stockistPagesApi.done(shop.name, count.id); finish(`${shop.name}'s count is put away.`); } catch (e) { setProblem(words(e)); setBusy(false); }
  };
  return (
    <BoardTile tone="apricot" title={<span className="stp-who"><Initials name={shop.name} plain /><span>{shop.name} counted its shelf<small>{dayWords(count.at)}</small></span></span>}>
      <div className="stp-count"><PhotoStack items={count.lines.slice(0, 3).map((l) => ({ src: photoOf({ id: l.bookId, title: l.title }), name: l.title }))} />
        <p className="rp-btile-big" data-size="name">{count.copies} sold{owed ? `, ${owed} ${count.paid ? "paid" : "to come"}` : ""}</p></div>
      <p className="rp-btile-line">{items}. {w("Add it and their shelf, your sales and the authors' shares all follow.")}</p>
      {problem && <p className="stp-bad" role="alert">{problem} <button type="button" disabled={busy} onClick={() => void byHand()}>I've added it myself</button></p>}
      <div className="rp-btile-foot"><PrimaryButton busy={busy} onClick={() => void add()}>Add it</PrimaryButton><SecondaryButton disabled={busy} onClick={() => setAsking(true)}>Ask about it</SecondaryButton></div>
      {asking && <NoteDialog to={shop.email} title={`Ask ${shop.name}`} action="Send" onClose={() => setAsking(false)}
        start={{ subject: "Your shelf count", text: `Hi ${shop.contact || shop.name},\n\nThanks for counting. You said ${items} sold.\n\nCould you check that for me? You can count again from your page any time.` }}
        onSent={async (to) => {
          // Not paid: the count goes back to them. A paid one stays until it is added.
          if (!count.paid) { await stockistPagesApi.clear(shop.name, count.id); finish(`Sent to ${to}. Their new count will show here.`); return; }
          setAsking(false); setProblem("");
        }} />}
    </BoardTile>
  );
}

/** A shop would like more: say how many go, and they are on its shelf. */
export function MoreTile({ shop, more, waiting, books, states, photoOf, onSaved, onDone }: { shop: Stockist; more: AskedMore; waiting: number; books: Row[]; states: Record<string, Row>; photoOf: PhotoFinder; onSaved: Saved; onDone: (said: string) => void }) {
  const w = useShopWords();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const total = more.lines.reduce((n, l) => n + l.qty, 0);
  const stock = (bookId: string) => { const book = books.find((b) => String(b.id) === bookId); return book ? Math.max(0, deriveOnHand(states[bookId] || {}, book)) : 0; };
  const [send, setSend] = useState<Record<string, string>>(() => Object.fromEntries(more.lines.map((l) => [l.bookId, String(Math.min(l.qty, stock(l.bookId)))])));
  const going = more.lines.map((l) => ({ ...l, qty: Number(send[l.bookId]) || 0 })).filter((l) => l.qty > 0);
  const short = more.lines.some((l) => (Number(send[l.bookId]) || 0) > stock(l.bookId));
  const go = async () => {
    setBusy(true); setProblem("");
    try {
      const id = Date.parse(more.at);
      for (const l of going) {
        const book = books.find((b) => String(b.id) === l.bookId);
        if (book) await saveBook(l.bookId, sendCopies(book, shop.name, { qty: l.qty, date: dayOf(new Date().toISOString()), notes: "Asked for on their page", id }), onSaved);
      }
      await stockistPagesApi.moreDone(shop.name, more.at);
      onDone(going.length ? `${listed(going.map((l) => `${l.qty} ${l.title}`))} on ${shop.name}'s shelf.` : `${shop.name}'s ask is put away.`);
    } catch (e) { setProblem(words(e)); setBusy(false); }
  };
  return (
    <BoardTile tone="sky" title={`${shop.name} wants more`} aside={waiting ? `${waiting} more waiting` : undefined} phone>
      <p className="rp-btile-big">{total} <small>{copyWord(w, total)}</small></p>
      <p className="rp-btile-line">{listed(more.lines.map((l) => `${l.qty} ${l.title}`))}</p>
      <div className="rp-btile-foot"><PrimaryButton onClick={() => setOpen(true)}>Send them</PrimaryButton></div>
      {open && (
        <Dialog open onClose={busy ? () => undefined : () => setOpen(false)} title={`Send to ${shop.name}`}
          footer={<><SecondaryButton onClick={() => setOpen(false)} disabled={busy}>Cancel</SecondaryButton><PrimaryButton busy={busy} disabled={busy || short} onClick={() => void go()}>{going.length ? "Put them on their shelf" : "Send nothing"}</PrimaryButton></>}>
          <ul className="stp-send">
            {more.lines.map((l) => (
              <li key={l.bookId}><Photo src={photoOf({ id: l.bookId, title: l.title })} name={l.title} size={48} />
                <div><b>{l.title}</b><span data-warn={(Number(send[l.bookId]) || 0) > stock(l.bookId) || undefined}>They asked for {l.qty}. You have {stock(l.bookId)}.</span></div>
                <input aria-label={`How many ${l.title} to send`} inputMode="numeric" value={send[l.bookId]} onFocus={(e) => e.target.select()} onChange={(e) => setSend({ ...send, [l.bookId]: e.target.value.replace(/\D/g, "").slice(0, 5) })} /></li>
            ))}
          </ul>
          {problem && <p className="stp-problem" role="alert">{problem}</p>}
        </Dialog>
      )}
    </BoardTile>
  );
}

/** Every stockist and its page: give one, copy its link, ask for a count, or close it. */
export function StockistPagesView({ stockists, pages, onPages, onRetry, onBack }: { stockists: Stockist[]; pages: PagesState; onPages: (change: (list: StockistPageLink[]) => StockistPageLink[]) => void; onRetry?: () => void; onBack: () => void }) {
  const w = useShopWords();
  const toast = useRisoToast();
  const [busy, setBusy] = useState("");
  const [asking, setAsking] = useState<{ shop: Stockist; url: string; fresh: boolean } | null>(null);
  const [ask, confirmNode] = useConfirm();
  const head = <PageHead title="Their pages" description="Each shop counts its shelf, pays you and asks for more. Only people with the link can open it." back={{ label: "Stockists", onClick: onBack }} />;
  if (pages === "error") return <>{head}<ErrorState title="Their pages didn't load" description="Check your connection, then try again." onRetry={onRetry} /></>;
  if (pages === "loading") return <>{head}<LoadingState label="Opening their pages…" /></>;
  const run = async (shop: Stockist, step: () => Promise<void>) => {
    setBusy(shop.key);
    try { await step(); } catch (e) { toast(words(e), { tone: "err" }); }
    setBusy("");
  };
  const give = (shop: Stockist) => run(shop, async () => {
    const page = await stockistPagesApi.open(shop.name, shop.titles.map((t) => t.bookId));
    onPages((list) => { const was = list.find((p) => p.key === shop.key); return [...list.filter((p) => p.key !== shop.key), { countedAt: "", count: null, more: null, ...was, ...page }]; });
    setAsking({ shop, url: page.url, fresh: true });
  });
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { toast("Couldn't copy the link. Try again.", { tone: "err" }); } };
  const close = async (shop: Stockist) => {
    if (!(await ask({ title: `Close ${shop.name}'s page?`, message: "Their link stops working. You can give them a new one any time.", confirmLabel: "Close it" }))) return;
    await run(shop, async () => { await stockistPagesApi.close(shop.name); onPages((list) => list.filter((p) => p.key !== shop.key)); });
  };
  const renew = async (shop: Stockist) => {
    if (await ask({ title: "Make a new link?", message: `The link ${shop.name} has now stops working.`, confirmLabel: "Make a new link" })) await give(shop);
  };
  const pageOf = (s: Stockist) => pages.find((p) => p.key === s.key);
  const withPage = stockists.filter(pageOf);
  const asked = stockists.filter((s) => pageOf(s)?.more);
  return (
    <div className="rp-sk">
      {head}
      {stockists.length ? <>
        <Board label="Their pages at a glance">
          <BoardTile title="Shops with their own page" media={<TileArt name="store" />} tone="lilac">
            <p className="rp-btile-big">{withPage.length} <small>of {stockists.length}</small></p>
            <Meter value={withPage.length} of={stockists.length} label={`${withPage.length} of ${stockists.length} have a page`} />
            <p className="rp-btile-note">{withPage.length < stockists.length ? "Give the others a page and they count, pay and reorder without an email back and forth." : "Every stockist can count, pay and reorder on their own page."}</p>
          </BoardTile>
          <BoardTile title="Asked for more" tone={asked.length ? "apricot" : undefined} phone>
            <p className="rp-btile-big">{asked.length}</p>
            {asked.length ? <div className="rp-btile-foot"><InitialsStack names={asked.map((s) => s.name)} /></div> : <p className="rp-btile-note">When a shop wants more, it shows here.</p>}
          </BoardTile>
          <BoardTile title="Shelves counted" art="shelf" tone="sky">
            <p className="rp-btile-big">{withPage.filter((s) => pageOf(s)?.countedAt).length}</p>
            <p className="rp-btile-note">counted by the shops themselves</p>
          </BoardTile>
        </Board>
        <ListCard label="Their pages">
          <ul className="stp-list">
            {stockists.map((s) => {
              const page = pages.find((p) => p.key === s.key);
              return (
                <li key={s.key}>
                  <Initials name={s.name} />
                  <div><b>{s.name}</b>{s.city && <span>{s.city}</span>}</div>
                  <p>{!page ? "No page yet" : page.countedAt ? `Counted ${dayWords(page.countedAt).replace("Today", "today")}` : "Not counted yet"}</p>
                  <span className="stp-acts">
                    {page ? <>
                      <SecondaryButton size="sm" disabled={!!busy} onClick={() => setAsking({ shop: s, url: page.url, fresh: !page.countedAt })} aria-label={`Ask ${s.name} for a count`}>Ask for a count</SecondaryButton>
                      <ActionMenu label={`More for ${s.name}'s page`} actions={[
                        { label: "Copy the link", onSelect: () => void copy(page.url) }, { label: "See the page", onSelect: () => { window.open(page.url, "_blank", "noopener"); } },
                        { label: "Make a new link", onSelect: () => void renew(s) }, { label: "Close the page", onSelect: () => void close(s) },
                      ]} />
                    </> : <SecondaryButton size="sm" busy={busy === s.key} disabled={!!busy} onClick={() => void give(s)} aria-label={`Give ${s.name} a page`}>Give them a page</SecondaryButton>}
                  </span>
                </li>
              );
            })}
          </ul>
        </ListCard>
      </> : <EmptyState title="No stockists yet" description="Add a stockist first, then give them a page." />}
      {asking && <NoteDialog to={asking.shop.email} title={asking.fresh ? `${asking.shop.name}'s page is ready` : `Ask ${asking.shop.name} for a count`} action="Email the link" onClose={() => setAsking(null)}
        start={{ subject: asking.fresh ? "Your page for counting your shelf" : "Could you count your shelf?", text: `Hi ${asking.shop.contact || asking.shop.name},\n\n${asking.fresh ? w("Here is your own page. Tell us how many copies are left on your shelf, and it works out what sold and what's owed. You can pay by card there, or later, and ask for more.") : w("Could you tell us how many copies are left on your shelf? It takes a minute on your page.")}\n\n${asking.url}\n\nAnyone with this link can open it, so please keep it to yourselves.` }}
        onSent={(to) => { setAsking(null); toast(`Sent to ${to}`); }} />}
      {confirmNode}
    </div>
  );
}
