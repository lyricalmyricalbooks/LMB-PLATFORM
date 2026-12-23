import { useCallback, useLayoutEffect, useRef } from "react";

/** One open screen: the menu page, and what's open on top of it (an order, the product editor, a "← Back" page). */
export type ScreenKey = { page: string; inner?: string };

/** Where a new screen starts: at its top, except when going back to the page a screen was opened from. */
export function startAt(from: ScreenKey, to: ScreenKey, left: number): number {
  return from.page === to.page && from.inner && !to.inner ? left : 0;
}

/**
 * The whole admin scrolls inside one box that stays put while its page changes, so a page opened from the bottom of a
 * long list used to open at its own bottom, with its title out of sight. Now every screen opens at its top, and
 * closing an order or a product returns to the same place in the list.
 */
export function usePageScroll({ page, inner }: ScreenKey) {
  const box = useRef<HTMLElement>(null);
  const shown = useRef<ScreenKey>({ page, inner });
  /** The last place seen on this screen, kept from scroll events: by the time the page has changed the box has already been cut short. */
  const at = useRef(0);
  const left = useRef(0);
  useLayoutEffect(() => {
    const from = shown.current;
    if (from.page === page && from.inner === inner) return;
    shown.current = { page, inner };
    if (!from.inner) left.current = at.current;
    const top = startAt(from, { page, inner }, left.current);
    at.current = top;
    if (box.current) box.current.scrollTop = top;
  }, [page, inner]);
  const onScroll = useCallback(() => { at.current = box.current?.scrollTop ?? 0; }, []);
  return { ref: box, onScroll };
}
