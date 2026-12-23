import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Copy, Mail, Megaphone } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import {
  addedSince, firstWeekSteps, growIntro, growSteps, nextStep, openBlockers, pageLabel, progressToSave,
  shopIsOpen, showFirstWeek, showGrow, skipDoneKey, type FirstWeekDoc, type FirstWeekFacts, type FirstWeekStep,
} from "../firstWeek";
import { ActionMenu, GhostButton, LoadingState, PrimaryButton, SecondaryButton, StatusBadge } from "../riso/components";
import { adminMenu } from "../riso/nav";
import { combinedAdmin } from "../combined";
import { jumpWhenShown } from "../settingsLayout";
import { SETUP_LEAVE_EVENT } from "./setupLeave";
import { leadSideOf, shopKindOf } from "../servicesSetup";
import { publicAddress } from "./publicAddress";
import "./setupGuide.css";

/** A short note to the owner's own people, ready in their mail app: they only add the names. */
export function tellEmailHref(address: string, name?: string): string {
  const shop = name?.trim() || "My shop";
  const subject = `${shop} is open`;
  const body = `Hi,\n\n${shop} is open, and you're one of the first to know. Have a look: ${address}\n\nThank you for cheering me on.\n`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Home's Setup guide (one setup path plan, 8 December 2026, laid out like Shopify's setup guide at Julian's ask). One card:
 * "N of M tasks complete" over the needed tasks only (the same number as the top bar's "Open · N to go"), then every task
 * as a row with a circle. One task is open at a time (the next one by default): why it matters and one button to its real
 * page. Optional tasks can be skipped; the web address and sales tax can be ticked by hand. Open your shop is the last row,
 * free once nothing blocks a sale. Once the shop is open the same card is Grow your shop (`growSteps`), until it is put
 * away, done, or the shop has had five orders. Dismissed from its ⋯ menu; Help › Setup guide brings it back.
 * The setup steps' progress is saved for the platform's trial emails (plan 6.10).
 */
export function SetupGuideCard({ doc, setDoc, facts, onOpen, onSetWall, onResume }: {
  doc: FirstWeekDoc;
  setDoc: (next: FirstWeekDoc) => void;
  /** Null parts are still loading. */
  facts: FirstWeekFacts;
  onOpen?: (tab: string) => void;
  /** Takes the under-construction wall down (Dashboard's switch); true when it did. */
  onSetWall?: (on: boolean) => Promise<boolean>;
  /** Continue the step-by-step Get started, for a shop that paused it. */
  onResume?: () => void;
}) {
  const loading = !facts.books || !facts.readiness || facts.settings === undefined;
  // Buttons name pages the way this shop's menu does (Online store or Design, Bookings or Calendar).
  const menu = useMemo(() => {
    const kind = shopKindOf(doc);
    return adminMenu(combinedAdmin(), kind === "both" ? "both" : kind === "services" ? "services" : "shop", leadSideOf(doc));
  }, [doc]);
  const withPages = useMemo<FirstWeekFacts>(() => ({ ...facts, pageName: (tab: string) => pageLabel(menu, tab) }), [facts, menu]);
  const steps = useMemo(() => firstWeekSteps(doc, withPages), [doc, withPages]);
  const grow = !loading && shopIsOpen(facts.settings);
  const growList = useMemo(() => (grow ? growSteps(doc, withPages) : []), [grow, doc, withPages]);
  const shown = grow ? growList : steps;

  const [saving, setSaving] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  // The optional tasks stay folded until asked for: only what the shop needs to open is on the page.
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [blocked, setBlocked] = useState<ReturnType<typeof openBlockers> | null>(null);
  // The row the owner opened; null follows the next task.
  const [picked, setPicked] = useState<string | null>(null);
  const savedProgress = useRef("");
  // Tasks new since the owner last saw the guide, fixed when the card first shows.
  const [added] = useState(() => addedSince(doc, steps));

  // The platform reads the progress for the trial emails: saved once the facts are in, and again only when it changes.
  useEffect(() => {
    if (loading) return;
    const progress = progressToSave(doc, steps, new Date().toISOString());
    if (!progress) return;
    const key = `${progress.steps.join()}|${progress.done.join()}`;
    if (savedProgress.current === key) return;
    savedProgress.current = key;
    adminApi.updateFirstWeek({ progress }).catch(() => { savedProgress.current = ""; });
  }, [loading, doc, steps]);

  if (loading) return <section className="rp-sg" aria-label="Setup guide"><LoadingState label="Checking your shop…" /></section>;
  if (grow ? !showGrow(doc, growList, facts) : !showFirstWeek(doc, steps, added)) return null;

  const change = async (what: string, next: FirstWeekDoc, write: Parameters<typeof adminApi.updateFirstWeek>[0]) => {
    const before = doc;
    setDoc(next); setSaving(what);
    try { await adminApi.updateFirstWeek(write); }
    catch { setDoc(before); toast.error("That wasn't saved. Check your connection and try again."); }
    finally { setSaving(""); }
  };
  const mark = (key: string) => {
    const at = new Date().toISOString();
    setPicked(null);
    void change(key, { ...doc, done: { ...doc.done, [key]: at } }, { done: { [key]: at } });
  };
  const dismiss = () => {
    const at = new Date().toISOString();
    if (grow) void change("hide", { ...doc, done: { ...doc.done, growHidden: at } }, { done: { growHidden: at } });
    else void change("hide", { ...doc, hiddenAt: at }, { hiddenAt: at });
    toast.success("Guide put away. Help › Setup guide brings it back.");
  };
  const openShop = async () => {
    const blockers = openBlockers(facts.readiness);
    setBlocked(blockers);
    if (blockers.length || !onSetWall) return;
    setSaving("open");
    try { await onSetWall(false); } finally { setSaving(""); }
  };
  // The task's own page: a Settings tab and card where it names one, else its admin page.
  const go = (s: FirstWeekStep) => {
    window.dispatchEvent(new Event(SETUP_LEAVE_EVENT));
    if (s.hash) { window.location.hash = s.hash; if (s.anchor) jumpWhenShown(s.anchor); return; }
    if (s.tab) onOpen?.(s.tab);
  };

  const needed = shown.filter(s => s.group === "ready" || s.group === "grow");
  const total = needed.length;
  const done = needed.filter(s => s.done).length;
  const next = nextStep(shown);
  const active = picked === null ? next?.id ?? "" : picked;
  const fresh = new Set(added.filter(id => steps.some(s => s.id === id && !s.done)));
  const blockers = openBlockers(facts.readiness);
  const address = publicAddress(facts.settings);
  const name = facts.settings?.info?.name;

  const tell = async (how: "copy" | "email" | "post") => {
    if (how === "copy") {
      try { await navigator.clipboard.writeText(address); toast.success("Link copied. Paste it anywhere you tell people about your shop."); }
      catch { toast(`Your shop's address: ${address}`); }
    }
    if (how === "post") onOpen?.("channels");
    if (!doc.done?.tell) mark("tell");
  };

  const actions = (s: FirstWeekStep) => {
    if (s.id === "open") {
      return <PrimaryButton size="sm" busy={saving === "open"} disabled={!!saving || !onSetWall || blockers.length > 0} onClick={() => void openShop()}>Open your shop</PrimaryButton>;
    }
    if (s.id === "tell") {
      return <>
        <PrimaryButton size="sm" onClick={() => void tell("copy")}><Copy size={14} aria-hidden /> Copy your link</PrimaryButton>
        <SecondaryButton size="sm" onClick={() => { window.location.href = tellEmailHref(address, name); void tell("email"); }}><Mail size={14} aria-hidden /> Email your people</SecondaryButton>
        {onOpen && <GhostButton size="sm" onClick={() => void tell("post")}><Megaphone size={14} aria-hidden /> Post it</GhostButton>}
      </>;
    }
    const canGo = !!(s.hash || (s.tab && onOpen));
    return <>
      {canGo && s.action && (s.done
        ? <SecondaryButton size="sm" onClick={() => go(s)}>{s.action}</SecondaryButton>
        : <PrimaryButton size="sm" onClick={() => go(s)}>{s.action}</PrimaryButton>)}
      {s.kind === "manual" && !s.done && <GhostButton size="sm" disabled={saving === s.id} onClick={() => mark(s.id)}>{s.tickLabel || "Mark done"}</GhostButton>}
      {s.optional && !s.done && s.kind !== "manual" && <button type="button" className="rp-sg-skip" disabled={!!saving} onClick={() => mark(skipDoneKey(s.id))}>Skip</button>}
    </>;
  };

  const row = (s: FirstWeekStep) => {
    const isOpen = s.id === active;
    const panel = `setup-task-${s.id}`;
    const state = s.done ? (s.skipped ? "skipped" : "done") : "todo";
    return (
      <li key={s.id} className="rp-sg-task" data-open={isOpen} data-state={state} data-next={s.id === next?.id || undefined}>
        <button type="button" className="rp-sg-task-head" aria-expanded={isOpen} aria-controls={panel} onClick={() => setPicked(isOpen ? "" : s.id)}>
          <span className="rp-sg-circle" aria-hidden>{s.done && !s.skipped && <Check size={12} strokeWidth={3} />}</span>
          <span className="rp-sg-task-title">{s.title}</span>
          {fresh.has(s.id) && <StatusBadge tone="info" glyph={false}>New</StatusBadge>}
          <span className="rp-sr-only">{s.skipped ? " (skipped)" : s.done ? " (done)" : ""}</span>
          {s.skipped && <span className="rp-sg-note" aria-hidden>Skipped</span>}
        </button>
        {isOpen && (
          <div id={panel} className="rp-sg-task-body">
            <p>{s.id === "open" && s.done ? "Your shop is open. Anyone with your address can browse and buy." : s.why}</p>
            {s.id === "open" && !s.done && (blocked ?? blockers).length > 0 && (
              <div role={blocked ? "alert" : undefined} className="rp-sg-blockers">
                <p>{(blocked ?? blockers).length === 1 ? "One thing to finish first:" : `${(blocked ?? blockers).length} things to finish first:`}</p>
                <ul>
                  {(blocked ?? blockers).map(b => <li key={b.id}>{onOpen && b.tab ? <button type="button" onClick={() => { onOpen(b.tab); if (b.anchor) jumpWhenShown(b.anchor); }}>{b.label}</button> : b.label}</li>)}
                </ul>
              </div>
            )}
            {!(s.id === "open" && s.done) && <div className="rp-sg-actions">{actions(s)}</div>}
          </div>
        )}
      </li>
    );
  };

  const groupOf = (g: FirstWeekStep["group"]) => shown.filter(s => s.group === g);
  const extras = groupOf("extra");
  // A task that is new since the last visit, or the one that is next, is never hidden in the fold.
  const showExtras = extrasOpen || extras.some(s => s.id === next?.id || fresh.has(s.id));
  const title = grow ? "Grow your shop" : "Setup guide";
  const list = !collapsed && (
    <div id="setup-guide-tasks">
      {grow ? <ol className="rp-sg-tasks">{shown.map(row)}</ol> : <>
        <ol className="rp-sg-tasks">{groupOf("ready").map(row)}</ol>
        <ol className="rp-sg-tasks">{groupOf("launch").map(row)}</ol>
        {extras.length > 0 && <div className="rp-sg-extras">
          <button type="button" className="rp-sg-extras-head" aria-expanded={showExtras} aria-controls="setup-guide-extras" onClick={() => setExtrasOpen(!showExtras)}>
            <span><strong>When you have time</strong><small>{extras.filter(s => !s.done).length ? `${extras.filter(s => !s.done).length} optional ${extras.filter(s => !s.done).length === 1 ? "extra" : "extras"}` : "All done"}</small></span>
            <ChevronDown size={18} aria-hidden style={{ transform: showExtras ? "rotate(180deg)" : undefined }} />
          </button>
          {showExtras && <ol id="setup-guide-extras" className="rp-sg-tasks">{extras.map(row)}</ol>}
        </div>}
      </>}
    </div>
  );
  return (
    <section className="rp-sg" aria-labelledby="setup-guide-title" data-mode={grow ? "grow" : "setup"}>
      <header className="rp-sg-head">
        <div className="rp-sg-heading">
          <h2 id="setup-guide-title">{title}</h2>
          {grow && <p>{growIntro(doc)}</p>}
        </div>
        <div className="rp-sg-tools">
          {onResume && !grow && <GhostButton size="sm" onClick={onResume}>Continue step by step</GhostButton>}
          <ActionMenu label={`${title} options`} actions={[{ label: grow ? "Put this list away" : "Dismiss guide", onSelect: dismiss }]} />
          <button type="button" className="rp-sg-collapse" aria-expanded={!collapsed} aria-controls="setup-guide-tasks"
            aria-label={collapsed ? `Show ${title.toLowerCase()}` : `Hide ${title.toLowerCase()}`} onClick={() => setCollapsed(v => !v)}>
            <ChevronDown size={18} aria-hidden style={{ transform: collapsed ? undefined : "rotate(180deg)" }} />
          </button>
        </div>
      </header>
      <div className="rp-sg-progress">
        <span>{done} of {total} {grow ? "done" : "tasks complete"}</span>
        <span className="rp-sg-bar" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </span>
      </div>
      {list}
    </section>
  );
}
