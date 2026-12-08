import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronUp, ExternalLink, X } from "lucide-react";
import type { WizardStepItem } from "../openList";
import type { RunStep } from "../startRun";
import { GhostButton, IconButton, SecondaryButton, useFocusTrap } from "../riso/components";
import { useShopWords } from "../shopWords";
import "./onboardingWizard.css";

/**
 * Full-screen modal sheet over the dimmed admin for opening a new shop.
 * Desktop shows a clickable left step rail; phone collapses it into a top stepper.
 */
export function OnboardingWizard({
  shopName,
  steps,
  activeStep,
  celebrating = false,
  previewUrl,
  onSelectStep,
  onBack,
  onPause,
  children,
}: {
  shopName?: string | null;
  steps: WizardStepItem[];
  activeStep: RunStep | null;
  celebrating?: boolean;
  /** Live or private preview link for the shop while setting up. */
  previewUrl?: string;
  onSelectStep: (step: RunStep) => void;
  onBack?: () => void;
  onPause: () => void;
  children: ReactNode;
}) {
  const w = useShopWords();
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [mobileOpen, setMobileOpen] = useState(false);

  useFocusTrap(sheetRef, true, onPause);

  const doneCount = steps.filter((s) => s.state === "done").length;
  const currentIndex = activeStep ? steps.findIndex((s) => s.id === activeStep) : -1;
  const current = currentIndex >= 0 ? steps[currentIndex] : undefined;
  const name = shopName?.trim() || "your shop";

  const stepList = (
    <ol className="rp-wizard-rail-list">
      {steps.map((step, index) => {
        const isCurrent = !celebrating && step.id === activeStep;
        return (
          <li key={step.id}>
            <button
              type="button"
              className="rp-wizard-rail-btn"
              data-step={step.id}
              data-state={step.state}
              aria-current={isCurrent ? "step" : undefined}
              onClick={() => {
                onSelectStep(step.id);
                setMobileOpen(false);
              }}
            >
              <span className="rp-wizard-rail-mark" aria-hidden="true">
                {step.state === "done" ? <Check size={13} strokeWidth={3} /> : index + 1}
              </span>
              <span className="rp-wizard-rail-label">{w(step.label)}</span>
              {step.state === "skipped" && <span className="rp-wizard-rail-tag">Later</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div className="rp-wizard-backdrop" data-onboarding-wizard="">
      <div
        ref={sheetRef}
        className="rp-wizard-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="rp-wizard-head">
          <div className="rp-wizard-head-left">
            <div>
              <p className="rp-wizard-kicker">{celebrating ? "Live · open to shoppers" : "Private · only you can see it"}</p>
              <h2 id={titleId} className="rp-wizard-title">
                {celebrating ? `${name} is open` : `Open ${name}`}
              </h2>
            </div>
          </div>
          <div className="rp-wizard-head-right">
            {!celebrating && previewUrl && (
              <a
                className="rp-btn rp-btn-secondary rp-btn-sm rp-wizard-preview"
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Preview your shop in a new tab"
              >
                <ExternalLink size={14} aria-hidden />
                <span>Preview shop</span>
              </a>
            )}
            {!celebrating && (
              <span className="rp-wizard-progress-pill">
                {doneCount} of {steps.length} done
              </span>
            )}
            <IconButton label="Pause setup" onClick={onPause}>
              <X size={18} aria-hidden />
            </IconButton>
          </div>
        </header>

        <div className={`rp-wizard-body${celebrating ? " is-celebrating" : ""}`}>
          {!celebrating && (
            <>
              <nav className="rp-wizard-rail" aria-label="Opening steps">
                {stepList}
              </nav>
              <div className="rp-wizard-mobile-stepper">
                <button
                  type="button"
                  className="rp-wizard-mobile-toggle"
                  aria-expanded={mobileOpen}
                  onClick={() => setMobileOpen((o) => !o)}
                >
                  <span>
                    Step {Math.max(1, currentIndex + 1)} of {steps.length}:{" "}
                    {current ? w(current.label) : ""}
                  </span>
                  {mobileOpen ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
                </button>
                {mobileOpen && <nav className="rp-wizard-mobile-list" aria-label="All opening steps">{stepList}</nav>}
              </div>
            </>
          )}
          <main className="rp-wizard-stage">{children}</main>
        </div>

        {!celebrating && (
          <footer className="rp-wizard-foot">
            <div>
              {currentIndex > 0 && onBack && (
                <SecondaryButton size="sm" icon={<ArrowLeft size={15} aria-hidden />} onClick={onBack}>
                  Back
                </SecondaryButton>
              )}
            </div>
            <GhostButton size="sm" onClick={onPause}>
              Pause for now
            </GhostButton>
          </footer>
        )}
      </div>
    </div>
  );
}
