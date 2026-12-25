// Orders › an order: a customer's bank took the money back, or asks about it. The shop picks its proof, says its side in
// a few words and sends it once; afterwards the card says where the answer is.
import "./bank.css";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Check, Download, FileText, HandHelping, MapPin, MessageSquare, Paperclip, Plus, ReceiptText, ShieldCheck, Truck, Undo2, type LucideIcon } from "lucide-react";
import toast from "react-hot-toast";
import { ConfirmDialog, Dialog, PrimaryButton, SecondaryButton } from "../riso/components";
import { providerDashboardUrl, providerName } from "../providerWords";
import { firstName } from "../orderChange/changeView";
import { BankRefused, disputeApi, type BankQuestion, type FileKind, type Proof } from "./disputeApi";
import { amount, dayWords, draftWords, dueLeaf, FILE_KINDS, fileTitle, proofWords, reasonWords } from "./disputeView";
import { ProofFileProblem, readProofFile } from "./proofFile";

const ICONS: Record<Proof["id"], LucideIcon> = { delivery: Truck, collected: HandHelping, downloads: Download, receipt: ReceiptText, address: MapPin, checked: ShieldCheck, messages: MessageSquare, policy: FileText, refund: Undo2 };
const said = (err: unknown) => (err instanceof BankRefused || err instanceof ProofFileProblem ? err.message : "That didn't work. Check your connection and try again.");

