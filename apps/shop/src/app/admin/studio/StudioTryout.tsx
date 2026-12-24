// "Try it first" (designer stage 12): half the shoppers see a changed look, and the shop counts which half buys. How it
// reaches them is in features/site/tryout.ts; what the numbers can honestly say is in tryoutAnswer.ts.
import { useCallback, useEffect, useState } from "react";
import { PrimaryButton, SecondaryButton, StatusBadge } from "../riso/components";
import type { Tryout } from "../tryoutApi";
import { friendlyError } from "./friendlyError";
import { denied, DesignShot, type PlanProps } from "./StudioPlan";
import { designSize } from "./studioChecks";
import { sameDesign } from "./studioModel";
import { useSampleReview } from "./StudioSampleReview";
import { formatToronto, type ScheduleEntry } from "./themeSchedule";
import { tryoutAnswer, type TryoutAnswer } from "./tryoutAnswer";

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
/** 4,217 is false precision for a guess: two figures are enough. */
const roughly = (n: number) => n < 100 ? n : Number(n.toPrecision(2));
const howLong = (weeks: number | null) => weeks === null ? "Come back in a day or two to see how long it could take." : weeks > 26 ? "At this pace that would take more than half a year. A bigger change shows sooner." : `At this pace that takes about ${many(weeks, "more week")}.`;
function answerWords(a: TryoutAnswer): [string, string] {
  if (a.state === "new") return ["The new look sells more", `${a.rateB} in 100 shoppers bought, against ${a.rateA} with the look you have now.`];
  if (a.state === "old") return ["The look you have now sells more", `${a.rateA} in 100 shoppers bought, against ${a.rateB} with the new one.`];
  if (a.state === "same") return ["No clear difference", "Enough shoppers have seen both, and they buy about as often. Keep the one you like."];
  return ["Too early to tell", a.more ? `Each look needs about ${many(roughly(a.more), "more shopper")} for a fair answer. ${howLong(a.weeks)}` : "It runs for a whole week at least, so one busy day can’t decide it."];
}
const STATE_WORDS = { over: "Ended", "kept-new": "Kept the new look", "kept-old": "Kept the old look", running: "Running" } as const;

