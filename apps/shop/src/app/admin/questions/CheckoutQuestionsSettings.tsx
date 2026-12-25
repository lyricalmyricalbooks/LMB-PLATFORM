// Settings › Checkout questions (#settings/questions): what the shop asks while someone pays. The list, six ways to ask
// something new, and how it reads at checkout. Each question saves by itself from its drawer.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { MAX_QUESTIONS, cleanQuestions, dayChoices, type CheckoutQuestion } from "../../../shared/checkoutQuestions";
import { shopDayKey } from "../../lib/shopDay";
import { adminApi } from "../api";
import { getOrdersCached } from "../ordersCache";
import { loadOrderBooks } from "../ordersStore";
import { MoreMenu } from "../riso/calm";
import { ErrorState, LoadingState, useConfirm } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import { AnswersDrawer } from "./AnswersDrawer";
import { answerCounts } from "./questionAnswers";
import { KIND_ART } from "./questionIcons";
import { KINDS, moved, newQuestion, questionNote } from "./questionsView";
import { QuestionEditor } from "./QuestionEditor";
import "../riso/story.css";
import "./questions.css";

export function CheckoutQuestionsSettings() {
  const [list, setList] = useState<CheckoutQuestion[] | null>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<CheckoutQuestion | null>(null);
  const [saving, setSaving] = useState(false);
  const [ask, askNode] = useConfirm();
  // The answers are an extra: without the orders the questions work as before.
  const [orders, setOrders] = useState<any[]>([]);
  const [reading, setReading] = useState<CheckoutQuestion | null>(null);
  useEffect(() => { void getOrdersCached().then((o) => setOrders(o || []), () => {}); }, []);
  const answered = useMemo(() => answerCounts(orders), [orders]);
  const load = () => {
    setFailed(false);
    adminApi.getSettings().then((s: any) => setList(cleanQuestions(s?.checkoutQuestions)), () => setFailed(true));
    void loadOrderBooks().then((b) => { if (b) setBooks(b); });
  };
  useEffect(load, []);
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  if (failed) return <ErrorState title="Checkout questions not loaded" description="Check your connection, then try again." onRetry={load} />;
  if (!list) return <LoadingState label="Reading your questions…" />;

  const today = shopDayKey(Date.now());
  const save = async (next: CheckoutQuestion[], done: string) => {
    setSaving(true);
    try {
      setList(await adminApi.saveCheckoutQuestions(next));
      setEditing(null);
      toast.success(done);
    } catch (error) { toast.error(`${friendlyError(error, "save the question")} Nothing was changed.`); }
    finally { setSaving(false); }
  };
  const known = (id: string) => list.some((q) => q.id === id);
  const remove = async (q: CheckoutQuestion) => {
    if (await ask({ title: "Delete this question?", message: `“${q.label}” is no longer asked. Orders that answered it keep the answer.`, confirmLabel: "Delete question" })) {
      void save(list.filter((x) => x.id !== q.id), "Question deleted");
    }
  };
  const full = list.length >= MAX_QUESTIONS;

  return (
    <div className="cq">
      <div className="cq-side">
        {list.length > 0 && (
          <section className="cq-card" aria-labelledby="cq-ask">
            <h2 id="cq-ask">You ask</h2>
            <ul className="cq-list">
              {list.map((q, i) => {
                const note = questionNote(q, (id) => byId.get(id)?.title || (books.length ? undefined : "some products"), today);
                return (
                  <li key={q.id} data-on={editing?.id === q.id || undefined}>
                    <button type="button" className="cq-open" onClick={() => setEditing(q)}>
                      <span className="cq-art">{KIND_ART[q.kind]}</span>
                      <span className="cq-words"><strong>{q.label}</strong><small data-warn={note.warn || undefined}>{note.text}</small></span>
                    </button>
                    <MoreMenu label={`More for ${q.label}`} actions={[
                      { label: "Change", onSelect: () => setEditing(q) },
                      i > 0 && { label: "Move up", onSelect: () => void save(moved(list, i, i - 1), "Order saved") },
                      i < list.length - 1 && { label: "Move down", onSelect: () => void save(moved(list, i, i + 1), "Order saved") },
                      { label: "Delete", tone: "danger", onSelect: () => void remove(q) },
                    ]} />
                    {answered[q.id] > 0 && <button type="button" className="cq-got" onClick={() => setReading(q)} aria-label={`See ${answered[q.id]} answers to ${q.label}`}>{answered[q.id]} {answered[q.id] === 1 ? "answer" : "answers"}</button>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <section className="cq-card" aria-labelledby="cq-new">
          <h2 id="cq-new">{list.length ? "Ask something new" : "What do you need to know?"}</h2>
          {full ? <p className="cq-full">You ask {MAX_QUESTIONS} questions, the most there can be. Delete one to ask another.</p> : (
            <div className="cq-add">
              {KINDS.map((k) => <button key={k.kind} type="button" onClick={() => setEditing(newQuestion(k.kind))}>{KIND_ART[k.kind]}<span>{k.name}</span></button>)}
            </div>
          )}
        </section>
      </div>
      <Preview questions={list} byId={byId} today={today} />
      {editing && <QuestionEditor key={editing.id} start={editing} isNew={!known(editing.id)} books={books} saving={saving} onClose={() => setEditing(null)}
        onSave={(q) => void save(known(q.id) ? list.map((x) => (x.id === q.id ? q : x)) : [...list, q], known(q.id) ? "Question saved" : "Question added")} />}
      {reading && <AnswersDrawer q={reading} orders={orders} today={today} onClose={() => setReading(null)} onChange={() => { setEditing(reading); setReading(null); }} />}
      {askNode}
    </div>
  );
}

const EXAMPLES: CheckoutQuestion[] = [
  { ...newQuestion("date"), id: "x1", required: true },
  { ...newQuestion("pick"), id: "x2", label: "How should we wrap it?", choices: [{ id: "a", label: "Plain" }, { id: "b", label: "Brown paper" }, { id: "c", label: "Ribbon" }], required: true },
];

/** How it reads at checkout. Drawn from the same rules, so the days shown are the days a shopper gets today. */
function Preview({ questions, byId, today }: { questions: CheckoutQuestion[]; byId: Map<string, any>; today: string }) {
  const shown = (questions.length ? questions : EXAMPLES).filter((q) => q.kind !== "date" || dayChoices(q, today, 1).length);
  const part = (day: string, how: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { ...how, timeZone: "UTC" });
  return (
    <section className="cq-prev" aria-labelledby="cq-prev">
      <h2 id="cq-prev">{questions.length ? "At your checkout" : "For example"}</h2>
      <div className="cq-page">
        <h3>A few details</h3>
        {shown.map((q) => {
          const about = q.only.length && ["text", "long", "other"].includes(q.kind) ? q.only.map((id) => byId.get(id)).find((b) => b?.photoUrl || b?.photos?.[0]?.url) : null;
          const photos = q.choices.some((c) => c.photoUrl);
          return (
            <div key={q.id} className="cq-f" data-about={about ? "" : undefined}>
              {about && <img src={about.photoUrl || about.photos[0].url} alt="" />}
              <div>
                <b>{q.label}{!q.required && <i> (optional)</i>}</b>
                {q.help && <small>{q.help}</small>}
                {q.kind === "date" && <div className="cq-days" style={{ gridTemplateColumns: `repeat(${dayChoices(q, today, 7).length}, minmax(0, 1fr))` }} aria-hidden="true">{dayChoices(q, today, 7).map((d, i) => <span key={d.day} data-on={i === 0 || undefined} data-shut={!d.open || undefined}>{part(d.day, { weekday: "short" })}<b>{part(d.day, { day: "numeric" })}</b>{part(d.day, { month: "short" })}</span>)}</div>}
                {(q.kind === "pick" || q.kind === "yes") && <div className="cq-picks" data-photos={photos || undefined}>{(q.kind === "yes" ? [{ id: "yes", label: "Yes", photoUrl: "" }, { id: "no", label: "No", photoUrl: "" }] : q.choices).map((c) => <span key={c.id}>{c.photoUrl && <img src={c.photoUrl} alt="" />}{c.label}</span>)}</div>}
                {["text", "long", "other"].includes(q.kind) && <span className="cq-line" data-long={q.kind === "long" || undefined} />}
              </div>
            </div>
          );
        })}
        {!shown.length && <p>Nothing is asked right now.</p>}
      </div>
    </section>
  );
}