export function BankCard({ order, onChanged, onRefund }: { order: any; onChanged: () => void; onRefund: () => void }) {
  const [q, setQ] = useState<BankQuestion | null>(null);
  const [failed, setFailed] = useState("");
  const [left, setLeft] = useState<string[]>([]);
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState<"" | "messages" | "file" | "send" | "keep">("");
  const [busy, setBusy] = useState(false);
  const wordsId = useId();
  const read = useCallback(async () => {
    setFailed("");
    try { setQ(await disputeApi.read(order.id)); } catch (err) { setFailed(said(err)); }
  }, [order.id]);
  useEffect(() => { void read(); }, [read, order.disputeStatus]);

  const name = firstName(order), outside = providerDashboardUrl(order, order.disputeId ? `disputes/${order.disputeId}` : `payments/${order.stripePaymentIntentId}`);
  const elsewhere = <a className="rp-btn rp-btn-secondary" href={outside} target="_blank" rel="noopener noreferrer">Open in {providerName()}</a>;
  if (failed && !q) return <section className="bank-card" aria-label="The customer's bank"><div><h2>{name}'s bank has a question</h2><p>{failed}</p></div><div className="bk-acts"><PrimaryButton onClick={() => void read()}>Try again</PrimaryButton>{elsewhere}</div></section>;
  if (!q) return <section className="bank-card" aria-busy="true" aria-label="The customer's bank"><div><h2>{name}'s bank has a question</h2><p>Getting it, and what you can show them.</p></div><ul className="bk-proof">{[0, 1, 2].map((i) => <li key={i} className="rp-skeleton" />)}</ul></section>;

  const money = amount(q.amountMinor, q.currency);
  if (q.withBank) return <WithBank q={q} money={money} name={name} />;

  const leaf = dueLeaf(q.dueAt), kept = q.proof.filter((p) => !left.includes(p.id)), words = typed ?? draftWords(name, q.reason, kept);
  const messages = q.proof.find((p) => p.id === "messages") as Extract<Proof, { id: "messages" }> | undefined;
  const turn = (id: string) => setLeft((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));
  const act = async (work: () => Promise<unknown>, done: string, after: () => void) => {
    setBusy(true);
    try { await work(); toast.success(done); setOpen(""); after(); } catch (err) { toast.error(said(err)); setOpen(""); } finally { setBusy(false); }
  };
  const fee = q.feeMinor ? `Answering costs ${amount(q.feeMinor, q.currency)}, and you get it back if you win.` : "";
  const top = (
    <div className="bk-top">
      <div>
        <h2>{q.asking ? `${name}'s bank is asking about ${money}` : `${name}'s bank took back ${money}`}</h2>
        <p>{q.late ? "The day to answer has passed, so the bank decides without your side." : q.elsewhere ? `The card company wants its own form filled in for this one, so it's answered in ${providerName()}.` : reasonWords(name, q)}</p>
      </div>
      {leaf && !q.late && <div className="bk-leaf" role="group" aria-label={`Answer by ${leaf.month} ${leaf.day}. ${leaf.left}.`}><span>{leaf.month}</span><b>{leaf.day}</b><em>{leaf.left}</em></div>}
    </div>
  );
  if (!q.canAnswer) return <section className="bank-card" aria-label="The customer's bank">{top}<div className="bk-acts">{elsewhere}</div></section>;

  return (
    <section className="bank-card" aria-label="The customer's bank">
      {top}
      <ul className="bk-proof" aria-label="What the bank will see">
        {q.proof.map((p) => {
          const Icon = ICONS[p.id], [title, note] = proofWords(p, name, q), on = !left.includes(p.id);
          return (
            <li key={p.id} data-off={on ? undefined : ""}>
              <header><Icon size={24} strokeWidth={1.8} aria-hidden /><button type="button" role="switch" aria-checked={on} aria-label={`Send: ${title}`} onClick={() => turn(p.id)}><i>{on && <Check size={15} strokeWidth={3} aria-hidden />}</i></button></header>
              <div><strong>{title}</strong>{p.id === "messages" ? <button type="button" className="bk-link" onClick={() => setOpen("messages")}>{note}</button> : <em>{note}</em>}</div>
            </li>
          );
        })}
        {q.files.map((f) => (
          <li key={f.kind}>
            <header><Paperclip size={24} strokeWidth={1.8} aria-hidden /><button type="button" className="bk-link" disabled={busy} aria-label={`Remove: ${fileTitle(f.kind)}`} onClick={() => void act(() => disputeApi.dropFile(order.id, f.kind), "Removed", () => void read())}>Remove</button></header>
            <div><strong>{fileTitle(f.kind)}</strong><em>{f.name}</em></div>
          </li>
        ))}
        <li data-add=""><button type="button" onClick={() => setOpen("file")}><Plus size={24} strokeWidth={1.8} aria-hidden /><span><strong>Add a photo or file</strong><em>A signature, the parcel</em></span></button></li>
      </ul>
      <div className="bk-words">
        <label htmlFor={wordsId}>Your side, in a few words</label>
        <textarea id={wordsId} rows={3} maxLength={5000} value={words} placeholder="What did you send, and when?" onChange={(e) => setTyped(e.target.value)} />
      </div>
      <div className="bk-acts">
        <PrimaryButton disabled={busy || !words.trim()} onClick={() => setOpen("send")}>Send to the bank</PrimaryButton>
        <button type="button" className="bk-quiet" disabled={busy} onClick={() => (q.asking ? onRefund() : setOpen("keep"))}>{q.asking ? "Refund them instead" : "Let them keep the money"}</button>
        <p>You can only send this once. {fee}</p>
      </div>

      <ConfirmDialog open={open === "send"} tone="plain" onCancel={() => setOpen("")} title="Send this to the bank?" confirmLabel={busy ? "Sending…" : "Send it"}
        message={`The bank reads one answer, so check that yours says everything. ${fee}`.trim()}
        onConfirm={() => void act(() => disputeApi.send(order.id, { words, proof: kept.map((p) => p.id) }), "Your answer is with the bank", () => { void read(); onChanged(); })} />
      <ConfirmDialog open={open === "keep"} tone="danger" onCancel={() => setOpen("")} title={`Let ${name} keep ${money}?`} confirmLabel={busy ? "Closing…" : "Let them keep it"}
        message="This can't be undone. The order will show as refunded, and nothing goes back into stock."
        onConfirm={() => void act(() => disputeApi.giveUp(order.id), `${name} keeps the money`, onChanged)} />
      <Dialog open={open === "messages"} onClose={() => setOpen("")} title={`What ${name} wrote`} description="The bank sees all of these, with your replies." mark={{ node: <MessageSquare size={24} aria-hidden /> }}
        footer={<><SecondaryButton onClick={() => { setLeft((now) => [...new Set([...now, "messages"])]); setOpen(""); }}>Leave them out</SecondaryButton><PrimaryButton onClick={() => { setLeft((now) => now.filter((x) => x !== "messages")); setOpen(""); }}>Send them</PrimaryButton></>}>
        <ul className="bk-talk">{messages?.list.map((m, i) => <li key={i}><time>{dayWords(m.on)}</time><p>{m.text}</p>{m.replies.map((r, n) => <p key={n} data-you=""><b>You</b>{r.text}</p>)}</li>)}</ul>
      </Dialog>
      <AddFile open={open === "file"} taken={q.files.map((f) => f.kind)} onClose={() => setOpen("")} onAdd={async (kind, file) => { await disputeApi.addFile(order.id, { kind, ...(await readProofFile(file)) }); setOpen(""); await read(); }} />
    </section>
  );
}

