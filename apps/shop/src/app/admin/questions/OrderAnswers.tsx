// "Dana asked for": what the shopper answered at checkout (src/shared/checkoutQuestions.ts), above Pack and ship. The first
// day they picked is a calendar leaf, so the packer sees the date before anything else.
import { answerWords, isDay, orderAnswers } from "../../../shared/checkoutQuestions";
import "./questions.css";

const part = (day: string, how: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", ...how }).format(new Date(`${day}T12:00:00Z`));

export function OrderAnswers({ order }: { order: any }) {
  const answers = orderAnswers(order);
  if (!answers.length) return null;
  const day = answers.find((a) => a.kind === "date" && isDay(a.value));
  const rest = answers.filter((a) => a !== day);
  const first = String(order.customer?.name || "").trim().split(/\s+/)[0];
  return (
    <section className="cq-told" aria-labelledby="cq-told" data-day={day ? "" : undefined}>
      {day && (
        <time className="cq-leaf" dateTime={day.value} aria-label={answerWords(day)}>
          <span aria-hidden="true">{part(day.value, { month: "long" })}</span><b aria-hidden="true">{part(day.value, { day: "numeric" })}</b><em aria-hidden="true">{part(day.value, { weekday: "long" })}</em>
        </time>
      )}
      <div className="cq-answers">
        <h2 id="cq-told">{first ? `${first} asked for` : "They asked for"}</h2>
        <dl>
          {(rest.length ? rest : [day!]).map((a) => <div key={a.id} data-long={a.value.length > 60 || undefined}><dt>{a.label}</dt><dd>{answerWords(a)}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}
