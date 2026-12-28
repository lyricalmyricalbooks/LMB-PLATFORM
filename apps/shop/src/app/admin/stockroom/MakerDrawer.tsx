// Tax & Bookkeeping › Shares and royalties › one maker (round two, 24 December 2026): what they are owed and every payment
// with its Undo, what they made and their part of it, and their details with the private page they can open.
import { Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { fmt } from "@stockroom/money.js";

import type { PhotoFinder } from "../productPhotos";
import { FilterTabs, Initials, Photo } from "../riso/board";
import { ActionMenu, Drawer, GhostButton, PrimaryButton, SecondaryButton, useConfirm } from "../riso/components";
import { FormField, FormToggle } from "../riso/FormKit";
import { aheadOnly, progressWords, undoPayment, type Maker, type MakerPaymentRow, type MakerProduct } from "./makers";
import type { MakerPageLink } from "./makerPagesApi";
import { makerPagesApi } from "./makerPagesApi";
import type { SaveNote } from "./saveTaxCenter";
import { stockistReceiptApi } from "./stockistReceipt";
import { EMAIL, PAY_KINDS, type MakerDetails, type PayKind } from "./yearSlips";
import { longDay, type SaveState } from "./MakerWindows";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";
import { AmountInput } from "../riso/AmountInput";

export type DrawerTab = "money" | "made" | "details";
export type Pages = MakerPageLink[] | null | "hidden" | "error";
const plainError = (e: unknown, other: string) => (e instanceof Error && e.message ? e.message : other);

export function MakerDrawer({ maker, details, tab: first = "money", pages, photoOf, shop, onPages, onPay, onBack, onAdd, onShare, onDetails, onState, onOpenBook, onClose }: {
  maker: Maker; details: MakerDetails; tab?: DrawerTab; pages: Pages; photoOf: PhotoFinder; shop: string; onPages: (pages: MakerPageLink[]) => void;
  /** All left out for a bookkeeper, who only reads. */ onPay?: () => void; onBack?: () => void; onAdd?: () => void; onShare?: (id: string, percent: number) => Promise<string>; onDetails?: (change: Partial<MakerDetails>) => Promise<SaveNote>; onState?: SaveState;
  onOpenBook?: (bookId: string) => void; onClose: () => void;
}) {
  const [tab, setTab] = useState<DrawerTab>(first), [busy, setBusy] = useState(""), [note, setNote] = useState<SaveNote | null>(null);
  const [ask, confirmNode] = useConfirm();
  const money = (n: number) => fmt(n, maker.currency), name = maker.name || "No name", ahead = aheadOnly(maker), progress = progressWords(maker);

  async function undo(p: MakerPaymentRow) {
    if (!onState || !(await ask({ title: "Undo this payment?", message: p.settled ? `${money(Math.abs(p.moved))} on ${longDay(p.date)} comes off, and what it cleared is owed again.` : `${money(p.moved)} on ${longDay(p.date)} comes off what you’ve paid.`, confirmLabel: "Undo it" }))) return;
    setBusy(p.id); setNote({ tone: "busy", text: "Saving…" });
    try {
      const r = await stockroomWriteApi.saveBookState(p.bookId, undoPayment(p.id) as any), said = describeResult(r);
      if (r.status === "saved" || r.status === "unchanged") { onState(p.bookId, r.state as any); setNote({ tone: said.tone, text: said.tone === "ok" ? "Payment undone." : said.text }); } else setNote({ tone: "error", text: said.text });
    } catch (e) { setNote({ tone: "error", text: plainError(e, "That didn’t save. Nothing was changed.") }); }
    setBusy("");
  }
  const held = maker.products.reduce((n, p) => n + p.holds, 0), debt = maker.products.reduce((n, p) => n + p.debt, 0), costs = maker.products.reduce((n, p) => n + p.costs, 0);

  return (
    <Drawer open onClose={onClose} title={name} mark={{ node: <Initials name={name} size={48} plain /> }} description={maker.products.length === 1 ? maker.products[0].title : `${maker.products.length} products`}
      footer={tab === "money" && onPay ? <>{onBack && maker.owed < 0 && !ahead && <SecondaryButton onClick={onBack}>They paid you</SecondaryButton>}<PrimaryButton onClick={onPay}>{maker.owed > 0 ? `Pay ${name}` : "Pay ahead"}</PrimaryButton></> : tab === "made" && onAdd ? <PrimaryButton onClick={onAdd}>Add a product</PrimaryButton> : undefined}>
      <FilterTabs<DrawerTab> label="Show" value={tab} onChange={(t) => { setTab(t); setNote(null); }} tabs={[{ id: "money", label: "Money" }, { id: "made", label: "What they made", count: maker.products.length }, ...(maker.key ? [{ id: "details" as const, label: "Details" }] : [])]} />
      {note && <p className="rp-sr-save rp-mk-note" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
      {tab === "money" && <>
        <div className="rp-mk-owed">
          <strong>{money(Math.abs(maker.owed))}</strong>
          <p>{maker.clash ? "Two payments overlap. Undo the wrong one below." : maker.owed > 0 ? "owed to them" : maker.owed < 0 ? ahead ? "paid ahead. Their next sales earn it back." : "they owe you" : "Nothing is owed either way."}</p>
          <span className="rp-mk-track" aria-hidden="true"><i style={{ width: `${Math.min(100, progress.part * 100)}%` }} /></span>
          <small>{progress.text}</small>
          {(held > 0 || costs > 0 || debt > 0) && <ul>{costs > 0 && <li>Includes {money(costs)} of costs to pay them back.</li>}{held > 0 && <li>They hold {money(held)} of yours from sales they made.</li>}{debt > 0 && <li>They owe you {money(debt)} of other money.</li>}</ul>}
        </div>
        <h3 className="rp-ex-sub">Payments</h3>
        {maker.payments.length ? <ul className="rp-ex-list">{maker.payments.map((p) => (
          <li key={`${p.bookId}:${p.id}`} className="rp-ex-row" data-side=""><Photo src={photoOf({ id: p.bookId, title: p.title })} name={p.title} size={40} />
            <span className="rp-ex-what"><b>{p.date ? longDay(p.date) : "No day given"}</b><small>{[p.title, p.method && `by ${p.method}`, p.notes].filter(Boolean).join(", ")}</small></span>
            <span className="rp-ex-sum"><b>{p.moved < 0 ? `${money(-p.moved)} to you` : money(p.moved)}</b>{onState && p.id && <button type="button" className="rp-mo-link" disabled={!!busy} onClick={() => void undo(p)} aria-label={`Undo the payment of ${money(Math.abs(p.moved))} for ${p.title}`}>Undo</button>}</span></li>
        ))}</ul> : <p className="rp-money-note">No payments yet.</p>}
      </>}
      {tab === "made" && <>
        <ul className="rp-ex-list">{maker.products.map((p) => <MadeRow key={p.bookId} p={p} money={money} src={photoOf({ id: p.bookId, title: p.title })} onOpen={onOpenBook ? () => onOpenBook(p.bookId) : undefined}
          onShare={onShare ? async (n) => { if (!n && !(await ask({ title: "End their share?", message: `${name} stops earning on ${p.title}. Payments already written down stay.`, confirmLabel: "End the share" }))) return ""; return onShare(p.bookId, n); } : undefined} />)}</ul>
        <p className="rp-money-note">A share counts for every sale of the product, the ones already made too.</p>
      </>}
      {tab === "details" && <Details key={maker.key} maker={maker} details={details} pages={pages} shop={shop} onPages={onPages} onSave={onDetails} />}
      {confirmNode}
    </Drawer>
  );
}

function MadeRow({ p, money, src, onOpen, onShare }: { p: MakerProduct; money: (n: number) => string; src?: string; onOpen?: () => void; onShare?: (percent: number) => Promise<string> }) {
  const [editing, setEditing] = useState(false), [value, setValue] = useState(p.percent ? String(p.percent) : ""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const n = parseFloat(value);
  const save = async (to: number) => { if (!onShare || busy) return; setBusy(true); setError(""); const why = await onShare(to); setBusy(false); if (why) setError(why); else setEditing(false); };
  return (
    <li className="rp-ex-row rp-mk-made" data-side="">
      <Photo src={src} name={p.title} size={40} />
      <span className="rp-ex-what"><b>{p.title}</b><small>{p.sold} sold, {money(p.earned)} earned</small></span>
      <span className="rp-ex-sum"><b>{p.percent != null ? `${p.percent}%` : "Changes"}</b></span>
      {p.percent == null && <small className="rp-mk-wide">{p.share}</small>}
      {editing ? <form className="rp-mk-edit" onSubmit={(e) => { e.preventDefault(); if (n > 0 && n <= 100) void save(n); }}>
        <FormField label="Their part of each sale" suffix="%" error={error || undefined}>{(f) => <AmountInput {...f} autoFocus type="number" inputMode="decimal" min={1} max={100} step="any" value={value} onChange={(e) => setValue(e.target.value)} />}</FormField>
        <SecondaryButton type="button" onClick={() => setEditing(false)}>Cancel</SecondaryButton><PrimaryButton type="submit" busy={busy} disabled={!(n > 0 && n <= 100)}>Save</PrimaryButton>
      </form> : (onShare || onOpen) && <span className="rp-mk-wide rp-mk-acts">
        {onShare && <button type="button" className="rp-mo-link" onClick={() => setEditing(true)}>Change the share</button>}
        {onOpen && <button type="button" className="rp-mo-link" onClick={onOpen}>Open the product</button>}
        {onShare && <button type="button" className="rp-mo-link" disabled={busy} onClick={() => void save(0)}>End it</button>}
        {error && <small role="alert" data-tone="error">{error}</small>}
      </span>}
    </li>
  );
}

function Details({ maker, details, pages, shop, onPages, onSave }: { maker: Maker; details: MakerDetails; pages: Pages; shop: string; onPages: (pages: MakerPageLink[]) => void; onSave?: (change: Partial<MakerDetails>) => Promise<SaveNote> }) {
  const [form, setForm] = useState(details), [busy, setBusy] = useState(false), [note, setNote] = useState<SaveNote | null>(null);
  const set = (change: Partial<MakerDetails>) => { setForm((f) => ({ ...f, ...change })); setNote(null); };
  const changed = (Object.keys(form) as Array<keyof MakerDetails>).filter((k) => form[k] !== details[k]), badEmail = !!form.email.trim() && !EMAIL.test(form.email.trim());
  const save = async () => {
    if (!onSave || !changed.length || badEmail) return;
    setBusy(true);
    setNote(await onSave(Object.fromEntries(changed.map((k) => [k, typeof form[k] === "string" ? (form[k] as string).trim() : form[k]]))));
    setBusy(false);
  };
  const off = !onSave;
  return (
    <div className="rp-mk-form">
      <FormField label="Email" error={badEmail ? "That doesn’t look like an email address." : undefined}>{(p) => <input {...p} className="rp-input" type="email" disabled={off} value={form.email} onChange={(e) => set({ email: e.target.value })} />}</FormField>
      <FormField label="What you pay them for" hint={PAY_KINDS.find((k) => k.value === form.kind)?.hint || "It decides which year-end slip they get."}>{(p) => <select {...p} className="rp-input" disabled={off} value={form.kind} onChange={(e) => set({ kind: e.target.value as PayKind })}>{!form.kind && <option value="">Pick one</option>}{PAY_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select>}</FormField>
      {form.kind === "other" && <FormField label="In your own words">{(p) => <input {...p} className="rp-input" disabled={off} value={form.kindName} onChange={(e) => set({ kindName: e.target.value })} />}</FormField>}
      <FormField label="Full name on their slip" hint="If it’s not the name you use for them here.">{(p) => <input {...p} className="rp-input" disabled={off} placeholder={maker.name} value={form.name} onChange={(e) => set({ name: e.target.value })} />}</FormField>
      <FormField label="Mailing address" hint="Goes on their slip. Never put a tax number here.">{(p) => <textarea {...p} className="rp-input" rows={3} disabled={off} value={form.address} onChange={(e) => set({ address: e.target.value })} />}</FormField>
      <FormToggle label="They live in another country" hint="They get a different slip." checked={form.away} disabled={off} onChange={(away) => set({ away })} />
      {onSave && <div className="rp-mk-save"><PrimaryButton disabled={!changed.length || badEmail} busy={busy} onClick={() => void save()}>Save details</PrimaryButton>{note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}</div>}
      {onSave && pages !== "hidden" && <PrivatePage maker={maker} email={form.email.trim()} page={Array.isArray(pages) ? pages.find((p) => p.key === maker.key) || null : null} loading={pages === null} failed={pages === "error"} shop={shop}
        onChange={(page) => onPages([...(Array.isArray(pages) ? pages : []).filter((p) => p.key !== maker.key), ...(page ? [page] : [])])} />}
    </div>
  );
}

/** Their own page: what sold, what they are owed and what they were paid. Only the owner turns it on. */
function PrivatePage({ maker, page, email, loading, failed, shop, onChange }: { maker: Maker; page: MakerPageLink | null; email: string; loading: boolean; failed: boolean; shop: string; onChange: (page: MakerPageLink | null) => void }) {
  const [busy, setBusy] = useState(""), [payday, setPayday] = useState(page?.payday || ""), [note, setNote] = useState<SaveNote | null>(null);
  const [ask, confirmNode] = useConfirm();
  const run = async (what: string, done: string, step: () => Promise<void>) => {
    setBusy(what); setNote(null);
    try { await step(); if (done) setNote({ tone: "ok", text: done }); } catch (e) { setNote({ tone: "error", text: plainError(e, "That didn’t save. Try again.") }); }
    setBusy("");
  };
  const turn = (on: boolean) => run("turn", "", async () => { if (on) onChange(await makerPagesApi.open(maker.name)); else { await makerPagesApi.close(maker.name); setPayday(""); onChange(null); } });
  const renew = async () => { if (await ask({ title: "Make a new link?", message: `The link ${maker.name} has now stops working.`, confirmLabel: "Make a new link" })) await run("new", "New link ready.", async () => { onChange(await makerPagesApi.open(maker.name)); }); };
  const copy = async () => { try { await navigator.clipboard.writeText(page!.url); setNote({ tone: "ok", text: "Link copied." }); } catch { setNote({ tone: "error", text: "Couldn’t copy. Open the page and copy its address." }); } };
  const send = () => run("send", `Sent to ${email}.`, async () => {
    await stockistReceiptApi.sendNote({ to: email, subject: `Your private page${shop ? ` from ${shop}` : ""}`, text: `Hi ${maker.name},\n\nHere is your private page. It shows what sold this year, what we owe you and what we’ve paid. It’s always up to date.\n\n${page!.url}\n\nAnyone with this link can open it, so keep it to yourself.` });
  });
  if (failed) return <p className="rp-money-note">Their private page couldn’t be loaded. Open this page again in a minute.</p>;
  return (
    <section className="rp-mk-page" aria-label="Their private page">
      <FormToggle label="Their private page" hint="What sold, what you owe them and what you’ve paid. Only people with the link can open it." checked={!!page} disabled={!!busy || loading} onChange={(on) => void turn(on)} />
      {page && <>
        <div className="rp-mk-acts"><SecondaryButton size="sm" icon={<Copy size={15} aria-hidden />} onClick={() => void copy()}>Copy the link</SecondaryButton>
          {EMAIL.test(email) && <SecondaryButton size="sm" busy={busy === "send"} disabled={!!busy} onClick={() => void send()}>Email it to them</SecondaryButton>}
          <a className="rp-mo-link" href={page.url} target="_blank" rel="noreferrer noopener">See it <ExternalLink size={13} aria-hidden="true" /><span className="rp-sr-only"> (opens a new tab)</span></a>
          <ActionMenu label="More for their page" actions={[{ label: "Make a new link", onSelect: () => void renew() }]} /></div>
        <div className="rp-mk-line"><FormField label="Next payday" hint="They see it on their page. Optional.">{(p) => <input {...p} className="rp-input" type="date" value={payday} onChange={(e) => setPayday(e.target.value)} />}</FormField>
          {payday !== (page.payday || "") && <GhostButton disabled={!!busy} onClick={() => void run("day", "Payday saved.", async () => { await makerPagesApi.payday(maker.name, payday); onChange({ ...page, payday }); })}>Save</GhostButton>}</div>
      </>}
      {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
      {confirmNode}
    </section>
  );
}
