// A bar fixed to the bottom of the screen would sit on the page's last lines for good (the copyright, Cookie settings).
// While one shows, the page is that much longer, so everything can be scrolled clear of it.
const bars = new Map<Element, number>();
let before: { paddingBottom: string; height: string } | null = null;

function apply() {
  const { style } = document.body, tall = Math.max(0, ...bars.values());
  if (tall) {
    before ??= { paddingBottom: style.paddingBottom, height: style.height };
    // The body is as tall as the screen and the page runs out of it: padding only counts once it is as tall as the page.
    Object.assign(style, { paddingBottom: `${Math.ceil(tall)}px`, height: "auto" });
  } else if (before) {
    Object.assign(style, before);
    before = null;
  }
}

/** A ref for the bar itself: keeps its height free below the page until the bar goes. A bar this screen hides takes no room. */
export function roomForBar(bar: HTMLElement | null) {
  if (!bar) return;
  const measure = () => { bars.set(bar, bar.getBoundingClientRect().height); apply(); };
  measure();
  const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
  watch?.observe(bar);
  return () => { watch?.disconnect(); bars.delete(bar); apply(); };
}
