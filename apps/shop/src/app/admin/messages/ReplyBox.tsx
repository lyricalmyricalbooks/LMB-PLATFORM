// Answering a message, on Messages and on a customer's own page: the shop's saved replies, their order's private link, and
// the text itself. The server sends it and keeps it with the message (messagesApi.ts `reply`).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BookmarkPlus, Send } from "lucide-react";
import toast from "react-hot-toast";
import { messagesData } from "../messagesApi";
import type { ContactMessage } from "../messageState";
import { plainError } from "../plainError";
import { savedRepliesStore } from "../savedReplies";
import { addedTo, filledReply, followOrderLine, MAX_REPLIES, STARTER_REPLIES, type SavedReply } from "../savedReplyRules";
import "../riso/popup.css";
import "../messages.css";
import { ActionMenu, Dialog, PrimaryButton, SecondaryButton, TextArea, TextField } from "../riso/components";

// One read per session; a save keeps it in step.
let kept: Promise<SavedReply[]> | null = null;
const savedOnes = () => (kept ||= savedRepliesStore.load().catch((e) => { kept = null; throw e; }));

/** One row of ready-made replies: those that don't fit are hidden whole, never cut, and can't be tabbed to. All are in the menu. */
function useOneRow(key: string) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const fit = () => {
      const all = [...el.children] as HTMLElement[];
      for (const k of all) k.style.display = "";
      // One wider than the whole row steps aside, so shorter ones can take its place.
      const wide = all.filter((k) => k.offsetWidth > el.offsetWidth);
      for (const k of wide) k.style.display = "none";
      const kids = all.filter((k) => !wide.includes(k));
      for (const k of kids) k.style.visibility = k.offsetTop > kids[0].offsetTop ? "hidden" : "";
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [key]);
  return row;
}

export function ReplyBox({ message: m, order, draft, onDraft, onSent, more, autoFocus }: {
  message: ContactMessage;
  /** Their newest order: its private link can go in the reply. */
  order?: any;
  draft: string; onDraft: (words: string) => void;
  onSent: (reply: { at: string; body: string; by?: string }) => void;
  /** Buttons beside Send: make a booking, a payment link. */
  more?: ReactNode; autoFocus?: boolean;
}) {
  const [own, setOwn] = useState<SavedReply[] | null>(null);
  const [sending, setSending] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { let live = true; savedOnes().then((r) => { if (live) setOwn(r); }, () => { if (live) setOwn(null); }); return () => { live = false; }; }, []);

  const name = m.name || m.email;
  const follow = order ? followOrderLine(order, window.location.origin, import.meta.env.BASE_URL || "/") : null;
  const put = (words: string) => onDraft(addedTo(draft, words).slice(0, 5000));
  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      onSent(await messagesData.reply(m.id, body));
      onDraft("");
      toast.success(`Reply sent to ${m.email}`);
    } catch (e) {
      // The server may have sent it before the answer was lost: keep the draft and say so, so it isn't sent twice blindly.
      toast.error(`${plainError(e, "The reply may not have been sent")} Open the message and check its replies before sending again.`, { duration: 10000 });
    } finally { setSending(false); }
  };
  const store = async (next: SavedReply[], done: string) => {
    setSaving(true);
    try { await savedRepliesStore.save(next); kept = Promise.resolve(next); setOwn(next); toast.success(done); return true; }
    catch { toast.error("Your saved replies couldn't be changed. Try again."); return false; }
    finally { setSaving(false); }
  };
  const first = m.name.trim().split(/\s+/)[0] || "";
  const keep = async () => {
    const title = (naming || "").trim();
    if (!title || !own) return;
    // Their name becomes {name}, so the next person is greeted by their own.
    const body = first ? draft.trim().replace(new RegExp(`\\b(Hi|Hello|Dear) ${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`), "$1 {name}") : draft.trim();
    const same = own.find((r) => r.name.toLowerCase() === title.toLowerCase());
    const row = { id: same?.id || crypto.randomUUID().slice(0, 12), name: title, body };
    if (await store(same ? own.map((r) => (r === same ? row : r)) : [...own, row], `Saved “${title}”`)) setNaming(null);
  };
  const list = [...(own || []), ...STARTER_REPLIES];
  const row = useOneRow(`${list.slice(0, 4).map((r) => r.name).join("|")}|${!!follow}`);

  return (
    <div className="ms-write">
      <div className="ms-ready">
        <span>Start with</span>
        <div className="ms-ready-row" ref={row}>
          {list.slice(0, 4).map((r) => <button key={r.id} type="button" className="rp-pop-chip" onClick={() => put(filledReply(r.body, m.name))}>{r.name}</button>)}
          {follow && <button type="button" className="rp-pop-chip" onClick={() => put(follow)}>Link to their order</button>}
        </div>
        <ActionMenu label="All saved replies" text="All replies" size="sm" actions={[
          ...(follow ? [{ label: "Link to their order", onSelect: () => put(follow) }] : []),
          ...list.map((r) => ({ label: r.name, onSelect: () => put(filledReply(r.body, m.name)) })),
          ...(own || []).map((r) => ({ label: `Remove “${r.name}”`, tone: "danger" as const, onSelect: () => { if (!saving) void store(own!.filter((x) => x.id !== r.id), `Removed “${r.name}”`); } })),
        ]} />
      </div>
      <TextArea label={`Reply to ${name}`} rows={5} maxLength={5000} value={draft} disabled={sending} autoFocus={autoFocus}
        hint="Goes from your shop's email, and is kept here with the message."
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); } }}
        onChange={(e) => onDraft(e.target.value)} />
      <div className="ms-send">
        <PrimaryButton icon={<Send size={16} aria-hidden />} disabled={sending || !draft.trim()} onClick={() => void send()}>{sending ? "Sending…" : "Send reply"}</PrimaryButton>
        {draft.trim() && own && own.length < MAX_REPLIES && <SecondaryButton icon={<BookmarkPlus size={16} aria-hidden />} onClick={() => setNaming("")}>Keep for next time</SecondaryButton>}
        {more}
      </div>
      {naming !== null && (
        <Dialog open size="sm" onClose={() => setNaming(null)} title="Keep this reply" description="It shows above every reply you write, made out to that person."
          footer={<><SecondaryButton onClick={() => setNaming(null)}>Cancel</SecondaryButton><PrimaryButton disabled={saving || !naming.trim()} onClick={() => void keep()}>{saving ? "Saving…" : "Keep reply"}</PrimaryButton></>}>
          <form onSubmit={(e) => { e.preventDefault(); void keep(); }}>
            <TextField label="What to call it" placeholder="Opening hours" maxLength={60} value={naming} onChange={(e) => setNaming(e.target.value)} data-autofocus />
          </form>
        </Dialog>
      )}
    </div>
  );
}
