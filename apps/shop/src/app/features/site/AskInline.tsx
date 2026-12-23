import { useEffect, useRef } from "react";

/**
 * A yes-or-no question asked in the page, where the button was, instead of the browser's grey box. It starts on the safe
 * answer, Escape means no, and its words are the shop's own (Text & labels).
 */
export function AskInline({ question, yes, no, onYes, onNo }: { question: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  const safe = useRef<HTMLButtonElement>(null);
  useEffect(() => { safe.current?.focus(); }, []);
  return (
    <div role="group" aria-label={question} className="rounded-2xl border border-white/10 p-5 space-y-4 w-full"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onNo(); } }}>
      <p className="text-sm leading-6">{question}</p>
      <div className="flex flex-wrap gap-3">
        <button ref={safe} type="button" className="fm-track-btn" onClick={onNo}>{no}</button>
        <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={onYes}>{yes}</button>
      </div>
    </div>
  );
}
