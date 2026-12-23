// The green prompt at the bottom of the page: how much of the website is already the owner's, and the next thing to do.
import { ChevronRight } from "lucide-react";
import type { YoursItem } from "./yoursPrompt";

export function StudioYoursPrompt({ items, asked = [], onNext, onPublish }: { items: YoursItem[]; asked?: YoursItem["id"][]; onNext: (item: YoursItem) => void; onPublish: (() => void) | null }) {
  const left = items.filter(i => !i.done), next = [...left].sort((a, b) => asked.indexOf(a.id) - asked.indexOf(b.id))[0];
  if (!items.length || (!next && !onPublish)) return null;
  return (
    <div className="studio-yours" role="region" aria-label="Make it yours" data-studio-yours={next?.id || "done"}>
      <strong>{next ? "Make it yours" : "Everything is yours"}</strong>
      {next && <span className="studio-yours-count">{items.length - left.length} of {items.length} done</span>}
      <button type="button" className="studio-yours-next" onClick={() => next ? onNext(next) : onPublish!()}>
        {next ? `Next: ${next.what}` : "Publish"} <ChevronRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
