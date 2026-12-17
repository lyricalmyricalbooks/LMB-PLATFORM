import { useEffect, useRef, useState } from "react";

export function HeldRefresh({ load, c }: { load: (quiet: boolean) => Promise<unknown>; c: (key: string) => string }) {
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  async function check(manual: boolean) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      setFailed(await load(true) === false);
    } catch {
      setFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
      setAttempt(n => manual ? 0 : n + 1);
    }
  }
  useEffect(() => {
    if (busy || attempt >= 8) return;
    const timer = window.setTimeout(() => void check(false), 4000);
    return () => window.clearTimeout(timer);
  }, [busy, attempt]);
  return <div>
    <p role="status">{failed ? c("bookTimeHeldOffline") : attempt >= 8 ? c("bookTimeHeldPaused") : ""}</p>
    <button type="button" className="fm-track-btn fm-track-btn-ghost" disabled={busy} onClick={() => void check(true)}>{c("bookTimeCheckAgain")}</button>
  </div>;
}
