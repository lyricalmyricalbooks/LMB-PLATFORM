# Pages open at the top (23 December 2026)

- The admin scrolls inside `.rp-workspace`, which stays mounted while pages change, so it kept the last page's scroll place.
  `riso/pageScroll.ts` (`usePageScroll`, used by `AppShell`) resets it when `screen` changes; Dashboard passes the menu page
  and what's open on it (`editor|id`, `order|id`, `sub` for a `PageHead back=` page). Closing goes back to the list's place.
- Tabs inside one page (`subTab`) are left out on purpose: jump links set a sub tab and scroll to a card.
- Scrollbars don't show in headless screenshots. On Windows a sticky side panel with `overflow-y: auto` draws a grey bar
  beside its cards: give it `scrollbar-width: none` (product page rail, settings side list).
