// One checkout question, in a drawer: the words, what kind of answer, whether it must be given and which products ask it.
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { ImagePlus, Plus, X } from "lucide-react";
import { CHOICE_MAX, HELP_MAX, LABEL_MAX, MAX_CHOICES, OTHER_INPUTS, isDay, type CheckoutQuestion, type OtherInput } from "../../../shared/checkoutQuestions";
import { keepPhoto } from "../PhotoField";
import { ProductPicker } from "../ProductPicker";
import { Photo } from "../riso/board";
import { Drawer, IconButton, PrimaryButton, SecondaryButton, SelectField, TextField, Toggle, useConfirm } from "../riso/components";
import { INPUT_NAMES, KINDS, WEEK, newId, questionProblem } from "./questionsView";

export function QuestionEditor({ start, isNew, books, saving, onSave, onClose }: {
  start: CheckoutQuestion; isNew: boolean; books: any[]; saving: boolean; onSave: (q: CheckoutQuestion) => void; onClose: () => void;
}) {
  const [q, setQ] = useState(start);
  const [tried, setTried] = useState(false);
  const [some, setSome] = useState(start.only.length > 0);
  const [picking, setPicking] = useState(false);
  const [ask, askNode] = useConfirm();
  const set = (patch: Partial<CheckoutQuestion>) => setQ((was) => ({ ...was, ...patch }));
  const kind = KINDS.find((k) => k.kind === q.kind)!;
  const problem = questionProblem(q) || (some && !q.only.length ? "Add the products that ask it, or ask it for every order." : "");
  const close = async () => {
    if (JSON.stringify(q) !== JSON.stringify(start) && !(await ask({ title: "Leave without saving?", message: "This question hasn't been saved.", confirmLabel: "Leave" }))) return;
    onClose();
  };
  const save = () => { setTried(true); if (!problem) onSave({ ...q, only: some ? q.only : [], choices: q.choices.filter((c) => c.label.trim()) }); };
  const whole = (value: string, low: number, high: number) => Math.max(low, Math.min(high, Math.round(Number(value) || 0)));

  return (
    <>
      <Drawer open onClose={() => void close()} title={isNew ? kind.name : "Change the question"} mark={null}
        footer={<><SecondaryButton onClick={() => void close()}>Cancel</SecondaryButton><PrimaryButton busy={saving} onClick={save}>{isNew ? "Add question" : "Save question"}</PrimaryButton></>}>
        <div className="cq-edit">
          <TextField label="Your question" data-autofocus value={q.label} maxLength={LABEL_MAX} placeholder={`For example, ${kind.example}`} onChange={(e) => set({ label: e.target.value })}
            error={tried && !q.label.trim() ? "Write your question." : undefined} />
          <TextField label="A line under it (optional)" value={q.help} maxLength={HELP_MAX} onChange={(e) => set({ help: e.target.value })} />

          {q.kind === "date" && <DateRules q={q} set={set} whole={whole} />}
          {(q.kind === "text" || q.kind === "long") && (
            <TextField className="cq-short" label="Most letters allowed" type="number" inputMode="numeric" min={1} max={q.kind === "text" ? 120 : 500} value={q.max || ""} onChange={(e) => set({ max: whole(e.target.value, 0, q.kind === "text" ? 120 : 500) })} />
          )}
          {q.kind === "other" && (
            <SelectField label="What they give you" value={q.input} onChange={(e) => set({ input: e.target.value as OtherInput })}>
              {OTHER_INPUTS.map((i) => <option key={i} value={i}>{INPUT_NAMES[i]}</option>)}
            </SelectField>
          )}
          {q.kind === "pick" && <Choices q={q} set={set} />}

          <div className="cq-switch"><Toggle label="They must answer" checked={q.required} onChange={(required) => set({ required })} /></div>

          <fieldset className="cq-group">
            <legend className="rp-label">Ask it for</legend>
            <div className="cq-two">
              <label><input type="radio" name="cq-who" checked={!some} onChange={() => setSome(false)} /><span>Every order</span></label>
              <label><input type="radio" name="cq-who" checked={some} onChange={() => { setSome(true); if (!q.only.length) setPicking(true); }} /><span>Only some products</span></label>
            </div>
            {some && (
              <ul className="cq-only">
                {q.only.map((id) => {
                  const b = books.find((x) => x.id === id);
                  const name = b?.title || "No longer in your shop";
                  return <li key={id}><Photo src={b?.photoUrl || b?.photos?.[0]?.url} name={name} size={40} /><span>{name}</span><IconButton label={`Remove ${name}`} onClick={() => set({ only: q.only.filter((x) => x !== id) })}><X size={18} aria-hidden /></IconButton></li>;
                })}
                <li><SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => setPicking(true)}>Add products</SecondaryButton></li>
              </ul>
            )}
          </fieldset>
          {tried && problem && q.label.trim() && <p className="cq-problem" role="alert">{problem}</p>}
        </div>
      </Drawer>
      {picking && <ProductPicker books={books} chosen={q.only} appearance={null} description="It's asked when one of these is in the bag." onClose={() => setPicking(false)}
        onAdd={(ids) => { set({ only: [...new Set([...q.only, ...ids])] }); setPicking(false); }} />}
      {askNode}
    </>
  );
}

