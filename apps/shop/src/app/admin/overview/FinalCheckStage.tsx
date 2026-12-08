import { jumpWhenShown } from "../settingsLayout";
import { useState } from "react";
import { LoadingState, SecondaryButton, SectionCard, StatusBadge } from "../riso/components";
import { openBlockers } from "../firstWeek";
import type { ReadinessItem } from "../launchReadiness";
import { openerTodoWords, type FinalCheckMarker } from "../finalCheckStage";
import { useShopWords } from "../shopWords";
import { LATER_LABEL, WizardActions } from "./WizardActions";
import type { RunStep } from "../startRun";

/**
 * Get started, the last step (plan 17.13): what is still missing, in plain words, the practice order (recommended, not required),
 * then Open my shop. `onOpenShop` takes the shop out of its private mode and resolves true when it has. "Finish later"
 * goes to the setup guide without recording anything, so the step comes back next time.
 */
/** Checks the final check suggests doing first, though they never stop the shop opening. */
const RECOMMENDED_FIRST = new Set(["sign-in"]);

/** Maps a readiness check id to its onboarding wizard step when one exists, or null for Settings/admin pages. */
export function wizardStepForBlocker(
  itemId: string,
  opts: { services?: boolean; platform?: "stripe" | "square" | null } = {},
): RunStep | null {
  if (itemId === "books") return "bring";
  if (itemId === "services") return "services";
  if (itemId === "payments") return opts.platform ? "payments" : null;
  if (itemId === "shipping") return opts.services ? null : "shipping";
  if (itemId === "contact" || itemId === "policies" || itemId === "details") return "details";
  return null;
}

export function FinalCheckStage({
  readiness,
  address,
  onOpen,
  onOpenShop,
  onDone,
  onFinishLater,
  onJumpStep,
  stepNumber,
  services = false,
  platform = null,
}: {
  readiness: ReadinessItem[] | null;
  /** The shop's web address (its free one, or a name the press connected), shown so the press knows where it opens. */
  address?: string;
  onOpen?: (tab: string) => void;
  onOpenShop: () => Promise<boolean>;
  onDone: (finalCheck: FinalCheckMarker) => Promise<void>;
  onFinishLater: () => void;
  onJumpStep?: (step: RunStep) => void;
  /** The step's number in this shop's opener, so a fix reads "Go to step 4". */
  stepNumber?: (step: RunStep) => number | null;
  services?: boolean;
  platform?: "stripe" | "square" | null;
}) {
  const w = useShopWords();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const title = "Open your shop";
  if (readiness === null) return <SectionCard title={title} collapsible={false}><LoadingState label="Checking your shop…" /></SectionCard>;

  const blockers = openBlockers(readiness);
  // Not required to open, but worth doing first: today, protecting the owner's own sign-in.
  const recommended = readiness.filter(item => RECOMMENDED_FIRST.has(item.id) && item.status === "warn");

  const open = async () => {
    if (busy) return;
    setBusy(true); setError("");
    // Once the shop is open, a failed save of the step must not say it wasn't, and a retry only saves the step.
    if (!isOpen) {
      try {
        if (!(await onOpenShop())) throw new Error("not opened");
        setIsOpen(true);
      } catch {
        setError("Your shop couldn't be opened yet. Check the list above and try again.");
        setBusy(false);
        return;
      }
    }
    try {
      await onDone({ at: new Date().toISOString(), opened: true });
    } catch {
      setError("Your shop is open, but this step couldn't be saved. Check your connection and press the button again.");
      setBusy(false);
    }
  };

  const fixItem = (item: ReadinessItem) => {
    const target = onJumpStep ? wizardStepForBlocker(item.id, { services, platform }) : null;
    if (target && onJumpStep) onJumpStep(target);
    else onOpen?.(item.tab);
  };

  const todoRow = (item: ReadinessItem) => {
    const words = openerTodoWords(item, services, w);
    const target = onJumpStep ? wizardStepForBlocker(item.id, { services, platform }) : null;
    const n = target && stepNumber ? stepNumber(target) : null;
    return (
      <li key={item.id} data-final-todo={item.id}>
        <span><strong>{words.title}</strong>{words.why && <span className="rp-hint">{words.why}</span>}</span>
        <SecondaryButton size="sm" onClick={() => fixItem(item)}>{n ? `Go to step ${n}` : item.action}</SecondaryButton>
      </li>
    );
  };
  const intro = blockers.length === 0
    ? "Everything you need is in place. Shoppers can buy as soon as you open."
    : `${blockers.length === 1 ? "One thing" : `${blockers.length} things`} before shoppers can buy. Everything else can wait.`;

  return (
    <SectionCard title={blockers.length ? "Almost there" : title} description={intro} collapsible={false}>
      <div style={{ display: "grid", gap: 18 }}>
        {blockers.length > 0
          ? <ul className="rp-run-todo" aria-label="Still to do before you open">{blockers.map(todoRow)}</ul>
          : <StatusBadge tone="success">Ready to open</StatusBadge>}

        {recommended.length > 0 && (
          <section aria-label="Worth doing first">
            <h3 className="rp-card-title" style={{ fontSize: "var(--rp-text-base)", margin: "0 0 8px" }}>Worth doing first</h3>
            <ul className="rp-run-todo">{recommended.map(todoRow)}</ul>
          </section>
        )}

        {address && (
          <div className="rp-run-fact">
            <span style={{ minWidth: 0 }}><span className="rp-run-fact-label">Opens at</span><span className="rp-mono" style={{ overflowWrap: "anywhere" }}>{address.replace(/^https?:\/\//, "")}</span></span>
            <SecondaryButton size="sm" onClick={() => { onOpen?.("general"); window.location.hash = "#settings/general/details"; jumpWhenShown("gs-domain"); }}>Change</SecondaryButton>
          </div>
        )}

        <p className="rp-hint" style={{ margin: 0 }} data-practice-tip="">
          Tip: try a practice order first. No money moves.{" "}
          <button type="button" className="rp-link-btn" onClick={() => onOpen?.("payments")}>Try one</button>
        </p>

        {error && <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>{error}</p>}
      </div>
      <WizardActions
        primary={{ label: busy ? "Opening…" : "Open my shop", disabled: busy || blockers.length > 0, onClick: () => void open() }}
        later={{ label: LATER_LABEL, disabled: busy, onClick: onFinishLater }}
      />
    </SectionCard>
  );
}
