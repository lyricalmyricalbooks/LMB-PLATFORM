# Menus, header and footer you can shape (24 December 2026, big designer plan stage 10)

Plan: https://claude.ai/artifact/GgYPHXcyLkS4rTWYgMUGrF.

## Your own header
- Layout `"own"` (`headerLayout.ts`) with `design.headerPlaces` `{ left, middle, right, below }` (`features/site/headerPlaces.ts`). `headerPlaces()` always returns every piece once, so a piece added to the platform later shows on the right, before the bag. A new header piece goes in `PLACED_PIECES`.
- Choosing it starts from the header as it is (`placesLike`), so nothing jumps. Going to another layout keeps the places for next time.
- Only computers use the places. Phones keep the ordinary one-row header with the logo on its side (`phoneLogoSide`).
- The board (`StudioHeaderBoard.tsx`) lists only the pieces that show. Every piece's own panel has the same choice as buttons ("Where it sits"), for keyboards and phones.

## Menus with photos
- `photos: true` on an owner's link, or in `navLinkOverrides.<key>` for the Shop link and categories. Each entry shows its own `image`, else its category's picture, else its first product's photo, else its first letter. Phones show the ordinary list.

## The phone beside the page
- `StudioPhoneBeside.tsx`: a second preview of the same page at 390 px, only while the header or footer is open on a screen of 1280 px or more. It gets the same state as the page (`lastState`), runs in browse mode and never sends anything back to the editor.
- `OPEN_OVERLAY` "menu" opens the phone's menu in any style. Opened by the designer the menu doesn't take the keyboard.
- Hidden with its ×, it stays hidden for that owner (`phoneBeside` in `studioUiState.ts`) with a small button to bring it back.
- The preview in a check is still the first iframe.

## The footer's bottom line
- `design.footerPlaces` (`features/site/footerPlaces.ts`) says left, middle or right for the small print, currency, language, payment and social icons. Unset draws the old markup exactly. Links and their groups were already draggable.
