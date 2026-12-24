// "A few details" at checkout: the shop's own questions (Settings › Checkout questions). Display only: Checkout.tsx keeps
// the answers and sends them with the order. The questions are the owner's words; everything else here is Text & labels ›
// Checkout (`coAsk*`).
import { useState } from "react";
import { dayChoices, type AnswerProblem, type CheckoutQuestion } from "../../../shared/checkoutQuestions";
import { PROBLEM_COPY, askId, type Answers } from "./checkoutAnswers";
import { SectionHead } from "./CheckoutFields";
import { regionProps } from "./storefrontRegions";

type Copy = (key: string, vars?: Record<string, string | number>) => string;
const WEEK = 7;
const INPUT = {
  number: { inputMode: "decimal" }, phone: { type: "tel", inputMode: "tel", autoComplete: "tel" }, email: { type: "email", inputMode: "email" },
  link: { inputMode: "url" }, any: {},
} as const;

export function CheckoutQuestions({ c, marker, questions, answers, setAnswer, problems, today, locale, photoOf, disabled }: {
  c: Copy; marker: string | null; questions: CheckoutQuestion[]; answers: Answers; setAnswer: (id: string, value: string) => void;
  problems: Record<string, AnswerProblem>; /** The shop's own day (YYYY-MM-DD). */ today: string; locale?: string;
  /** The photo of the first of these products in the bag, for a question asked about one thing. */
  photoOf: (productIds: string[]) => string; disabled: boolean;
}) {
  if (!questions.length) return null;
  return (
    <section {...regionProps("checkoutQuestions")} className="fm-co-section" data-checkout-questions>
      <SectionHead marker={marker} title={c("coAskTitle")} />
      {questions.map((q) => (
        <Question key={q.id} q={q} c={c} value={answers[q.id] || ""} onChange={(v) => setAnswer(q.id, v)} today={today} locale={locale} disabled={disabled}
          problem={problems[q.id] ? c(PROBLEM_COPY[problems[q.id]]) : ""} photo={q.only.length && ["text", "long", "other"].includes(q.kind) ? photoOf(q.only) : ""} />
      ))}
    </section>
  );
}

function Question({ q, c, value, onChange, problem, today, locale, photo, disabled }: {
  q: CheckoutQuestion; c: Copy; value: string; onChange: (value: string) => void; problem: string; today: string; locale?: string; photo: string; disabled: boolean;
}) {
  const id = askId(q.id);
  const described = [q.help && `${id}-help`, problem && `${id}-problem`].filter(Boolean).join(" ") || undefined;
  const name = <>{q.label}{!q.required && <span className="fm-co-ask-opt"> {c("coAskOptional")}</span>}</>;
  const help = q.help && <p id={`${id}-help`} className="fm-co-note">{q.help}</p>;
  const wrong = problem && <p id={`${id}-problem`} className="fm-co-ask-problem" role="alert">{problem}</p>;

  if (q.kind === "date" || q.kind === "pick" || q.kind === "yes") {
    const choices = q.kind === "yes" ? [{ id: "yes", label: c("coAskYes") }, { id: "no", label: c("coAskNo") }] : q.choices;
    return (
      <fieldset className="fm-co-ask" id={id} tabIndex={-1} aria-describedby={described} disabled={disabled}>
        <legend>{name}</legend>
        {help}
        {q.kind === "date" ? <Days q={q} c={c} value={value} onChange={onChange} today={today} locale={locale} /> : (
          <div className="fm-co-ask-picks" data-photos={choices.some((o) => "photoUrl" in o && o.photoUrl) || undefined}>
            {choices.map((o) => (
              <label key={o.id} className="fm-co-ask-pick">
                <input type="radio" name={id} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} />
                {"photoUrl" in o && o.photoUrl ? <img src={o.photoUrl} alt="" loading="lazy" decoding="async" /> : null}
                <span>{o.label}</span>
              </label>
            ))}
          </div>
        )}
        {!q.required && value && <button type="button" className="fm-co-ask-clear" onClick={() => onChange("")}>{c("coAskClear")}</button>}
        {wrong}
      </fieldset>
    );
  }
  const left = q.max - value.length;
  const field = { id, value, maxLength: q.max, disabled, "aria-invalid": problem ? true : undefined, "aria-describedby": [described, q.kind === "text" && `${id}-left`].filter(Boolean).join(" ") || undefined, "aria-required": q.required || undefined, className: "fm-co-input" };
  return (
    <div className="fm-co-ask" data-photo={photo ? "" : undefined}>
      {photo && <img className="fm-co-ask-photo" src={photo} alt="" loading="lazy" decoding="async" />}
      <div>
        <label htmlFor={id}>{name}</label>
        {help}
        {q.kind === "long"
          ? <textarea {...field} rows={3} onChange={(e) => onChange(e.target.value.slice(0, q.max))} />
          : <input {...field} {...(q.kind === "other" ? INPUT[q.input] : { autoComplete: "off" })} onChange={(e) => onChange(e.target.value.slice(0, q.max))} />}
        {q.kind === "text" && <p id={`${id}-left`} className="fm-co-note fm-co-ask-left">{c("coAskLeft", { count: left })}</p>}
        {wrong}
      </div>
    </div>
  );
}

/** Two weeks of days, seven across; the shop's closed days stay in the row, crossed out, so the week still reads right. */
function Days({ q, c, value, onChange, today, locale }: { q: CheckoutQuestion; c: Copy; value: string; onChange: (day: string) => void; today: string; locale?: string }) {
  const all = dayChoices(q, today, 400);
  const at = all.findIndex((d) => d.day === value);
  const [shown, setShown] = useState(() => Math.max(2 * WEEK, Math.ceil((at + 1) / WEEK) * WEEK));
  const words = (day: string, how: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { ...how, timeZone: "UTC" });
  return (
    <>
      <div className="fm-co-ask-days">
        {all.slice(0, shown).map(({ day, open }) => (
          <label key={day} className="fm-co-ask-day" data-closed={open ? undefined : ""}>
            <input type="radio" name={askId(q.id)} value={day} checked={value === day} disabled={!open} onChange={() => onChange(day)}
              aria-label={words(day, { weekday: "long", month: "long", day: "numeric" })} />
            <span aria-hidden="true">{words(day, { weekday: "short" })}<b>{words(day, { day: "numeric" })}</b>{words(day, { month: "short" })}</span>
          </label>
        ))}
      </div>
      {all.length > shown && <button type="button" className="fm-co-ask-clear" onClick={() => setShown(shown + 2 * WEEK)}>{c("coAskMoreDays")}</button>}
    </>
  );
}
