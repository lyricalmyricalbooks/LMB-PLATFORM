// One launch: what happens when, the email each step sends, and who is on the list.
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { auth } from "../../../lib/firebase";
import { emailDefaultsFor, withShopEmailWords } from "../../../shared/shopSells";
import { pressName } from "../../features/site/shopIdentity";
import { productHref } from "../../lib/productHref";
import { adminApi } from "../api";
import { compilePreviewHtml, DEFAULT_SETTINGS, PreviewFrame, type NotificationSettings, type TemplateKey } from "../customerEmail";
import { openEmailNext } from "../emailMoments";
import { emailSenderData } from "../emailSenderApi";
import { plainError } from "../plainError";
import { Bars, Board, BoardTile, Initials } from "../riso/board";
import { MoreMenu } from "../riso/calm";
import { ErrorState, LoadingState, PageActions, PageHead, PrimaryButton, SecondaryButton, type MenuAction } from "../riso/components";
import { useShopSells } from "../shopWords";
import { joinBars, reopenLaunch } from "./launchBits";
import { agoWords, clockWords, dayWords, untilWords } from "./launchDates";
import { launchesApi, type OneLaunch } from "./launchesApi";
import { AfterLaunch } from "./AfterLaunch";
import { EarlyAccess } from "./EarlyAccess";
import { beforeWords, choiceProblem, sameChoice, type EarlyChoice, type EarlySaved } from "./earlyWords";

