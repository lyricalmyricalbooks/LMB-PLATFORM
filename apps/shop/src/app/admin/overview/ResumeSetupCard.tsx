import { PrimaryButton } from "../riso/components";
import "./onboardingWizard.css";

/**
 * Compact banner shown on Home when the onboarding wizard has been paused for this session.
 */
export function ResumeSetupCard({
  shopName,
  done,
  total,
  onResume,
}: {
  shopName?: string | null;
  done: number;
  total: number;
  onResume: () => void;
}) {
  const left = Math.max(0, total - done);
  const ring = Math.round((done / Math.max(1, total)) * 100);
  const name = shopName?.trim() || "your shop";
  return (
    <section className="rp-resume-card" aria-label="Resume opening your shop" data-resume-setup="">
      <div className="rp-resume-left">
        <div
          className="rp-openlist-ring"
          role="img"
          aria-label={`${done} of ${total} done`}
          style={{ ["--rp-ring" as string]: `${ring}%` }}
        >
          <span>
            {done}/{total}
          </span>
        </div>
        <div>
          <h2 className="rp-resume-title">Continue opening {name}</h2>
          <p className="rp-resume-sub">
            {left === 1 ? "1 step left before shoppers can buy." : `${left} steps left before shoppers can buy.`}
          </p>
        </div>
      </div>
      <PrimaryButton onClick={onResume}>Resume setup</PrimaryButton>
    </section>
  );
}
