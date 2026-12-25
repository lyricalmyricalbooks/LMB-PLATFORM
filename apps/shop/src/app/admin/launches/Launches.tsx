// Products › Launches (24 December 2026): something new gathers a list of people before it goes on sale. A launch is a
// Coming soon product; this page shows who is waiting and when each one opens. The rules live in functions/launches.js.
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { studioHash } from "../../lib/studioLocation";
import { Board, BoardTile, Bars, FilterTabs, ListCard, longWord, Photo, StepTrack } from "../riso/board";
import { MoreMenu } from "../riso/calm";
import { EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SecondaryButton, useConfirm, type MenuAction } from "../riso/components";
import { MONEY_SIGN } from "../moneySign";
import { plainError } from "../plainError";
import { saveTable } from "../xlsxWriter";
import { ChangeDate, PlanLaunch } from "./PlanLaunch";
import { OneLaunchPage } from "./OneLaunch";
import { launchesApi, peopleCsv, type ComingLaunch, type LaunchList, type PastLaunch } from "./launchesApi";
import { joinBars, takeReopened } from "./launchBits";
import { clockWords, dayWords, untilWords } from "./launchDates";
import { beforeWords, whoWords } from "./earlyWords";
import { takingsWords } from "./resultWords";
import "../emailSender.css";
import "../bringBack.css";
import "./launches.css";

const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
type Tab = "all" | "soon" | "past";
type Handled = { id: string; title: string; launchAt: string; waiting: number; upcoming: boolean };

