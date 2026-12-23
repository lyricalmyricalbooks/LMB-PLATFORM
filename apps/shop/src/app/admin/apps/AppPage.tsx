// One app's own page: what it does in three steps, how to connect it (or how it's doing), what it gets and what it never
// gets. The same page for every app; only where Connect leads differs (catalog.ts `connect`).
import { useState, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { BackLink, GhostButton, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextField } from "../riso/components";
import type { AppPermission, InstalledApp, StoreApp } from "../appActivity";
import type { AppEntry } from "./catalog";
import { ago, isConnected, type AppState } from "./states";
import { AppLogo, StateBadge, StepPicture, lookOf } from "./AppBits";

/** What the page can do with this app; a missing one hides its button. */
export type AppActions = {
  connect?: (values: Record<string, string>) => Promise<void>;
  /** Opens where it connects: its settings page, or the platform's permission page. */
  open?: { label: string; onClick: () => void; outside?: boolean };
  choose?: (id: string) => Promise<void>;
  test?: () => Promise<void>;
  /** The private phrase the other app can check our orders with. */
  phrase?: () => Promise<string>;
  disconnect?: () => Promise<void>;
};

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

function ConnectSteps({ entry, actions, again, onCancel }: { entry: AppEntry; actions: AppActions; again?: boolean; onCancel?: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const { busy, error, setError, run } = useBusy();
  const fields = actions.connect ? entry.fields ?? [] : [];
  const full = fields.every((f) => (values[f.key] ?? "").trim());
  const submit = async () => { if (await run("connect", () => actions.connect!(values))) setValues({}); };
  return (
    <section className="ap-tile-card" aria-label="Connect">
      <h2>{again ? "Connect again" : entry.connect === "settings" || entry.connect === "page" ? "How to connect" : "Connect your account"}</h2>
      {entry.steps.length > 0 && (
        <ol className="ap-steps">
          {entry.steps.map((s) => (
            <li key={s.text}><span>{s.text}</span>{s.open && <a className="rp-btn rp-btn-secondary rp-btn-sm" href={s.open.url} target="_blank" rel="noopener noreferrer">{s.open.label}</a>}</li>
          ))}
        </ol>
      )}
      {fields.length > 0 && (
        <form className="ap-form" onSubmit={(e) => { e.preventDefault(); if (full && !busy) void submit(); }}>
          {fields.map((f, i) => (
            <TextField key={f.key} label={f.label} placeholder={f.placeholder} value={values[f.key] ?? ""} autoComplete="off" spellCheck={false} hint={f.hint}
              error={i === fields.length - 1 && error ? error : undefined} onChange={(e) => { setValues((v) => ({ ...v, [f.key]: e.target.value })); setError(""); }} />
          ))}
          <div className="ap-actions">
            <PrimaryButton type="submit" busy={busy === "connect"} disabled={!full || !!busy}>{busy ? "Checking…" : "Connect"}</PrimaryButton>
            {onCancel && <GhostButton onClick={onCancel}>Cancel</GhostButton>}
            <p className="ap-line">We check it before saving</p>
          </div>
        </form>
      )}
      {actions.open && (
        <div className="ap-actions">
          <PrimaryButton icon={actions.open.outside ? <ExternalLink size={15} aria-hidden /> : undefined} onClick={actions.open.onClick}>{actions.open.label}</PrimaryButton>
        </div>
      )}
    </section>
  );
}

/** A connected app: how it's doing, the list it uses, a test, and Disconnect. */
function Running({ entry, state, actions, extra, onAgain }: { entry: AppEntry; state: AppState; actions: AppActions; extra?: ReactNode; onAgain?: () => void }) {
  const c = state.connection;
  const { busy, error, run } = useBusy();
  const [pick, setPick] = useState(c?.choice?.id ?? "");
  const [picking, setPicking] = useState(state.status === "choose");
  const [tested, setTested] = useState(false);
  const [phrase, setPhrase] = useState("");
  const facts = ([
    ["Account", c?.account], ["Sends to", c?.choice?.name],
    [c?.counts === "readers" ? "Readers sent" : "Orders sent", typeof c?.count === "number" ? c.count.toLocaleString() : undefined],
    ["Last sent", ago(c?.lastAt)],
  ] as Array<[string, string | undefined]>).filter(([, v]) => v);
  return (
    <section className="ap-tile-card" aria-label="How it's doing">
      <h2>{state.status === "fix" ? "It needs you" : state.status === "choose" ? "One more step" : "It's working"}</h2>
      {state.words && state.status !== "choose" && (state.status === "fix" || !c?.count) && <p className="ap-page-words">{state.words}</p>}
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
      {c?.note && <p className="ap-page-words">{c.note}</p>}
      {phrase && <TextField label="Signing phrase" value={phrase} readOnly hint="Give it only to that app. It proves an order really came from your shop." onFocus={(e) => e.currentTarget.select()} />}
      {error && <p role="alert" className="ap-problem">{error}</p>}
      {tested && !error && <p role="status" className="ap-line">Sent. Look for it in {entry.name}.</p>}
      <div className="ap-actions">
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
  );
}

export function AppPage({ entry, state, actions, extra, below, onBack }: {
  entry: AppEntry; state: AppState | undefined; actions: AppActions;
  /** More about a connected app, inside its tile. */
  extra?: ReactNode;
  /** An app whose steps are drawn right here (QuickBooks). */
  below?: ReactNode; onBack: () => void;
}) {
  const [again, setAgain] = useState(false);
  const connected = isConnected(state);
  const canPaste = Boolean(actions.connect && entry.fields?.length);
  return (
    <div className="ap-page" data-app-page={entry.id}>
      <BackLink label="App store" onClick={onBack} />
      <Hero entry={entry} state={state} />
      {below ?? (
        <div className="ap-page-body">
          <div className="ap-column">
            {!state || state.status === "checking" ? <section className="ap-tile-card"><p className="ap-line" role="status">Checking…</p></section>
              : state.status === "soon" ? <section className="ap-tile-card"><h2>Opening soon</h2><p className="ap-line">{entry.name} isn't ready to connect yet.</p></section>
                : connected && !again ? <Running entry={entry} state={state} actions={actions} extra={extra} onAgain={canPaste ? () => setAgain(true) : undefined} />
                  : <ConnectSteps entry={entry} actions={actions.connect && connected ? { ...actions, connect: async (v) => { await actions.connect!(v); setAgain(false); } } : actions} again={connected} onCancel={connected ? () => setAgain(false) : undefined} />}
          </div>
          <div className="ap-column">
            <section className="ap-tile-card ap-gets"><List title={entry.id === "anyapp" ? "What it gets" : `What ${entry.name.replace(/ and Instagram ads| ads$/, "")} gets`} items={entry.gets} /><List title="What it never gets" items={entry.never} no /></section>
            <section className="ap-tile-card"><h2>Cost</h2><p>{entry.cost}</p></section>
          </div>
        </div>
      )}
    </div>
  );
}

/** Another maker's app, from its own words and the permissions it asks for. */
export function OtherAppPage({ app, installed, addAddress, onRemove, onBack }: {
  app: StoreApp | InstalledApp; installed: boolean; addAddress?: string; onRemove: () => Promise<void>; onBack: () => void;
}) {
  const { busy, error, run } = useBusy();
  const store = "description" in app ? app : null;
  return (
    <div className="ap-page" data-app-page={app.appId}>
      <BackLink label="App store" onClick={onBack} />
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
            {store?.blockName && <p className="ap-line" data-app-offers-block="">It adds a block to your website, “{store.blockName}”. Place it in Studio, under Add section, then Apps.</p>}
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
