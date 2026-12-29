// Where a menu opens so all of it can be reached (the shared menu, both looks).
import { useLayoutEffect, type RefObject } from "react";

/** Opens upwards when it doesn't fit below and there is more room above; either way it scrolls rather than run off. */
export function useMenuRoom(box: RefObject<HTMLElement | null>, open = true) {
  useLayoutEffect(() => {
    const el = open ? box.current : null, button = el?.closest(".rp-menu-wrap")?.getBoundingClientRect();
    if (!el || !button || el.closest(".rp-dialog-foot")) return;
    // The bar on top and the phone's row of pages at the bottom cover whatever opens under them.
    const roof = Math.max(0, document.querySelector(".rp-topbar")?.getBoundingClientRect().bottom ?? 0);
    const nav = document.querySelector(".rp-bottom-nav")?.getBoundingClientRect(), floor = nav?.height ? nav.top : window.innerHeight;
    const below = floor - button.bottom - 20, above = button.top - roof - 20;
    const up = el.offsetHeight > below && above > below;
    if (up) el.dataset.up = "";
    el.style.setProperty("--rp-menu-room", `${Math.max(200, Math.round(up ? above : below))}px`);
  }, [box, open]);
}
