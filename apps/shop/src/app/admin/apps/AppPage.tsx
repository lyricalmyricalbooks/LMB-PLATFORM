// One app's own page: what it does in three steps, how to connect it (or how it's doing), what it gets and what it never
// gets. The same page for every app; only where Connect leads differs (catalog.ts `connect`).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { BackLink, GhostButton, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextField } from "../riso/components";
import type { AppPermission, InstalledApp, StoreApp } from "../appActivity";
import type { AppEntry } from "./catalog";
import { ago, isConnected, type AppState } from "./states";
import { findPasted } from "./pasted";
import { SentList, leftOver } from "./SentList";
import { AppLogo, StateBadge, StepPicture, lookOf } from "./AppBits";

/** What the page can do with this app; a missing one hides its button. */
export type AppActions = {
  connect?: (values: Record<string, string>) => Promise<void>;
  /** The company's own sign-in instead of a paste, where it can be used. */
  signIn?: () => Promise<void>;
  /** Opens where it connects: its settings page, or the platform's permission page. */
  open?: { label: string; onClick: () => void; outside?: boolean };
  choose?: (id: string) => Promise<void>;
  test?: () => Promise<void>;
  /** Sends one order that didn't go, or every one. */
  again?: (key?: string) => Promise<void>;
  /** Puts the shop's cookie banner back on, for an app that can't run without a yes. */
  banner?: () => Promise<void>;
  /** The private phrase the other app can check our orders with. */
  phrase?: () => Promise<string>;
  disconnect?: () => Promise<void>;
};

/** Just back from the company's sign-in: finishing, or why it didn't. */
export type Arrived = { busy: boolean; problem: string };

function useBusy() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const run = async (what: string, job: () => Promise<void>) => {
    setBusy(what); setError("");
    try { await job(); return true; } catch (e: any) { setError(e?.message || "That didn't work. Try again."); return false; } finally { setBusy(""); }
  };
  return { busy, error, setError, run };
}

function List({ title, items, no }: { title: string; items: string[]; no?: boolean }) {
  if (!items.length) return null;
  return <div><h2>{title}</h2><ul className="ap-ticks" data-no={no || undefined}>{items.map((x) => <li key={x}>{x}</li>)}</ul></div>;
}

function Hero({ entry, state }: { entry: AppEntry; state?: AppState }) {
  return (
    <section className="ap-page-hero">
      <div>
        <div className="ap-page-name">
          <AppLogo look={entry.look} size={72} />
          <div>
            <h2>{entry.name}{entry.beta && <span className="rp-beta-tag" title="New. Tell us how it goes from Help.">Beta</span>}</h2>
            <p>{entry.kind}</p>
          </div>
        </div>
        <p className="ap-page-lead">{entry.lead}</p>
        {isConnected(state) && <StateBadge state={state} />}
      </div>
      <ol className="ap-flow">
        {entry.flow.map(([picture, title, sub]) => (
          <li key={title}><StepPicture picture={picture} look={entry.look} /><div><p className="ap-name">{title}</p><p className="ap-line">{sub}</p></div></li>
        ))}
      </ol>
    </section>
  );
}

/** Reading what's copied needs the browser's yes; without that the box takes a normal paste. */
const canRead = () => typeof navigator !== "undefined" && typeof navigator.clipboard?.readText === "function";

/**
 * Paste apps: open the right page, do one thing there, come back and paste. The black button is always the next thing to
 * press. A paste is checked at once, and only what looks like this app's code ever leaves the page.
 */
