// The product editor's side list (sizes and colours plan step 11): every part of the one-page editor with a tick once
// it's done; a tap jumps to the part. The part on screen is marked as the owner scrolls. Hidden on phones (the parts
// fold there instead).
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { JumpItem } from "./bookEditorJump";

const targetOf = (item: JumpItem) =>
  document.querySelector<HTMLElement>(item.field ? `.book-editor-riso [name="${item.field}"]` : item.section ? `.book-editor-riso [data-be-section="${item.section}"] > *` : `.book-editor-riso [data-part="${item.part}"] > *`);

export function EditorJumpList({ items, onJump }: { items: JumpItem[]; onJump: (item: JumpItem) => void }) {
  const [current, setCurrent] = useState(items[0]?.id || "");
  const key = items.map((i) => i.id).join(",");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const seen = new Map<Element, string>();
    for (const item of items) { const el = targetOf(item); if (el) seen.set(el, item.id); }
    const visible = new Set<string>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) { const id = seen.get(e.target); if (!id) continue; if (e.isIntersecting) visible.add(id); else visible.delete(id); }
      const first = items.find((i) => visible.has(i.id));
      if (first) setCurrent(first.id);
      // On another tab nothing here is on screen: mark no part, rather than one the owner can't see.
      else setCurrent((id) => { const item = items.find((i) => i.id === id); return item && targetOf(item)?.offsetParent === null ? "" : id; });
    }, { rootMargin: "-15% 0px -55% 0px" });
    seen.forEach((_id, el) => io.observe(el));
    return () => io.disconnect();
  }, [key]);
  const done = items.filter((i) => i.ok === true).length;
  return (
    <nav className="be-rail-card be-jump" aria-label="Parts of this page">
      <p className="be-rail-head">On this page <span className="be-rail-count">{done} of {items.length}</span></p>
      <ol className="be-jump-list">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" aria-current={current === item.id ? "true" : undefined} data-state={item.ok === true ? "done" : item.ok === false ? "missing" : "optional"}
              onClick={() => { setCurrent(item.id); onJump(item); }}>
              <span className="be-jump-mark" aria-hidden>{item.ok === true ? <Check size={12} strokeWidth={3} /> : null}</span>
              <span className="be-jump-label">{item.label}</span>
              <span className="rp-sr-only">{item.ok === true ? " (done)" : item.ok === false ? " (to do)" : " (optional)"}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
