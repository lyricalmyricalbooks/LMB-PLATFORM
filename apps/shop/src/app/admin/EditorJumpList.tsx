// The product editor's one checklist (sizes and colours plan step 11; joined with the publish checklist on
// 30 December 2026): every part of the one-page editor with a tick once it's done, and under it what that part still
// needs before publishing ("+" lines are good to add). A tap jumps there; the part on screen is marked as the owner
// scrolls. On phones the parts fold instead, so only the needs show.
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { JumpItem } from "./bookEditorJump";

export type ReadyCheck = { label: string; ok: boolean; tab: string; field?: string };

/** The part of the list a publish check belongs under. */
export const partOfCheck = (c: ReadyCheck) => c.label === "Photo" ? "photos" : c.tab === "pricing" ? "price" : c.tab === "organize" ? "where" : c.tab === "seo" ? "search" : "name";

const targetOf = (item: JumpItem) =>
  document.querySelector<HTMLElement>(item.field ? `.book-editor-riso [name="${item.field}"]` : item.section ? `.book-editor-riso [data-be-section="${item.section}"] > *` : `.book-editor-riso [data-part="${item.part}"] > *`);

export function EditorJumpList({ items, checks, good, published, onJump, onCheck }: {
  /** The page's parts; empty on the tabs that have none. */
  items: JumpItem[]; checks: ReadyCheck[]; good: ReadyCheck[]; published: boolean;
  onJump: (item: JumpItem) => void; onCheck: (check: ReadyCheck) => void;
}) {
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
  const doneCount = checks.filter((c) => c.ok).length;
  const extra = good.filter((c) => !c.ok);
  const need = (c: ReadyCheck, optional?: boolean) => (
    <li key={c.label} className={c.ok ? "is-ok" : optional ? "is-extra" : ""}>
      <button type="button" onClick={() => onCheck(c)}>
        <span aria-hidden>{c.ok ? "✓" : optional ? "+" : "○"}</span> {c.label}
        {optional ? <em className="rp-sr-only"> (good to add)</em> : !c.ok && <em className="rp-sr-only"> (missing)</em>}
      </button>
    </li>
  );
  const under = (id: string) => [...checks.filter((c) => partOfCheck(c) === id).map((c) => need(c)), ...extra.filter((c) => partOfCheck(c) === id).map((c) => need(c, true))];
  // Anything whose part isn't listed (another tab, or a gift card's shorter list) still shows, below the parts.
  const listed = new Set(items.map((i) => i.id));
  const loose = [...checks.filter((c) => !listed.has(partOfCheck(c))).map((c) => need(c)), ...extra.filter((c) => !listed.has(partOfCheck(c))).map((c) => need(c, true))];
  return (
    <nav className="be-rail-card be-ready" aria-label="Parts of this page" data-done={doneCount === checks.length ? "" : undefined}>
      <p className="be-rail-head">{doneCount === checks.length ? "Everything is filled in" : published ? "Still to fill in" : "Ready to publish"} <span className="be-rail-count">{doneCount} of {checks.length}</span></p>
      <div className="be-progress" role="progressbar" aria-valuemin={0} aria-valuemax={checks.length} aria-valuenow={doneCount}><span style={{ width: `${(doneCount / checks.length) * 100}%` }} /></div>
      {items.length > 0 && <ol className="be-jump-list">
        {items.map((item) => {
          const needs = under(item.id);
          return (
            <li key={item.id} data-empty={needs.length ? undefined : ""}>
              <button type="button" className="be-jump-part" aria-current={current === item.id ? "true" : undefined} data-state={item.ok === true ? "done" : item.ok === false ? "missing" : "optional"}
                onClick={() => { setCurrent(item.id); onJump(item); }}>
                <span className="be-jump-mark" aria-hidden>{item.ok === true ? <Check size={12} strokeWidth={3} /> : null}</span>
                <span className="be-jump-label">{item.label}</span>
                <span className="rp-sr-only">{item.ok === true ? " (done)" : item.ok === false ? " (to do)" : " (optional)"}</span>
              </button>
              {needs.length > 0 && <ul className="be-check">{needs}</ul>}
            </li>
          );
        })}
      </ol>}
      {loose.length > 0 && <ul className="be-check">{loose}</ul>}
    </nav>
  );
}
