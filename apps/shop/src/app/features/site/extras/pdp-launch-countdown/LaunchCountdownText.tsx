import { useEffect, useState } from "react";
import { getCopy } from "../../storeCopy";
import { launchCountdown, type LaunchLeft } from "../../../../../shared/launchDay";

/** Which Text & labels line says it, and its {placeholders}. */
export function launchCountdownCopy(c: LaunchLeft): { key: string; values: Record<string, string> } {
  const values = { days: String(c.days), hours: String(c.hours), minutes: String(c.minutes), seconds: String(c.seconds) };
  if (c.days > 0) return { key: "pdpLaunchCountdownDays", values };
  if (c.hours > 0) return { key: "pdpLaunchCountdownHours", values };
  return { key: "pdpLaunchCountdownMinutes", values };
}

// The Coming soon stock line of a product with a launch time (Studio › Style › Book page › showPdpLaunchCountdown, on
// unless turned off): counts down every second, and calls `onArrive` at the launch moment so the page swaps to Add to
// bag. In the prerendered HTML (the clock starts after mount) and with the switch off, `fallback`.
export default function LaunchCountdownText({ book, fallback, design, look, onArrive }: { book: any; fallback: string; design: any; look: any; onArrive?: () => void }) {
  const on = look?.showPdpLaunchCountdown !== false;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!on) { setNow(null); return; }
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [on, book?.launchAt]);
  const left = now === null ? null : launchCountdown(book, now);
  const arrived = now !== null && !left && book?.comingSoon === true && !!book?.launchAt;
  useEffect(() => { if (arrived) onArrive?.(); }, [arrived]);
  const copy = left ? launchCountdownCopy(left) : null;
  const text = copy ? getCopy(design, copy.key, copy.values) : "";
  if (!left || !String(text).trim()) return <>{fallback}</>;
  return <span className="fm-pdp-launch-countdown" data-countdown="on" translate="no">{text}</span>;
}
