import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { WizardStepItem } from "../openList";
import type { RunStep } from "../startRun";
import { GhostButton, useFocusTrap } from "../riso/components";
import { WizardFootSlot } from "./WizardActions";
import { WizardSideSlot } from "./StageFrame";
import { useShopWords } from "../shopWords";
import "./onboardingWizard.css";

/**
 * Opening a new shop, one question at a time (setup pages redesign, 22 December 2026, Julian's approved design): the whole
 * screen, with a slim line of steps at the top, the question on the left and the owner's own shop on the right. Every
 * segment of the line opens its step. The step's buttons sit in one footer (`WizardActions`) beside Back.
 */
export function OnboardingWizard({
  shopName,
  steps,
  activeStep,
  celebrating = false,
  onSelectStep,
  onBack,
  onPause,
  children,
}: {
  shopName?: string | null;
  steps: WizardStepItem[];
  activeStep: RunStep | null;
  celebrating?: boolean;
  onSelectStep: (step: RunStep) => void;
  onBack?: () => void;
  onPause: () => void;
  children: ReactNode;
}) {
  const w = useShopWords();
  const sheetRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const titleId = useId();
  const [footSlot, setFootSlot] = useState<HTMLDivElement | null>(null);
  const [sideSlot, setSideSlot] = useState<HTMLElement | null>(null);

  useFocusTrap(sheetRef, true, onPause);

  // The admin behind can't scroll while the setup covers it.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = was; };
  }, []);

  // A new page starts at its top, and a screen reader hears its question.
  const shown = useRef(activeStep);
  useEffect(() => {
    if (shown.current === activeStep) return;
    shown.current = activeStep;
    if (stageRef.current) stageRef.current.scrollTop = 0;
    stageRef.current?.querySelector<HTMLElement>("[data-stage-title]")?.focus({ preventScroll: true });
  }, [activeStep]);

  const currentIndex = activeStep ? steps.findIndex((s) => s.id === activeStep) : -1;
  const name = shopName?.trim() || "your shop";
  const stateWords = { done: "done", skipped: "left for later", todo: "to do" } as const;

  return (
    <div className="rp-wizard" data-onboarding-wizard="" ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="rp-wizard-head">
        <p className="rp-wizard-brand">Colophon</p>
        <h2 id={titleId} className="rp-sr-only" tabIndex={-1} data-autofocus="">{celebrating ? `${name} is open` : `Open ${name}`}</h2>
        {!celebrating && (
          <nav className="rp-wizard-rail" aria-label="Opening steps">
            <ol>
              {steps.map((step, index) => (
                <li key={step.id}>
                  <button
                    type="button"
                    data-step={step.id}
                    data-state={step.state}
                    data-reached={index <= currentIndex || undefined}
                    aria-current={step.id === activeStep ? "step" : undefined}
                    aria-label={`${w(step.label)}, ${step.id === activeStep ? `step ${index + 1} of ${steps.length}` : stateWords[step.state]}`}
                    onClick={() => onSelectStep(step.id)}
                  >
                    <i aria-hidden="true" />
                    <span aria-hidden="true">{w(step.label)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <GhostButton size="sm" className="rp-wizard-leave" onClick={onPause}>{celebrating ? "Close" : "Save and leave"}</GhostButton>
      </header>

      <div className="rp-wizard-body">
        <div className="rp-wizard-form">
          <main className="rp-wizard-stage" ref={stageRef}>
            <WizardSideSlot.Provider value={sideSlot}>
              <WizardFootSlot.Provider value={footSlot}>{children}</WizardFootSlot.Provider>
            </WizardSideSlot.Provider>
          </main>
          <footer className="rp-wizard-foot">
            {!celebrating && currentIndex > 0 && onBack && <GhostButton onClick={onBack} data-wizard-back="">Back</GhostButton>}
            <div ref={setFootSlot} className="rp-wizard-foot-slot" />
          </footer>
        </div>
        <aside className="rp-wizard-side" ref={setSideSlot} aria-label="Preview" />
      </div>
    </div>
  );
}
