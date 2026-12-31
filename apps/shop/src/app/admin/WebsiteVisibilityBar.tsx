import { Palette } from "lucide-react";
import { SecondaryButton } from "./riso/components";
import { openInDesigner, websiteVisibility, type FeatureBridgeId } from "./studioBridge";
import "./onYourWebsite.css";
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
      className="oyw wvb-bar"
      data-tone={v.tone}
      data-website-visibility={feature}
      data-on-your-website={feature}
      aria-label={`Website status for ${v.pageLabel}`}
    >
      <span className="oyw-icon" aria-hidden="true"><Palette size={18} strokeWidth={1.75} /></span>
      <div className="wvb-copy">
        <h2>On your website{pill && <span className="wvb-pill">{pill}</span>}</h2>
        <p><strong>{v.headline}.</strong> {v.detail}</p>
      </div>
      <div className="wvb-action">
        <SecondaryButton
          size="sm"
          onClick={() => openInDesigner(v.target)}
        >
          {v.actionLabel}
        </SecondaryButton>
      </div>
    </section>
  );
}