type Set = (patch: Partial<CheckoutQuestion>) => void;

function DateRules({ q, set, whole }: { q: CheckoutQuestion; set: Set; whole: (v: string, low: number, high: number) => number }) {
  const [off, setOff] = useState("");
  return (
    <>
      <fieldset className="cq-group">
        <legend className="rp-label">Days they can pick</legend>
        <div className="cq-week">
          {WEEK.map(({ day, name, short }) => (
            <label key={day}><input type="checkbox" aria-label={name} checked={q.weekdays.includes(day)} onChange={(e) => set({ weekdays: e.target.checked ? [...q.weekdays, day].sort() : q.weekdays.filter((d) => d !== day) })} /><span aria-hidden="true">{short}</span></label>
          ))}
        </div>
      </fieldset>
      <div className="cq-pair">
        <TextField label="Days of notice you need" type="number" inputMode="numeric" min={0} max={60} value={String(q.notice)} onChange={(e) => set({ notice: whole(e.target.value, 0, 60) })} hint={q.notice ? undefined : "They can pick today"} />
        <TextField label="How many days ahead" type="number" inputMode="numeric" min={1} max={365} value={q.ahead ? String(q.ahead) : ""} onChange={(e) => set({ ahead: whole(e.target.value, 0, 365) })} />
      </div>
      <div className="cq-off">
        <TextField label="Days you're closed (optional)" type="date" value={off} onChange={(e) => setOff(e.target.value)} />
        <SecondaryButton disabled={!isDay(off) || q.daysOff.includes(off)} onClick={() => { set({ daysOff: [...q.daysOff, off].sort() }); setOff(""); }}>Add</SecondaryButton>
      </div>
      {q.daysOff.length > 0 && (
        <ul className="cq-chips">
          {q.daysOff.map((d) => {
            const name = new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
            return <li key={d}>{name}<IconButton label={`Remove ${name}`} onClick={() => set({ daysOff: q.daysOff.filter((x) => x !== d) })}><X size={16} aria-hidden /></IconButton></li>;
          })}
        </ul>
      )}
    </>
  );
}

function Choices({ q, set }: { q: CheckoutQuestion; set: Set }) {
  const change = (id: string, patch: { label?: string; photoUrl?: string }) => set({ choices: q.choices.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  return (
    <fieldset className="cq-group">
      <legend className="rp-label">What they can pick</legend>
      <ul className="cq-choices">
        {q.choices.map((c, i) => (
          <li key={c.id}>
            <ChoicePhoto photo={c.photoUrl || ""} name={c.label || `choice ${i + 1}`} onChange={(photoUrl) => change(c.id, { photoUrl })} />
            <TextField label={`Choice ${i + 1}`} hideLabel placeholder={`Choice ${i + 1}`} value={c.label} maxLength={CHOICE_MAX} onChange={(e) => change(c.id, { label: e.target.value })} />
            <IconButton label={`Remove ${c.label || `choice ${i + 1}`}`} disabled={q.choices.length <= 2} onClick={() => set({ choices: q.choices.filter((x) => x.id !== c.id) })}><X size={18} aria-hidden /></IconButton>
          </li>
        ))}
      </ul>
      {q.choices.length < MAX_CHOICES && <SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => set({ choices: [...q.choices, { id: newId(), label: "" }] })}>Add a choice</SecondaryButton>}
      <p className="rp-hint">Pictures are optional. Give all of them one, or none.</p>
    </fieldset>
  );
}

function ChoicePhoto({ photo, name, onChange }: { photo: string; name: string; onChange: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Choose a picture (JPG, PNG or WebP)."); return; }
    setBusy(true);
    try { onChange(await keepPhoto(file, "checkout")); }
    catch { toast.error("The picture couldn't be added. Try again."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  return (
    <>
      <button type="button" className="cq-photo" aria-busy={busy || undefined} disabled={busy} aria-label={photo ? `Remove the picture of ${name}` : `Add a picture of ${name}`} title={photo ? "Remove picture" : "Add a picture"}
        onClick={() => (photo ? onChange("") : input.current?.click())}>
        {photo ? <><img src={photo} alt="" /><X size={16} aria-hidden /></> : <ImagePlus size={20} aria-hidden />}
      </button>
      <input ref={input} type="file" accept="image/*" hidden aria-label={`Picture of ${name}`} onChange={(e) => { void choose(e.target.files?.[0]); }} />
    </>
  );
}