type Step = { id: TemplateKey; when: string; title: string; who: string; sent: string; now: boolean };
const choiceOf = ({ on, who, groupId, first, minutes, keep, max }: EarlySaved): EarlyChoice => ({ on, who, groupId, first, minutes, keep, max });
const people = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "person" : "people"}`;

/** "on Friday, January 15 at 10 am", as the server writes it (functions/launches.js launchWhen). */
const emailDate = (iso: string, french: boolean) => (iso && !french ? `on ${dayWords(iso)} at ${clockWords(iso)}` : french ? "bientôt" : "soon");

export function OneLaunchPage({ id, round, settings, onBack, onDownload, onAddDate, onSaved, actionsFor }: {
  id: string; round: number; settings: any; onBack: () => void; onDownload: (l: { id: string; title: string }) => void; onAddDate: (l: { id: string; title: string; launchAt: string; waiting: number; upcoming: boolean }) => void; onSaved: () => void;
  actionsFor: (l: { id: string; title: string; launchAt: string; waiting: number; upcoming: boolean }) => Array<MenuAction | false>;
}) {
  const [launch, setLaunch] = useState<OneLaunch | null>(null);
  const [failed, setFailed] = useState(false);
  const [notes, setNotes] = useState<any>(null);
  const [at, setAt] = useState<TemplateKey>("launch_joined");
  const [testing, setTesting] = useState(false);
  const [draft, setDraft] = useState<EarlyChoice | null>(null);
  const [saving, setSaving] = useState(false);
  const sells = useShopSells();
  const asked = useRef(0);
  const load = useCallback(async () => {
    const mine = ++asked.current;
    setFailed(false);
    try { const found = await launchesApi.one(id); if (mine === asked.current) { setLaunch(found); setDraft(found.early && choiceOf(found.early)); } } catch { if (mine === asked.current) setFailed(true); }
  }, [id]);
  useEffect(() => { void load(); return () => { asked.current++; }; }, [load, round]);
  useEffect(() => {
    let alive = true;
    adminApi.getNotificationSettings().then((n) => { if (alive) setNotes(n || {}); }, () => { if (alive) setNotes({}); });
    return () => { alive = false; };
  }, []);

  const back = { label: "Launches", onClick: onBack };
  if (failed) return <><PageHead title="Launch" back={back} /><ErrorState title="This launch couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={() => { void load(); }} /></>;
  if (launch?.results) return <AfterLaunch launch={launch} results={launch.results} onBack={onBack} onDownload={() => onDownload(launch)} />;
  if (!launch || !notes) return <><PageHead title="Launch" back={back} /><LoadingState label="Loading…" /></>;

  const { upcoming, launchAt, launchedAt, waiting } = launch;
  const defaults = emailDefaultsFor(sells, DEFAULT_SETTINGS);
  const data = withShopEmailWords(sells, {
    ...defaults, ...notes, brand: { ...DEFAULT_SETTINGS.brand, ...notes.brand },
    launch_joined: { ...defaults.launch_joined, ...notes.launch_joined }, launch_early: { ...defaults.launch_early, ...notes.launch_early }, launch_out: { ...defaults.launch_out, ...notes.launch_out },
  } as NotificationSettings, DEFAULT_SETTINGS);
  const early = launch.early, earlyOn = !!draft?.on && !!launchAt;
  const problem = draft && early ? choiceProblem(draft, early.pieces) : "";
  const dirty = !!draft && !!early && !sameChoice(draft, choiceOf(early));
  const earlyAt = earlyOn ? new Date(Date.parse(launchAt) - draft.minutes * 60000).toISOString() : "";
  const begun = earlyOn && early?.on && Date.parse(earlyAt) <= Date.now();
  const on = (key: "launch_joined" | "launch_early" | "launch_out") => notes[key]?.enabled !== false;
  const steps: Step[] = [
    { id: "launch_joined", when: upcoming ? "Now" : "Before", title: "People join the list", who: upcoming ? `${waiting.toLocaleString("en-US")} waiting` : `${people(waiting)} joined`, now: upcoming && !begun,
      sent: on("launch_joined") ? "Goes to each person as they join." : "This email is switched off." },
    ...(earlyOn && draft.minutes > 0 ? [{ id: "launch_early" as const, when: `${dayWords(earlyAt)}, ${clockWords(earlyAt)}`, title: begun ? "Early access is open" : "Early access opens", who: beforeWords(draft.minutes).replace(/^./, (c) => c.toUpperCase()), now: !!begun,
      sent: on("launch_early") ? "Each person gets their own link. It works for them alone." : "This email is switched off." }] : []),
    { id: "launch_out", when: upcoming ? (launchAt ? `${dayWords(launchAt)}, ${clockWords(launchAt)}` : "No date yet") : `${dayWords(launchedAt)}, ${clockWords(launchedAt)}`, title: "On sale to everyone", who: upcoming ? (earlyOn ? "The rest of the list hears" : "The list hears first") : "On sale now", now: !upcoming,
      sent: on("launch_out") ? (upcoming ? (earlyOn ? "Goes to the list, except anyone who already bought." : "Goes to everyone on the list when it opens.") : "Went to everyone on the list.") : "This email is switched off." },
  ];
  const step = steps.find((s) => s.id === at) || steps[0];
  const french = settings?.design?.language === "fr";
  const words = data[step.id] || defaults[step.id];
  const shopName = String(settings?.communications?.fromName || "").trim() || pressName(settings);
  const html = compilePreviewHtml(step.id, data, null, shopName, defaults, french ? "fr" : "en", [{ title: launch.title, price: "", photo: launch.photo }] as any, { launch_date: emailDate(launchAt, french) });
  const heading = String(words.subject || defaults[step.id].subject).replace(/\{\{\s*item_title\s*\}\}/g, launch.title).replace(/\{\{[^}]*\}\}/g, "").trim();
  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try { await launchesApi.early(id, launch.title, draft); toast.success(draft.on ? "Early access is set" : "Early access is off"); onSaved(); } catch (err) { toast.error(plainError(err, "Early access wasn't saved")); } finally { setSaving(false); }
  };
  const changeWords = () => {
    reopenLaunch(id);
    openEmailNext(step.id, { label: launch.title, hash: "launches" });
    window.location.hash = "settings/notifications";
  };
  const sendTest = async () => {
    const email = auth.currentUser?.email || "";
    if (!email) { toast.error("Sign in again to send yourself a test."); return; }
    setTesting(true);
    try { await emailSenderData.call({ templateId: step.id, email, language: french ? "fr" : "en" }); toast.success(`Sent to ${email}`); } catch (err) { toast.error(plainError(err, "The test email wasn't sent")); } finally { setTesting(false); }
  };
  const description = !upcoming ? `Went on sale ${dayWords(launchedAt)} at ${clockWords(launchedAt)}.`
    : launchAt ? `On sale ${dayWords(launchAt)} at ${clockWords(launchAt)}, ${untilWords(launchAt)}.` : "Coming soon, with no date yet.";
  return (
    <div className="es-page lm">
      <PageHead title={launch.title} description={description} back={back} />
      <PageActions>
        <SecondaryButton onClick={() => { window.open(`${import.meta.env.BASE_URL.replace(/\/$/, "")}${productHref(launch.slug)}`, "_blank", "noreferrer"); }}>See it on your website</SecondaryButton>
        {dirty && <PrimaryButton onClick={() => { void save(); }} disabled={saving || !!problem}>{saving ? "Saving…" : "Save"}</PrimaryButton>}
        <MoreMenu label={`More for ${launch.title}`} actions={actionsFor({ id, title: launch.title, launchAt, waiting, upcoming })} />
      </PageActions>
      {upcoming && early && draft && <EarlyAccess key={round} id={id} saved={early} choice={draft} onChange={(next) => { if (next.on && !draft.on) setAt("launch_early"); setDraft(next); }} hasDate={!!launchAt} mailOn={on("launch_early")} onAddDate={() => onAddDate({ id, title: launch.title, launchAt, waiting, upcoming })} problem={problem} />}
      <div className="lm-plan">
        <div className="lm-side">
          <ol className="lm-line" aria-label="What happens when">
            {steps.map((s) => (
              <li key={s.id} data-now={s.now || undefined} data-shown={s.id === step.id || undefined}>
                <button type="button" aria-pressed={s.id === step.id} onClick={() => setAt(s.id)}><em>{s.when}</em><strong>{s.title}</strong><span>{s.who}</span></button>
              </li>
            ))}
          </ol>
          <Board label="The list">
            <BoardTile title={upcoming ? "On the list" : "Were on the list"} chart="lilac" phone>
              <p className="rp-btile-big">{waiting.toLocaleString("en-US")}</p>
              {launch.weeks.some((week) => week.n) && <Bars ends label="People who joined each week" bars={joinBars(launch.weeks)} />}
              {launch.newest.length ? (
                <ul className="lm-new" aria-label="Newest names">
                  {launch.newest.map((p) => <li key={p.email}><Initials name={p.name || p.email} size={36} /><b title={p.email}>{p.name || p.email}</b>{p.best ? <em>Best customer</em> : null}<span>{agoWords(p.joinedAt)}</span></li>)}
                </ul>
              ) : <p className="rp-btile-note">{upcoming ? "Names show here as people join on your website." : "Nobody was waiting for this one."}</p>}
            </BoardTile>
          </Board>
        </div>
        <section className="bb-card lm-mail" aria-label="The email">
          <div className="lm-mailhead">
            <div><h2>{heading}</h2><p>{step.sent}</p></div>
            <SecondaryButton onClick={changeWords}>Change the words</SecondaryButton>
            <SecondaryButton onClick={() => { void sendTest(); }} disabled={testing}>{testing ? "Sending…" : "Send me a test"}</SecondaryButton>
          </div>
          <div className="bb-mail"><PreviewFrame key={step.id} title={heading} html={html} /></div>
        </section>
      </div>
    </div>
  );
}
