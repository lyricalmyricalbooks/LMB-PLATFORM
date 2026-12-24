// The words of the Next launch part (LaunchSection, SectionComponents.tsx): when it's out, the time left, the owner's line
// and Join the list. Fetched only by a page that has the part.
import { type CSSProperties, useEffect, useState } from "react";
import { earlyAccessOpen, launchTimeOf } from "../../../../../shared/launchDay";
import { useSectionDesign } from "../../../../components/sectionCopy";
import { getCopy } from "../../storeCopy";
import LaunchList, { launchHeading, TimeLeft, useNow } from "./LaunchList";

export default function LaunchWords({ book, settings, words, button, onArrive }: { book: any; settings: any; words: CSSProperties; button: CSSProperties; onArrive: () => void }) {
  const design = useSectionDesign(), now = useNow(), at = launchTimeOf(book);
  const arrived = now !== null && at !== null && at <= now;
  useEffect(() => { if (arrived) onArrive(); }, [arrived]);
  const line = settings.body ? <p className="fm-launch-body" style={words} data-theme-field="body">{settings.body}</p> : null;
  // While early access is open Join the list says when it opens to everyone; with no sign-up the date stays.
  const waiting = settings.showSignup !== false && now !== null && earlyAccessOpen(book, now);
  // The page's own button shape: a square one joins the email box, a rounded one sits beside it.
  const [radius, setRadius] = useState("0px");
  useEffect(() => {
    const page = document.querySelector("[data-fm-store]") || document.documentElement;
    setRadius(getComputedStyle(page).getPropertyValue("--btn-radius").trim() || "0px");
  }, []);
  return (
    <>
      {!waiting && <p className="fm-launch-when" style={words}>{launchHeading(design, book, now, getCopy(design, "pdpComingSoon"))}</p>}
      <div className="fm-launch-foot">
        {!waiting && settings.showCountdown !== false && <TimeLeft design={design} book={book} now={now} />}
        {settings.showSignup === false ? line : <LaunchList bare intro={line} design={design} look={design?.storefront} book={book}
          button={{ className: "store-btn-primary fm-launch-btn", radius, style: { background: "var(--btn-bg, var(--accent))", color: "var(--btn-text, var(--on-accent))", borderRadius: "var(--btn-radius, 0px)", fontSize: 14, fontWeight: 600, ...button } }} />}
      </div>
    </>
  );
}
