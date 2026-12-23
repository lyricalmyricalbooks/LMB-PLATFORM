// GENERATED from shared/admin-look/marks.js by shared/admin-look/sync.mjs. Edit the source, never this copy.
// The small round pictures on the platform's own pages (trust, terms, help, status, account): one line drawing in a
// tinted circle, beside words that already say the same thing, so screen readers skip it. Colours come from data-tone
// (.cp-mark in platform-pages.css).
export const MARK_PATHS = Object.freeze({
  wall: "M3 21V8l9-5 9 5v13zM3 12h18M12 12v9M8 7v5M16 7v5M7 16h0M17 16h0",
  pin: "M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z",
  card: "M3 6h18v13H3zM3 10.5h18M7 15h4",
  moon: "M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.2l3.4 2",
  chart: "M4 20V4M4 20h16M8.5 16v-4M13 16V8M17.5 16v-6",
  key: "M14.5 14a5.5 5.5 0 1 0-5-3.2L3 17.3V21h4v-3h3v-3l1.3-1.3c1 .2 2 .3 3.2.3zM16.5 7.5h0",
  door: "M13 4H5v16h8M10 12h11M17 8l4 4-4 4",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h0",
  check: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.4l2.8 2.8L16.2 9.6",
  up: "M12 20V6M6 11.5 12 5.5l6 6M5 3h14",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2.5H4zM10 21h4",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5",
  back: "M4 5v5h5M4.6 10a8 8 0 1 1-.4 4.6",
  page: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  download: "M12 4v11M7.5 10.8 12 15.3l4.5-4.5M4 20h16",
  spark: "M12 3l2.2 6.3L20.5 12l-6.3 2.7L12 21l-2.2-6.3L3.5 12l6.3-2.7z",
  box: "M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9",
  bag: "M5 8h14l1 13H4zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5",
  truck: "M2 6h12v11H2zM14 10h4.5L22 13.5V17h-8M6.5 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.5 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0",
  shop: "M4 10v11h16V10M2.5 9.5 5 3h14l2.5 6.5a3.2 3.2 0 0 1-6.3 0 3.2 3.2 0 0 1-6.4 0 3.2 3.2 0 0 1-6.3 0zM10 21v-6h4v6",
  chat: "M4 5h16v11h-8.5L7 20v-4H4zM8.5 10.5h7",
  tool: "M14.5 6.5a4.5 4.5 0 0 1 5.8-1.8L17 8l-.2 2.2L19 10l2.3-2.3a4.5 4.5 0 0 1-6.3 5.4L7.5 20.5a2.1 2.1 0 0 1-3-3L12 10a4.5 4.5 0 0 1 2.5-3.5z",
  mail: "M3 5h18v14H3zM3 7l9 6 9-6",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3.8 6 3.8 9S15 18 12 21c-3-3-3.8-6-3.8-9S9 6 12 3z",
  bank: "M3 9l9-6 9 6zM5 12v6M10 12v6M14 12v6M19 12v6M3 21h18",
  calendar: "M4 5h16v16H4zM4 10h16M8.5 2.5V7M15.5 2.5V7",
});

/** The picture as markup; "" for a name nobody drew, so a page never shows an empty circle. */
export function mark(name, tone = "") {
  const path = Object.hasOwn(MARK_PATHS, name) ? MARK_PATHS[name] : "";
  return path ? `<span class="cp-mark" data-tone="${tone}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${path}"/></svg></span>` : "";
}

/** The same picture as an element, for the pages that build theirs piece by piece. */
export function picture(name, tone = "") {
  const holder = document.createElement("template");
  holder.innerHTML = mark(name, tone);
  return holder.content.firstChild;
}
