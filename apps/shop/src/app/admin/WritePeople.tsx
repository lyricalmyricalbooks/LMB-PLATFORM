// The window that writes to people who already hold a ticket, a place in a class, a booking, a rental or a membership.
// Pages say who (`names`, `people`), give a few honest starting texts, and pass the server call (`send`).
import { useState } from "react";
import { Mail, Send } from "lucide-react";
import toast from "react-hot-toast";
import { Dialog, GhostButton, PrimaryButton, TextArea, TextField } from "./riso/components";
import { Initials, InitialsStack } from "./riso/board";
import { Chips } from "./riso/popup";
import { dialogMark } from "./riso/dialogMark";
import { messageProblem, sendAll, type Idea, type WriteAnswer, type WriteBody } from "./writePeople";
import "./riso/story.css";

export function WritePeople({ title, names, people, about, ideas, start, send, onClose, onSent }: {
  title: string; names: string[];
  /** How many different people get it. */ people: number;
  /** What it is about ("Autumn launch party, Jan 3"); the email's last line says it too. */ about: string;
  ideas: Idea[]; /** Opens with this one already typed in. */ start?: Idea;
  send: (body: WriteBody) => Promise<WriteAnswer>; onClose: () => void; onSent?: () => void;
}) {
  // One id for as long as the window is open: a second press never writes to anyone twice.
  const [messageId] = useState(() => crypto.randomUUID());
  const [subject, setSubject] = useState(start?.subject || "");
  const [body, setBody] = useState(start?.body || "");
  const [busy, setBusy] = useState<"" | "test" | "send">("");
  const [soFar, setSoFar] = useState(0);
  const [problem, setProblem] = useState<{ field: string; words: string } | null>(null);
  const one = people === 1;
  const message = { messageId, subject: subject.trim(), body: body.trim() };

  const go = async (test: boolean) => {
    const missing = messageProblem(message);
    if (missing) { setProblem(missing); return; }
    setProblem(null); setBusy(test ? "test" : "send"); setSoFar(0);
    try {
      if (test) { await send({ ...message, test: true }); toast.success("Test sent to you."); return; }
      const { sent, failed } = await sendAll(send, message, setSoFar);
      if (failed.length) {
        onSent?.();
        setProblem({ field: "", words: `${sent ? `Sent to ${sent}. ` : ""}It didn't reach ${failed.map((f) => f.name || "someone with no name").slice(0, 4).join(", ")}${failed.length > 4 ? ` and ${failed.length - 4} more` : ""}. Press Send to try only them again.` });
        return;
      }
      toast.success(one ? `Sent to ${names[0] || "them"}.` : `Sent to ${sent} ${sent === 1 ? "person" : "people"}.`);
      onSent?.();
      onClose();
    } catch (err) {
      setProblem({ field: "", words: err instanceof Error && err.message ? err.message : "That didn't go out. Try again." });
    } finally { setBusy(""); }
  };

  return (
    <Dialog open onClose={onClose} title={title} mark={dialogMark("send")}
      footerStart={<GhostButton icon={<Mail size={16} aria-hidden />} onClick={() => { void go(true); }} busy={busy === "test"} disabled={!!busy}>Send me a test</GhostButton>}
      footer={<PrimaryButton icon={<Send size={16} aria-hidden />} onClick={() => { void go(false); }} busy={busy === "send"} disabled={!!busy || !people}>
        {busy === "send" && people > 10 ? `${soFar} of ${people} sent` : one ? "Send" : `Send to ${people} people`}
      </PrimaryButton>}>
      <div className="rp-write">
        <div className="rp-write-to">
          {one ? <Initials name={names[0] || "?"} plain /> : <InitialsStack names={names} size={40} />}
          <span><strong>{one ? names[0] || "1 person" : `${people} people`}</strong><span>{about}{one ? "" : ". One email each; nobody sees the others"}</span></span>
        </div>
        {!body.trim() && ideas.length > 0 && <Chips label="Start with" options={ideas.map((i) => ({ value: i.label, label: i.label }))} value={null}
          onChange={(l) => { const i = ideas.find((x) => x.label === l); if (i) { setSubject(i.subject); setBody(i.body); setProblem(null); } }} />}
        <TextField label="Subject" maxLength={120} value={subject} error={problem?.field === "subject" ? problem.words : undefined} onChange={(e) => { setSubject(e.target.value); setProblem(null); }} />
        <TextArea label="Message" rows={8} maxLength={3000} value={body} error={problem?.field === "body" ? problem.words : undefined} hint="Their reply comes to your own email." onChange={(e) => { setBody(e.target.value); setProblem(null); }} />
        {problem && !problem.field && <p className="rp-write-problem" role="alert">{problem.words}</p>}
      </div>
    </Dialog>
  );
}
