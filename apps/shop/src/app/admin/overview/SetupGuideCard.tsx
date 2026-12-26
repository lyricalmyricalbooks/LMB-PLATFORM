import { useMemo, useState } from "react";
import { Check, ChevronDown, Copy, Mail, Megaphone } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import { growIntro, growSteps, nextStep, pageLabel, showGrow, skipDoneKey, type FirstWeekDoc, type FirstWeekFacts, type FirstWeekStep } from "../firstWeek";
import { ActionMenu, GhostButton, LoadingState, PrimaryButton, SecondaryButton } from "../riso/components";
import { adminMenu } from "../riso/nav";
import { combinedAdmin } from "../combined";
import { jumpWhenShown } from "../settingsLayout";
import { SETUP_LEAVE_EVENT } from "./setupLeave";
import { leadSideOf, shopKindOf } from "../servicesSetup";
import { featureOn } from "../../../shared/featureSwitches";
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
 * Home's Grow your shop, once the shop is open (one setup path plan, 8 December 2026; the setup half became Home's cards,
 * SetupHome.tsx, on 23 December 2026). One card: "N of M done", then every task as a row with a circle. One task is open at
 * a time (the next one by default): why it matters and one button to its real page. It stays until it is put away, done,
 * or the shop has had five orders.
 */
export function SetupGuideCard({ doc, setDoc, facts, onOpen, inWindow = false }: {
  /** Drawn in the window Home's "When you have a minute" opens: the window has the title. */
  inWindow?: boolean;
  doc: FirstWeekDoc;
  setDoc: (next: FirstWeekDoc) => void;
  /** Null parts are still loading. */
  facts: FirstWeekFacts;
  onOpen?: (tab: string) => void;
}) {
  const loading = !facts.books || !facts.readiness || facts.settings === undefined;
  // Buttons name pages the way this shop's menu does (Online store or Design, Bookings or Calendar).
  const menu = useMemo(() => {
    const kind = shopKindOf(doc);
    return adminMenu(combinedAdmin(), kind === "both" ? "both" : kind === "services" ? "services" : "shop", leadSideOf(doc));
  }, [doc]);
  const withPages = useMemo<FirstWeekFacts>(() => ({ ...facts, pageName: (tab: string) => pageLabel(menu, tab) }), [facts, menu]);
  const shown = useMemo(() => (loading ? [] : growSteps(doc, withPages)), [loading, doc, withPages]);

  const [saving, setSaving] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  // The row the owner opened; null follows the next task.
  const [picked, setPicked] = useState<string | null>(null);

  if (loading) return <section className="rp-sg" aria-label="Grow your shop"><LoadingState label="Checking your shop…" /></section>;
  if (!showGrow(doc, shown, facts)) return null;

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
    void change("hide", { ...doc, done: { ...doc.done, growHidden: at } }, { done: { growHidden: at } });
    toast.success("Put away. Help › Setup guide brings it back.");
  };
  // The task's own page: a Settings tab and card where it names one, else its admin page.
  const go = (s: FirstWeekStep) => {
    window.dispatchEvent(new Event(SETUP_LEAVE_EVENT));
    if (s.hash) { window.location.hash = s.hash; if (s.anchor) jumpWhenShown(s.anchor); return; }
    if (s.tab) onOpen?.(s.tab);
  };

  const needed = shown.filter(s => s.group === "grow");
  const total = needed.length;
  const done = needed.filter(s => s.done).length;
  const next = nextStep(shown);
  const active = picked === null ? next?.id ?? "" : picked;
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
          <span className="rp-sr-only">{s.skipped ? " (skipped)" : s.done ? " (done)" : ""}</span>
          {s.skipped && <span className="rp-sg-note" aria-hidden>Skipped</span>}
        </button>
        {isOpen && (
          <div id={panel} className="rp-sg-task-body">
            <p>{s.why}{s.id === "tell" && onOpen && featureOn(facts.settings, "linkpage") && <> <button type="button" className="rp-sg-inline" onClick={() => onOpen("linkPage")}>Make one page for your bio</button></>}</p>
            <div className="rp-sg-actions">{actions(s)}</div>
          </div>
        )}
      </li>
    );
  };

  const title = "Grow your shop";
  const list = !collapsed && <div id="setup-guide-tasks"><ol className="rp-sg-tasks">{shown.map(row)}</ol></div>;
  return (
    <section className="rp-sg" aria-labelledby={inWindow ? undefined : "setup-guide-title"} aria-label={inWindow ? title : undefined} data-mode="grow" data-in-window={inWindow || undefined}>
      {!inWindow && <header className="rp-sg-head">
        <div className="rp-sg-heading">
          <h2 id="setup-guide-title">{title}</h2>
          <p>{growIntro(doc)}</p>
        </div>
        <div className="rp-sg-tools">
          <ActionMenu label={`${title} options`} actions={[{ label: "Put this list away", onSelect: dismiss }]} />
          <button type="button" className="rp-sg-collapse" aria-expanded={!collapsed} aria-controls="setup-guide-tasks"
            aria-label={collapsed ? `Show ${title.toLowerCase()}` : `Hide ${title.toLowerCase()}`} onClick={() => setCollapsed(v => !v)}>
            <ChevronDown size={18} aria-hidden style={{ transform: collapsed ? undefined : "rotate(180deg)" }} />
          </button>
        </div>
      </header>}
      <div className="rp-sg-progress">
        <span>{done} of {total} done</span>
        <span className="rp-sg-bar" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </span>
      </div>
      {list}
      {inWindow && <GhostButton size="sm" onClick={dismiss}>Put this list away</GhostButton>}
    </section>
  );
}
