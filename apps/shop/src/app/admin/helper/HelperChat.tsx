import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Camera, FileText, ImagePlus, Mail, MessageSquareReply, Tag } from "lucide-react";
import { HelperLogo } from "./HelperLogo";
import { openChat, say, settle, useChat, type HelperCard } from "./chat";
import "./helperChat.css";

export const SKILLS = [
  { icon: ImagePlus, label: "Add a product from photos", ask: "Add a product from these photos" },
  { icon: FileText, label: "Read a packing slip", ask: "Read this packing slip and add the stock" },
  { icon: MessageSquareReply, label: "Reply to a customer", ask: "Draft a reply to the newest message" },
  { icon: Mail, label: "Write a newsletter", ask: "Write a newsletter about what's new" },
  { icon: Tag, label: "Start a sale", ask: "Put the mugs on sale, 20% off this weekend" },
];

function Card({ id, card }: { id: number; card: HelperCard }) {
  if (card.kind === "jobs") return (
    <ul className="hp-card hp-jobs">
      {card.jobs.map((j) => <li key={j.title}><div><strong>{j.title}</strong><span>{j.detail}</span></div><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => void say(j.ask)}>{j.action}</button></li>)}
    </ul>
  );
  if (card.kind === "reply") return (
    <div className="hp-card">
      <blockquote><span>{card.to} wrote</span>{card.theirs}</blockquote>
      <textarea className="rp-input hp-draft" aria-label={`Your reply to ${card.to}`} defaultValue={card.draft} rows={5} />
      <div className="hp-acts"><button type="button" className="rp-btn rp-btn-primary rp-btn-sm">Send</button><span className="rp-hint">Nothing is sent until you press Send.</span></div>
    </div>
  );
  if (card.kind === "product") return (
    <div className="hp-card">
      <div className="hp-product">
        <img src={card.photos[0]} alt="" />
        <div><strong>{card.name}</strong><span>{card.price}</span><p>{card.text}</p></div>
      </div>
      <p className="hp-check">{card.check}</p>
      <div className="hp-acts"><button type="button" className="rp-btn rp-btn-primary rp-btn-sm">Open the draft</button><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm">Not now</button></div>
    </div>
  );
  const done = card.status;
  return (
    <div className="hp-card" data-status={done}>
      <strong>{card.kind === "plan" ? card.title : `Delivery from ${card.supplier}`}</strong>
      <ul className="hp-lines">
        {card.kind === "plan" ? card.lines.map((l) => <li key={l.label}><span>{l.label}</span><s>{l.from}</s><b>{l.to}</b></li>)
          : <>{card.lines.map((l) => <li key={l.item}><span>{l.item}</span><em>+{l.got}</em><b>{l.now + l.got} in stock</b></li>)}<li><span>Bill to pay</span><em /><b>{card.bill}</b></li></>}
      </ul>
      <div className="hp-acts">
        {!done && <><button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => settle(id, "done")}>Yes, do it</button><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => settle(id, "dismissed")}>Not now</button></>}
        {done === "done" && <><span className="hp-done">Done</span><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => settle(id, "undone")}>Undo</button></>}
        {done === "undone" && <span className="hp-done">Put back the way it was</span>}
        {done === "dismissed" && <span className="rp-hint">Nothing changed.</span>}
      </div>
    </div>
  );
}

/** The conversation and the box to type in. `compact` is the pop-up, which shows the shortcuts as short pills. */
export function HelperChat({ compact }: { compact?: boolean }) {
  const { messages, thinking } = useChat();
  const [words, setWords] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  useEffect(() => { openChat(); }, []);
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = messages.length > 1 ? el.scrollHeight : 0; }, [messages, thinking]);
  const send = (e: FormEvent) => { e.preventDefault(); const text = words.trim() || (photos.length ? "Here are the photos" : ""); setWords(""); setPhotos([]); void say(text, photos.length ? photos : undefined); };
  return (
    <div className="hp-chat" data-compact={compact || undefined}>
      <div className="hp-scroll" ref={scroller} aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className="hp-msg" data-from={m.from}>
            {m.from === "helper" && <HelperLogo size={28} />}
            <div className="hp-msg-body">
              {m.photos && <div className="hp-photos">{m.photos.map((p) => <img key={p} src={p} alt="Your photo" />)}</div>}
              {m.text && <p className="hp-bubble">{m.text}</p>}
              {m.card && <Card id={m.id} card={m.card} />}
            </div>
          </div>
        ))}
        {thinking && <div className="hp-msg" data-from="helper"><HelperLogo size={28} /><p className="hp-bubble hp-typing" role="status" aria-label="Working it out"><i /><i /><i /></p></div>}
      </div>
      <div className="hp-foot">
        <ul className="hp-pills" data-phone-only={!compact || undefined}>{SKILLS.map((s) => <li key={s.label}><button type="button" onClick={() => void say(s.ask)}>{s.label}</button></li>)}</ul>
        {photos.length > 0 && <div className="hp-photos">{photos.map((p) => <img key={p} src={p} alt="Ready to send" />)}</div>}
        <form className="hp-composer" onSubmit={send}>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => setPhotos([...(e.target.files || [])].slice(0, 4).map((f) => URL.createObjectURL(f)))} />
          <button type="button" className="hp-round" aria-label="Add photos" onClick={() => fileRef.current?.click()}><Camera size={19} aria-hidden /></button>
          <input className="hp-input" value={words} maxLength={600} onChange={(e) => setWords(e.target.value)} placeholder="Ask or add a photo" aria-label="Message the helper" />
          <button type="submit" className="hp-round hp-send" aria-label="Send" disabled={(!words.trim() && !photos.length) || thinking}><ArrowUp size={19} aria-hidden /></button>
        </form>
        <p className="hp-promise">You see every change before it happens.</p>
      </div>
    </div>
  );
}