function PasteSteps({ entry, connect, onCancel }: { entry: AppEntry; connect: NonNullable<AppActions["connect"]>; onCancel?: () => void }) {
  const field = entry.fields![0];
  const opens = entry.steps.some((s) => s.open);
  const [away, setAway] = useState(!opens);
  const [text, setText] = useState("");
  const { busy, error, setError, run } = useBusy();
  const box = useRef<HTMLDivElement>(null);
  const focus = () => box.current?.querySelector("input")?.focus();
  // Back from the other page: the box is ready for a paste.
  useEffect(() => {
    if (!opens || !away) return;
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [opens, away]);

  const send = async (raw: string) => {
    const found = findPasted(entry.id, raw);
    if ("wrong" in found) { setError(found.wrong); return; }
    setText(found.value);
    if (await run("connect", () => connect({ [field.key]: found.value }))) setText("");
  };
  const readCopied = async () => {
    let copied = "";
    try { copied = await navigator.clipboard.readText(); } catch { setError("Your browser didn't let us read it. Paste it in the box instead."); focus(); return; }
    // What was copied may be something private: it stays out of the box unless it's what this app needs.
    await send(copied);
  };
  const read = !text.trim() && canRead();
  const Next = away || text ? PrimaryButton : SecondaryButton;
  return (
    <form className="ap-form" onSubmit={(e) => { e.preventDefault(); if (!busy) void (read ? readCopied() : send(text)); }}>
      <ol className="ap-steps">
        {entry.steps.map((s) => (
          <li key={s.text} data-done={s.open && away ? "" : undefined}>
            <span>{s.text}</span>
            {s.open && (
              <a className={`rp-btn ${away || text ? "rp-btn-secondary" : "rp-btn-primary"}`} href={s.open.url} target="_blank" rel="noopener noreferrer" onClick={() => setAway(true)}>{s.open.label}<ExternalLink size={15} aria-hidden /></a>
            )}
          </li>
        ))}
        <li className="ap-paste">
          <div ref={box}>
            <TextField label={field.label} placeholder={field.placeholder} value={text} autoComplete="off" spellCheck={false} hint={field.hint} error={error || undefined} disabled={!!busy}
              onChange={(e) => { setText(e.target.value); setError(""); }}
              onPaste={(e) => { const copied = e.clipboardData.getData("text"); if (text.trim() || !copied || busy) return; e.preventDefault(); setText(copied.trim()); void send(copied); }} />
          </div>
          <div className="ap-actions">
            <Next type="submit" busy={!!busy} disabled={!!busy || (!read && !text.trim())}>{busy ? "Checking…" : read ? "Paste and connect" : "Connect"}</Next>
            {onCancel && <GhostButton onClick={onCancel}>Cancel</GhostButton>}
          </div>
        </li>
      </ol>
    </form>
  );
}

function ConnectSteps({ entry, actions, arrived, again, already, onCancel }: { entry: AppEntry; actions: AppActions; arrived?: Arrived; again?: boolean; /** Another app that already does this job, where one is enough. */ already?: string; onCancel?: () => void }) {
  const { busy, error, run } = useBusy();
  const [byHand, setByHand] = useState(false);
  const paste = actions.connect && entry.fields?.length ? <PasteSteps entry={entry} connect={actions.connect} onCancel={onCancel} /> : null;
  const problem = error || arrived?.problem;
  if (arrived?.busy) return <section className="ap-tile-card" aria-label="Connect"><h2>Finishing with {entry.name}</h2><p className="ap-line" role="status">This takes a few seconds.</p></section>;
  return (
    <section className="ap-tile-card" aria-label="Connect">
      <h2>{again ? "Connect again" : paste ? "Connect your account" : "How to connect"}</h2>
      {already && <p className="ap-notice" role="note">{already} already gets your readers. With both connected, someone could get the same newsletter twice.</p>}
      {paste && actions.signIn && !byHand ? (
        <>
          <p>Sign in to {entry.name} and say yes. You come straight back here, with nothing to copy.</p>
          {problem && <p role="alert" className="ap-problem">{problem}</p>}
          <div className="ap-actions">
            <PrimaryButton busy={busy === "signIn"} disabled={!!busy} onClick={() => void run("signIn", actions.signIn!)}>Continue with {entry.name}</PrimaryButton>
            <GhostButton onClick={() => setByHand(true)}>Paste a code instead</GhostButton>
            {onCancel && <GhostButton onClick={onCancel}>Cancel</GhostButton>}
          </div>
        </>
      ) : paste ?? (entry.steps.length > 0 && <ol className="ap-steps">{entry.steps.map((s) => <li key={s.text}><span>{s.text}</span></li>)}</ol>)}
      {actions.open && (
        <div className="ap-actions">
          <PrimaryButton icon={actions.open.outside ? <ExternalLink size={15} aria-hidden /> : undefined} onClick={actions.open.onClick}>{actions.open.label}</PrimaryButton>
        </div>
      )}
    </section>
  );
}

/** The list people mean, when one is plainly it. */
const likelyList = (choices: Array<{ id: string; name: string }> = []) => choices.find((x) => /newsletter/i.test(x.name))?.id ?? "";

const TITLE: Partial<Record<AppState["status"], string>> = { fix: "It needs you", choose: "One more step", quiet: "It isn't running" };
/** What still hasn't gone while the app is stopped, and what happens to it. */
const stuckWords = (failed: number, waiting: number) => {
  const n = failed + waiting;
  if (!n) return "";
  const what = `${n} ${n === 1 ? "order is" : "orders are"} still to go.`;
  return failed ? `${what} Connect it again, then send ${n === 1 ? "it" : "them"} from here.` : `${what} ${n === 1 ? "It goes" : "They go"} by ${n === 1 ? "itself" : "themselves"} once it's connected again.`;
};

/** A connected app: how it's doing, the list it uses, a test, and Disconnect. */
function Running({ entry, state, actions, extra, onAgain }: { entry: AppEntry; state: AppState; actions: AppActions; extra?: ReactNode; onAgain?: () => void }) {
  const c = state.connection;
  const { busy, error, run } = useBusy();
  const [pick, setPick] = useState(c?.choice?.id ?? likelyList(c?.choices));
  const [picking, setPicking] = useState(state.status === "choose");
  const [tested, setTested] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [sending, setSending] = useState("");
  const sendAgain = async (key?: string) => {
    setSending(key ?? "all");
    try { await run("again", () => actions.again!(key)); } finally { setSending(""); }
  };
  const facts = ([
    ["Account", c?.account], ["Sends to", c?.choice?.name],
    [c?.counts === "readers" ? "Readers sent" : "Orders sent", typeof c?.count === "number" ? c.count.toLocaleString() : undefined],
    ["Last sent", ago(c?.lastAt)],
  ] as Array<[string, string | undefined]>).filter(([, v]) => v);
  return (<>
    <section className="ap-tile-card" aria-label="How it's doing">
      <h2>{state.status === "resend" ? state.words : TITLE[state.status] ?? (c ? "It's working" : "It's on")}</h2>
      {state.status === "quiet" ? <p className="ap-page-words">Your cookie banner is off, so shoppers can't say yes, and {entry.name} gets nothing until they can.</p>
        : state.status === "resend" ? <p className="ap-page-words">Everything else went. Send {c?.failed === 1 ? "it" : "them"} again when you're ready.</p>
          : state.words && state.status !== "choose" && (state.status === "fix" || !c?.count) && <p className="ap-page-words">{state.words}</p>}
      {state.status === "fix" && leftOver(c) > 0 && <p className="ap-page-words">{stuckWords(c?.failed ?? 0, c?.waiting ?? 0)}</p>}
      {facts.length > 0 && <dl className="ap-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {picking && actions.choose && (
        <form className="ap-form" onSubmit={(e) => { e.preventDefault(); if (pick) void run("choose", async () => { await actions.choose!(pick); setPicking(false); }); }}>
          <SelectField label={entry.choose ?? "Where should they go?"} value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose one</option>
            {(c?.choices ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </SelectField>
          <div className="ap-actions"><PrimaryButton type="submit" busy={busy === "choose"} disabled={!pick || !!busy}>Use this one</PrimaryButton></div>
        </form>
      )}
      {extra}
      {c?.note && !c.recent?.length && <p className="ap-page-words">{c.note}</p>}
      {phrase && <TextField label="Signing phrase" value={phrase} readOnly hint="Give it only to that app. It proves an order really came from your shop." onFocus={(e) => e.currentTarget.select()} />}
      {error && <p role="alert" className="ap-problem">{error}</p>}
      {tested && !error && <p role="status" className="ap-line">Sent. Look for it in {entry.name}.</p>}
      <div className="ap-actions">
        {state.status === "resend" && actions.again && <PrimaryButton busy={sending === "all"} disabled={!!sending || !!busy} onClick={() => void sendAgain()}>{c?.failed === 1 ? "Send it again" : `Send all ${c?.failed} again`}</PrimaryButton>}
        {state.status === "quiet" && actions.banner && <PrimaryButton busy={busy === "banner"} disabled={!!busy} onClick={() => void run("banner", actions.banner!)}>Turn the cookie banner on</PrimaryButton>}
        {state.status === "fix" && onAgain && <PrimaryButton onClick={onAgain}>Connect again</PrimaryButton>}
        {actions.open && (state.status === "fix" && !onAgain
          ? <PrimaryButton icon={actions.open.outside ? <ExternalLink size={15} aria-hidden /> : undefined} onClick={actions.open.onClick}>{actions.open.label}</PrimaryButton>
          : <SecondaryButton icon={actions.open.outside ? <ExternalLink size={15} aria-hidden /> : undefined} onClick={actions.open.onClick}>{actions.open.label}</SecondaryButton>)}
        {actions.test && state.status !== "choose" && <SecondaryButton busy={busy === "test"} disabled={!!busy} onClick={() => { setTested(false); void run("test", actions.test!).then((ok) => setTested(ok)); }}>Send a test</SecondaryButton>}
        {actions.phrase && !phrase && <SecondaryButton busy={busy === "phrase"} disabled={!!busy} onClick={() => void run("phrase", async () => setPhrase(await actions.phrase!()))}>Show signing phrase</SecondaryButton>}
        {!picking && actions.choose && c?.choice && <SecondaryButton onClick={() => setPicking(true)}>Change list</SecondaryButton>}
        {state.status !== "fix" && onAgain && <GhostButton onClick={onAgain}>Change details</GhostButton>}
        {actions.disconnect && <GhostButton busy={busy === "off"} disabled={!!busy} onClick={() => void run("off", actions.disconnect!)}>Disconnect</GhostButton>}
      </div>
    </section>
    {c && <SentList connection={c} busy={sending} onAgain={actions.again && state.status !== "fix" ? (key) => void sendAgain(key) : undefined} />}
  </>);
}

export function AppPage({ entry, state, actions, arrived, onArrivedSeen, extra, below, already, which, backTo = "App store", onBack }: {
  entry: AppEntry; state: AppState | undefined; actions: AppActions; arrived?: Arrived; onArrivedSeen?: () => void;
  /** More about a connected app, inside its tile. */
  extra?: ReactNode;
  /** An app whose steps are drawn right here (QuickBooks). */
  below?: ReactNode;
  /** The name of a connected app that already does this job, where one is enough. */
  already?: string;
  /** "Not sure which?", beside the steps while it isn't connected. */
  which?: ReactNode;
  /** The tab Back goes to. */
  backTo?: string; onBack: () => void;
}) {
  const [again, setAgain] = useState(false);
  const connected = isConnected(state);
  const canPaste = Boolean(actions.connect && entry.fields?.length);
  return (
    <div className="ap-page" data-app-page={entry.id} data-off={connected ? undefined : ""}>
      <BackLink label={backTo} onClick={onBack} />
      <Hero entry={entry} state={state} />
      {below ?? (
        <div className="ap-page-body">
          <div className="ap-column">
            {!state || state.status === "checking" ? <section className="ap-tile-card"><p className="ap-line" role="status">Checking…</p></section>
              : state.status === "soon" ? <section className="ap-tile-card"><h2>Opening soon</h2><p className="ap-line">{entry.name} isn't ready to connect yet.</p></section>
                : connected && !again && !arrived ? <Running entry={entry} state={state} actions={actions} extra={extra} onAgain={canPaste ? () => setAgain(true) : undefined} />
                  : <ConnectSteps entry={entry} actions={actions.connect && connected ? { ...actions, connect: async (v) => { await actions.connect!(v); setAgain(false); } } : actions} arrived={arrived} again={connected} already={connected ? undefined : already} onCancel={connected ? () => { setAgain(false); onArrivedSeen?.(); } : undefined} />}
          </div>
          <div className="ap-column">
            {!connected && which}
            <section className="ap-tile-card ap-gets"><List title={entry.id === "anyapp" ? "What it gets" : `What ${entry.name.replace(/ and Instagram ads| ads$/, "")} gets`} items={entry.gets} /><List title="What it never gets" items={entry.never} no /></section>
            <section className="ap-tile-card"><h2>Cost</h2><p>{entry.cost}</p></section>
          </div>
        </div>
      )}
    </div>
  );
}

/** Another maker's app, from its own words and the permissions it asks for. */
export function OtherAppPage({ app, installed, addAddress, onRemove, backTo = "App store", onBack }: {
  app: StoreApp | InstalledApp; installed: boolean; addAddress?: string; onRemove: () => Promise<void>; backTo?: string; onBack: () => void;
}) {
  const { busy, error, run } = useBusy();
  const store = "description" in app ? app : null;
  return (
    <div className="ap-page" data-app-page={app.appId}>
      <BackLink label={backTo} onClick={onBack} />
      <section className="ap-page-hero" data-plain="">
        <div>
          <div className="ap-page-name"><AppLogo look={lookOf(app)} size={72} /><div><h2>{app.name}</h2>{store && <p>{store.categoryName}</p>}</div></div>
          <p className="ap-page-lead">{app.tagline}</p>
          {installed && <StateBadge state={{ status: "working" }} />}
        </div>
      </section>
      <div className="ap-page-body">
        <div className="ap-column">
          <section className="ap-tile-card">
            <h2>{installed ? "It's working" : "Add it to your shop"}</h2>
            {store?.description && <p className="ap-description">{store.description}</p>}
            {store?.blockName && <p className="ap-line" data-app-offers-block="">It adds a block to your website, “{store.blockName}”. Place it in the designer, under Add section, then Apps.</p>}
            {error && <p role="alert" className="ap-problem">{error}</p>}
            <div className="ap-actions">
              {installed ? <SecondaryButton busy={busy === "off"} onClick={() => void run("off", onRemove)}>Remove</SecondaryButton>
                : addAddress && <PrimaryButton icon={<ExternalLink size={15} aria-hidden />} onClick={() => window.open(addAddress, "_blank", "noopener")}>Add</PrimaryButton>}
              {app.website && <a className="rp-btn rp-btn-ghost" href={app.website} target="_blank" rel="noopener noreferrer">Website</a>}
              {app.supportEmail && <a className="rp-btn rp-btn-ghost" href={`mailto:${app.supportEmail}`}>Get help</a>}
            </div>
          </section>
        </div>
        <div className="ap-column"><section className="ap-tile-card"><h2>It can</h2><Permissions permissions={app.permissions} /></section></div>
      </div>
    </div>
  );
}

/** What an app may see or change, with a tag on the ones holding customers' personal details. */
export function Permissions({ permissions }: { permissions: AppPermission[] }) {
  return (
    <ul className="ap-perms">
      {permissions.map((p) => <li key={p.scope}><span>{p.words}</span>{p.personal && <StatusBadge tone="warning" glyph={false}>Personal details</StatusBadge>}</li>)}
    </ul>
  );
}