function AddFile({ open, taken, onClose, onAdd }: { open: boolean; taken: FileKind[]; onClose: () => void; onAdd: (kind: FileKind, file: File) => Promise<void> }) {
  const [kind, setKind] = useState<FileKind | "">("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const input = useRef<HTMLInputElement>(null), ask = useId();
  useEffect(() => { if (open) { setKind(""); setProblem(""); } }, [open]);
  const choose = async (file?: File) => {
    if (!file || !kind) return;
    setBusy(true); setProblem("");
    try { await onAdd(kind, file); } catch (err) { setProblem(said(err)); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  return (
    <Dialog open={open} onClose={() => { if (!busy) onClose(); }} title="Add a photo or file" description="A photo or a PDF. The bank takes one of each kind." size="sm" mark={{ node: <Paperclip size={24} aria-hidden /> }}
      footer={<><SecondaryButton disabled={busy} onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={!kind || busy} onClick={() => input.current?.click()}>{busy ? "Adding…" : "Choose the file"}</PrimaryButton></>}>
      <div className="bk-kinds" role="radiogroup" aria-labelledby={ask}><p id={ask}>What does it show?</p>
        {FILE_KINDS.map(([id, label]) => <label key={id} data-on={kind === id ? "" : undefined}><input type="radio" name="bank-file" checked={kind === id} onChange={() => setKind(id)} /><i />{label}{taken.includes(id) && <em>Replaces yours</em>}</label>)}
      </div>
      {problem && <p className="bk-problem" role="alert">{problem}</p>}
      <input ref={input} type="file" hidden accept="image/*,application/pdf" onChange={(e) => void choose(e.target.files?.[0])} />
    </Dialog>
  );
}

function WithBank({ q, money, name }: { q: BankQuestion; money: string; name: string }) {
  const at = q.sentAt ? new Date(q.sentAt) : null;
  const on = !at ? "" : at.toDateString() === new Date().toDateString() ? "Today" : at.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  const steps: [string, string][] = [
    ["You answered", [on, q.sentWith ? `with ${q.sentWith} ${q.sentWith === 1 ? "piece" : "pieces"} of proof` : ""].filter(Boolean).join(", ") || "They have your side"],
    ["The bank reads it", "Often 2 to 3 months"],
    ["They decide", q.asking ? "If they agree, no money is taken" : `If you win, ${money} comes back`],
  ];
  return (
    <section className="bank-card" data-tone="sky" aria-label="The customer's bank">
      <div><h2>{name}'s bank has your answer</h2><p>Nothing more to do. We'll email you when they decide.</p></div>
      <ol className="bk-steps">{steps.map(([title, note], i) => <li key={title} data-next={i ? "" : undefined}><i aria-hidden="true">{i ? i + 1 : <Check size={16} strokeWidth={3} />}</i><div><strong>{title}</strong>{note}</div></li>)}</ol>
    </section>
  );
}
