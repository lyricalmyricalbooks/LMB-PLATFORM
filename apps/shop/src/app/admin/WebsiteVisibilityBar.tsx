import { Palette } from "lucide-react";
import { SecondaryButton } from "./riso/components";
import { openInDesigner, websiteVisibility, type FeatureBridgeId } from "./studioBridge";
import "./websiteVisibility.css";

/** Calm bottom summary card on feature pages showing live/menu/draft status with a direct jump into the designer. */
export function WebsiteVisibilityBar({ feature, settings }: { feature: FeatureBridgeId; settings: any }) {
  if (!settings) return null;
  const v = websiteVisibility(feature, settings);
  const pill = !v.live
    ? "Not live yet"
    : v.hasDraftChanges
      ? "Draft waiting"
      : !v.inHeader && !v.inFooter
        ? "Not in menu"
        : null;

  return (
    <section
      className="wvb-bar"
      data-tone={v.tone}
      data-website-visibility={feature}
      aria-label={`Website status for ${v.pageLabel}`}
    >
      <div className="wvb-main">
        <span className="wvb-dot" aria-hidden="true" />
        <div className="wvb-copy">
          <div className="wvb-eyebrow-row">
            <span className="wvb-kicker">Website · {v.pageLabel}</span>
            {pill && <span className="wvb-pill">{pill}</span>}
          </div>
          <strong className="wvb-headline">{v.headline}</strong>
          <span className="wvb-detail">{v.detail}</span>
        </div>
      </div>
      <div className="wvb-action">
        <SecondaryButton
          size="sm"
          icon={<Palette size={15} aria-hidden />}
          onClick={() => openInDesigner(v.target)}
        >
          {v.actionLabel}
        </SecondaryButton>
      </div>
    </section>
  );
}
