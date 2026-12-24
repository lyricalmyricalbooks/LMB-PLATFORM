import { useCallback, useEffect, useRef, type RefObject } from "react";

const TYPED = 'textarea,input:not([type]),input:is([type="text"],[type="email"],[type="tel"],[type="number"],[type="url"],[type="date"],[type="time"],[type="datetime-local"])';
const valueOf = (el: Element) => (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : el.textContent || "");

/**
 * Whether a window holds something the person typed and hasn't saved. A box counts once its words differ from what they
 * were when it was first used, so typing and undoing it asks nothing. Pressing the main button counts as saving, unless
 * the window then shows a problem. A search box never counts, nor one marked `data-not-typed`.
 */
export function useTypedGuard(ref: RefObject<HTMLElement | null>, active: boolean): () => boolean {
  const boxes = useRef(new Map<Element, { was: string; now: string }>());
  const saved = useRef(false);
  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;
    const list = boxes.current;
    list.clear(); saved.current = false;
    const mine = (e: Event) => {
      const el = e.target as Element | null;
      // A window opened from this one looks after its own boxes.
      if (!el || el.closest('[role="dialog"]') !== node || el.closest("[data-not-typed]")) return null;
      return el.matches(TYPED) || (el as HTMLElement).isContentEditable ? el : null;
    };
    const onFocus = (e: Event) => { const el = mine(e); if (el && !list.has(el)) list.set(el, { was: valueOf(el), now: valueOf(el) }); };
    const onInput = (e: Event) => {
      const el = mine(e);
      if (!el) return;
      const had = list.get(el) || { was: "", now: "" };
      list.set(el, { was: had.was, now: valueOf(el) });
      saved.current = false;
    };
    const onClick = (e: Event) => {
      const button = (e.target as Element | null)?.closest?.('.rp-btn-primary,.rp-btn-success,button[type="submit"]');
      if (button && button.closest('[role="dialog"]') === node) saved.current = true;
    };
    node.addEventListener("focusin", onFocus);
    node.addEventListener("input", onInput, true);
    node.addEventListener("click", onClick, true);
    return () => { node.removeEventListener("focusin", onFocus); node.removeEventListener("input", onInput, true); node.removeEventListener("click", onClick, true); };
  }, [active, ref]);
  return useCallback(() => {
    if (saved.current && !ref.current?.querySelector('[role="alert"],[aria-invalid="true"]')) return false;
    return [...boxes.current].some(([el, v]) => (el.isConnected ? valueOf(el) : v.now).trim() !== v.was.trim());
  }, [ref]);
}