export function StudioTryout(p: PlanProps) {
  const [tests, setTests] = useState<Tryout[] | null>(null);
  const [plans, setPlans] = useState<ScheduleEntry[]>([]);
  const [trouble, setTrouble] = useState<"off" | "failed" | null>(null);
  const [source, setSource] = useState("draft");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const [list, planned] = await Promise.all([p.tryouts.list(), p.api.list().catch(() => [])]); setTests(list); setPlans(planned); setTrouble(null); }
    catch (err) { setTests([]); setTrouble(denied(err) ? "off" : "failed"); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);

  const theme = source.startsWith("theme:") ? p.savedThemes.find(t => `theme:${t.id}` === source) : null, design = theme ? theme.design : p.draft;
  const now = tests?.find(t => t.state === "running"), over = now ? undefined : tests?.find(t => t.state === "over"), test = now || over;
  const samples = useSampleReview(design, tests && !test ? source : null);
  const same = !test && sameDesign(design, p.live), large = designSize(design).bytes > 900_000;
  const running = plans.find(e => e.status === "live" && e.kind === "campaign"), next = plans.filter(e => e.status === "scheduled").sort((a, b) => a.startAt.localeCompare(b.startAt))[0];

  const act = async (work: () => Promise<void>, doing: string, done: string) => {
    setBusy(true);
    try { await work(); p.say("ok", done); await load(); }
    catch (err) { if (denied(err)) setTrouble("off"); else p.say("err", friendlyError(err, doing)); }
    finally { setBusy(false); }
  };
  const start = () => act(() => p.tryouts.start({ name: theme?.name || "Your draft", design }), "start it", "Started. Half your shoppers see the new look from now on.");
  const finish = async (id: string, keep: "new" | "old") => {
    if (keep === "new" && !(await p.askConfirm({ title: "Give everyone the new look?", message: "Every shopper sees it from now on. The look you have now stays in Version history.", confirmLabel: "Use the new look" }))) return;
    await act(async () => { await p.tryouts.finish(id, keep); if (keep === "new") p.onLiveChanged(); }, "end it", keep === "new" ? "Every shopper sees the new look now." : "Ended. Every shopper sees the look you have now.");
  };

  if (trouble === "off") return <p className="studio-plan-empty" role="status">Trying a change isn’t switched on for your shop yet. Try again later, or contact support.</p>;
  if (trouble === "failed") return <p className="studio-plan-empty" role="alert">Couldn’t load this just now. <SecondaryButton size="sm" onClick={() => { setTests(null); setTrouble(null); void load(); }}>Try again</SecondaryButton></p>;
  if (!p.everPublished) return <p className="studio-plan-empty" role="status">Publish your website first. After that you can try a change on half your shoppers.</p>;
  if (!tests) return <p className="studio-plan-empty">Loading…</p>;

  const answer = test ? tryoutAnswer(test, test.startedAt, test.endedAt ? Date.parse(test.endedAt) : Date.now()) : null, [says, why] = answer ? answerWords(answer) : ["", ""];
  const lookOf = async (which: "A" | "B") => which === "A" ? p.live : now ? p.tryouts.design() : design;
  const side = (which: "A" | "B") => <figure data-tryout-side={which} data-ahead={answer?.state === (which === "A" ? "old" : "new") || undefined}>
    <figcaption><strong>{which === "A" ? "The look you have now" : test ? "The new look" : theme ? theme.name : "Your draft"}</strong><span>Half your shoppers</span></figcaption>
    <DesignShot load={() => lookOf(which)} against={() => lookOf(which === "A" ? "B" : "A")} of={`${now ? now.id : source} ${which}`} picture={p.picture} label={which === "A" ? "The look you have now" : "The new look"} />
    {test && <dl><div><dt>Shoppers</dt><dd>{test[`seen${which}`].toLocaleString("en-CA")}</dd></div><div><dt>Bought</dt><dd>{test[`bought${which}`].toLocaleString("en-CA")}</dd></div><div><dt>In 100</dt><dd>{answer![`rate${which}`]}</dd></div></dl>}
  </figure>;
  const old = tests.filter(t => t !== test && t.state !== "running");

  return <div className="studio-tryout" data-tryout={now ? "running" : over ? "over" : "new"}>
    {test && answer && <div className="studio-tryout-answer" role="status" data-answer={answer.state}><div><h3>{over && answer.state === "early" ? "It ended before there was a fair answer" : says}</h3>
      <p>{over ? "Something else went live, so every shopper sees that now." : why}</p></div>
      <div className="studio-plan-actions">{now ? <>
        {(answer.state === "old" ? ["old", "new"] as const : ["new", "old"] as const).map((keep, i) => { const Button = i === 0 && answer.state !== "early" ? PrimaryButton : SecondaryButton; return <Button key={keep} disabled={busy} onClick={() => finish(now.id, keep)}>{keep === "new" ? "Use the new look" : answer.state === "early" ? "Stop trying it" : "Keep the look I have"}</Button>; })}
      </> : <PrimaryButton disabled={busy} onClick={() => finish(over!.id, "old")}>Try something else</PrimaryButton>}</div>
    </div>}
    {!over && <div className="studio-tryout-sides">{side("A")}{side("B")}</div>}
    {over && <div className="studio-tryout-sides" data-numbers-only><p className="studio-hint">{many(over.seenA, "shopper")} saw the look you had and {over.boughtA.toLocaleString("en-CA")} bought. {many(over.seenB, "shopper")} saw the new one and {over.boughtB.toLocaleString("en-CA")} bought.</p></div>}
    {!test && <div className="studio-tryout-start">
      {p.savedThemes.length > 0 && <label className="studio-scheme-field">What to try<select value={source} onChange={e => setSource(e.target.value)}><option value="draft">Your draft, as it is now</option>{p.savedThemes.map(t => <option key={t.id} value={`theme:${t.id}`}>{t.name}</option>)}</select></label>}
      {same ? <p className="studio-hint" data-tryout-same>Both are the same. Change something in your draft first, then come back.</p>
        : running ? <p className="studio-hint">“{running.name}” is on until {formatToronto(running.endAt)}, and you can try a change once it has ended.</p>
        : large ? <p className="studio-hint">This look is too large to try. Remove parts you don’t use first.</p> : <>
          {samples.review}
          {next && <p className="studio-dialog-warn">“{next.name}” goes live {formatToronto(next.startAt)}, and that ends this.</p>}
          <PrimaryButton disabled={busy || samples.blocked} onClick={start}>{busy ? "Starting…" : "Start trying it"}</PrimaryButton>
        </>}
      <p className="studio-hint">Each shopper keeps seeing the same look. Prices, products and paying stay the same for everyone. Only shoppers who said yes to cookies take part. A small shop may need weeks for a fair answer.</p>
    </div>}
    {now && <p className="studio-hint">It started {formatToronto(now.startedAt)}, and publishing or a planned look going live ends it.</p>}
    {old.length > 0 && <details className="studio-plan-past"><summary>Tried before</summary><ul className="studio-schedule-list">{old.map(t => <li key={t.id} className="studio-schedule-row"><div><span className="studio-schedule-title"><strong>{t.name}</strong><StatusBadge tone="neutral">{STATE_WORDS[t.state]}</StatusBadge></span>
      <small>{formatToronto(t.startedAt)}{t.endedAt ? ` to ${formatToronto(t.endedAt)}` : ""}</small><small>{`Bought: ${t.boughtA} of ${t.seenA} before, ${t.boughtB} of ${t.seenB} with the new look`}</small></div></li>)}</ul></details>}
  </div>;
}
