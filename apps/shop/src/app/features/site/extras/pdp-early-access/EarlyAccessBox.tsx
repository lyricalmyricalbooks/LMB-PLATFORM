import { launchTimeOf } from "../../../../../shared/launchDay";
import type { EarlyIn } from "../../earlyAccess";
import { launchMoment } from "../../launchMoment";
import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";

export type EarlyState = "open" | "gone" | "done";

/** "You're in early, Maya", above Add to bag (Studio › Style › Product page › showPdpEarlyAccess). */
export default function EarlyAccessBox({ design, look, book, early, state }: { design: any; look: any; book: any; early: EarlyIn; state: EarlyState }) {
  const lang = typeof document === "undefined" ? "en" : document.documentElement.lang || "en";
  const when = launchMoment(launchTimeOf(book) || Date.now(), { lang });
  const heading = getCopy(design, early.name ? "pdpEarlyHeadingNamed" : "pdpEarlyHeading", { name: early.name });
  const line = getCopy(design, state === "gone" ? "pdpEarlyGone" : state === "done" ? "pdpEarlyDone" : "pdpEarlyUntil", when);
  if (!`${heading}${line}`.trim()) return null;
  return (
    <div {...regionProps("productEarlyAccess")} role="status" className="fm-pdp-early w-full text-left"
      style={{ background: look?.pdpEarlyBg || "rgba(var(--fg-rgb), .07)", color: look?.pdpEarlyText || "rgb(var(--fg-rgb))", padding: "26px 28px", borderRadius: "var(--rp-card-radius, 0px)" }}>
      {heading.trim() && <p style={{ margin: 0, fontFamily: "var(--heading-font, inherit)", fontSize: "clamp(22px, 2.4vw, 28px)", lineHeight: 1.2 }}>{heading}</p>}
      {line.trim() && <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: 1.5 }}>{line}</p>}
    </div>
  );
}

/** "Up to 2 each." under the button. */
export function EarlyLimit({ design, max }: { design: any; max: number }) {
  const text = max > 0 ? getCopy(design, max === 1 ? "pdpEarlyLimitOne" : "pdpEarlyLimit", { count: String(max) }) : "";
  return text.trim() ? <p {...regionProps("productEarlyAccess")} className="fm-pdp-early-limit mt-3 text-sm" style={{ opacity: 0.72 }}>{text}</p> : null;
}