export function Launches({ settings }: { settings: any }) {
  const [list, setList] = useState<LaunchList | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [planning, setPlanning] = useState(false);
  const [dating, setDating] = useState<Handled | null>(null);
  const [openId, setOpenId] = useState(takeReopened);
  // Goes up when something changed, so an open launch reads itself again.
  const [round, setRound] = useState(0);
  const [confirm, confirmNode] = useConfirm();
  const alive = useRef(true);

  const load = useCallback(async () => {
    setFailed(false);
    try { const found = await launchesApi.list(); if (alive.current) setList(found); } catch { if (alive.current) setFailed(true); }
  }, []);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, [load]);
  const again = () => { setRound((n) => n + 1); void load(); };
  const act = async (work: () => Promise<unknown>, done: string, failure: string) => {
    try { await work(); toast.success(done); again(); return true; } catch (err) { toast.error(plainError(err, failure)); return false; }
  };

  const download = async (l: { id: string; title: string }) => {
    try {
      const { people } = await launchesApi.one(l.id);
      if (!people.length) { toast("Nobody has joined this list yet."); return; }
      saveTable(`${l.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "launch"}-list`, peopleCsv(people), "xlsx", "The list");
    } catch (err) { toast.error(plainError(err, "The list couldn't be downloaded")); }
  };
  const waitingWords = (n: number) => (n === 1 ? "the 1 person waiting" : `the ${n} people waiting`);
  const callOff = async (l: Handled) => {
    if (!(await confirm({ title: `Call off ${l.title}?`, message: `It comes off your website and goes back to being a draft. ${l.waiting ? `Nobody is written to, and ${waitingWords(l.waiting)} stay on its list in case you plan it again.` : "You can plan it again any time."}`, confirmLabel: "Call it off", tone: "danger" }))) return;
    if (await act(() => launchesApi.callOff(l.id, l.title), "Called off", "The launch wasn't called off")) setOpenId("");
  };
  const sellNow = async (l: Handled) => {
    if (!(await confirm({ title: `Put ${l.title} on sale now?`, message: l.waiting ? `Anyone can buy it straight away, and ${waitingWords(l.waiting)} get an email.` : "Anyone can buy it straight away.", confirmLabel: "Put it on sale" }))) return;
    await act(() => launchesApi.sellNow(l.id, l.title), "On sale now", "It wasn't put on sale");
  };
  const actionsFor = (l: Handled): Array<MenuAction | false> => [
    l.upcoming && { label: l.launchAt ? "Change the date" : "Add a date", onSelect: () => setDating(l) },
    l.upcoming && { label: "Put it on sale now", onSelect: () => { void sellNow(l); } },
    l.upcoming && { label: "Put it on your front page", onSelect: () => { window.location.hash = studioHash({ templateId: "heroPage", leftTab: "sections" }); } },
    { label: "Download the list", onSelect: () => { void download(l); } },
    l.upcoming && { label: "Call it off", tone: "danger", onSelect: () => { void callOff(l); } },
  ];

  const extras = (
    <>
      <PlanLaunch open={planning} onClose={() => setPlanning(false)} onPlanned={(id) => { setPlanning(false); setOpenId(id); toast.success("Your launch is planned"); again(); }} />
      <ChangeDate launch={dating} onClose={() => setDating(null)} onChanged={() => { setDating(null); toast.success("Date saved"); again(); }} />
      {confirmNode}
    </>
  );
  if (openId) return <><OneLaunchPage key={openId} id={openId} round={round} settings={settings} onBack={() => setOpenId("")} onDownload={(l) => { void download(l); }} onAddDate={setDating} onSaved={again} actionsFor={actionsFor} />{extras}</>;
  if (failed) return <ErrorState title="Your launches couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={() => { void load(); }} />;
  if (!list) return <LoadingState label="Loading…" />;

  const { upcoming, past, weeks } = list;
  if (!upcoming.length && !past.length) return (
    <>
      <EmptyState sketch="cards" tone="lilac" title="Tell people before it's out" description="Pick something new. Your website shows it as Coming soon with a list to join, and everyone on the list hears the moment it's on sale."
        action={<PrimaryButton onClick={() => setPlanning(true)}>Plan a launch</PrimaryButton>} />
      {extras}
    </>
  );
  const next = upcoming.find((l) => l.launchAt) || upcoming[0];
  const last = past[0];
  const total = upcoming.reduce((n, l) => n + l.waiting, 0);
  const rows: Array<{ coming?: ComingLaunch; past?: PastLaunch }> = [
    ...(tab === "past" ? [] : upcoming.map((coming) => ({ coming }))), ...(tab === "soon" ? [] : past.map((p) => ({ past: p }))),
  ];
  return (
    <div className="es-page lm">
      <PageActions><PrimaryButton onClick={() => setPlanning(true)}>Plan a launch</PrimaryButton></PageActions>
      <Board label="At a glance">
        {next ? (
          <BoardTile title="Next launch" tone="lilac" className="lm-next" media={next.photo ? <img className="lm-hero" src={next.photo} alt="" /> : undefined}>
            <p className="rp-btile-big" data-size="name" data-long={longWord(next.title)}>{next.title}</p>
            <p className="rp-btile-line">{next.launchAt ? `${dayWords(next.launchAt)}, ${clockWords(next.launchAt)}.` : "No date yet."}{next.early && next.early.people > 0 && <><br />{whoWords(next.early.who, next.early.people)} {next.early.people === 1 ? "gets" : "get"} in {beforeWords(Math.round((Date.parse(next.launchAt) - Date.parse(next.early.at)) / 60000))}.</>}</p>
            <div className="rp-btile-foot"><SecondaryButton onClick={() => setOpenId(next.id)}>Open</SecondaryButton></div>
          </BoardTile>
        ) : (
          <BoardTile title="Next launch" tone="lilac" className="lm-next">
            <p className="rp-btile-big" data-size="name">Nothing planned</p>
            <p className="rp-btile-line">Pick something new and start its list.</p>
          </BoardTile>
        )}
        <BoardTile title="People waiting" chart="lilac">
          <p className="rp-btile-big">{total.toLocaleString("en-US")}</p>
          {weeks.some((week) => week.n) ? <Bars ends label="People who joined each week" bars={joinBars(weeks)} /> : <p className="rp-btile-note">{total ? "Nobody new in the last four weeks" : "Names show here as people join"}</p>}
        </BoardTile>
        {last ? (
          <BoardTile title="Last launch" tone="mint" art="coins">
            <p className="rp-btile-big" data-size="money">{takingsWords(last.firstDay, MONEY_SIGN)}</p>
            <p className="rp-btile-note">{last.title}, first day</p>
            <div className="rp-btile-foot"><SecondaryButton onClick={() => setOpenId(last.id)}>See how it went</SecondaryButton></div>
          </BoardTile>
        ) : (
          <BoardTile title="Last launch" tone="mint" art="coins"><p className="rp-btile-note">Your first one shows here once it's on sale.</p></BoardTile>
        )}
      </Board>
      <ListCard label="Your launches" head={<FilterTabs<Tab> label="Show" value={tab} onChange={setTab}
        tabs={[{ id: "all", label: "All", count: upcoming.length + past.length }, { id: "soon", label: "Coming up", count: upcoming.length }, { id: "past", label: "Past", count: past.length }]} />}>
        {rows.length ? (
          <ul className="lm-rows">
            {rows.map(({ coming, past: gone }) => {
              const l = (coming || gone)!;
              const at = coming ? coming.launchAt : gone!.launchedAt;
              const people = coming ? coming.waiting : gone!.waited;
              return (
                <li key={l.id}>
                  <Photo src={l.photo} name={l.title} size={56} />
                  <button type="button" className="lm-name" onClick={() => setOpenId(l.id)}><strong>{l.title}</strong><em>{at ? `${dayWords(at)}${coming ? `, ${clockWords(at)}` : ""}` : "No date yet"}</em></button>
                  <span className="lm-note">{coming ? (at ? sentence(untilWords(at)) : "Add one when you know it") : people ? `${people.toLocaleString("en-US")} ${people === 1 ? "was" : "were"} waiting` : ""}</span>
                  <StepTrack of={coming?.early ? 3 : 2} step={!coming ? 2 : coming.early && Date.parse(coming.early.at) <= Date.now() ? 2 : 1} text={!coming ? "On sale" : coming.early && Date.parse(coming.early.at) <= Date.now() ? "Early access is open" : "Gathering names"} />
                  <span className="lm-num">{coming ? <><b>{coming.waiting.toLocaleString("en-US")}</b>waiting</> : <><b>{takingsWords(gone!.firstDay, MONEY_SIGN)}</b>first day</>}</span>
                  <MoreMenu label={`More for ${l.title}`} actions={actionsFor({ id: l.id, title: l.title, launchAt: coming?.launchAt || "", waiting: people || 0, upcoming: !!coming })} />
                </li>
              );
            })}
          </ul>
        ) : <EmptyState inline title={tab === "past" ? "Nothing has launched yet" : "Nothing coming up"} description={tab === "past" ? "A launch moves here once it's on sale." : "Plan a launch and it shows here."} />}
      </ListCard>
      {extras}
    </div>
  );
}
