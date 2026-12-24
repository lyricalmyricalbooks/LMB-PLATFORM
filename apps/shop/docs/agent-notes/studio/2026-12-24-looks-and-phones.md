# Yours in one press, on a computer or a phone (24 December 2026)

Primetime plan step 4 (https://claude.ai/artifact/XqdStfVtv5jfzYTwL1Sw68, approved by Julian 24 December).

- **A look is colours, fonts and buttons together** (`looks.ts` `looksFor`, `applyButton`). Each card is a real picture of the page
  being designed (`pageCamera.ts`, `lookPicture` in `StudioEditor.tsx`), never a drawn sample.
- **From your logo** (`logoLooks`): offered when the logo has a colour; black or grey logos give none. Buttons and links stay readable
  (`readableButtons`).
- **Buttons** has its own view (corners and style). "Colours one by one", "Fonts one by one" and "Every setting" are still there.
- **Fixed**: a look's `font` key outranked a reading font picked by hand, so "Everything else" did nothing.
- **Pictures wait for the right page**: `PageDrawn` (`App.tsx`) writes `data-page-drawn` inside a frame only, and `pageCamera`
  waits for it. Before, the Product card could show another page.
- **Only on phones**: `wordStyles.<key>.phoneSize` (S, M, L; none = same) and `<photo key>__phone` with its own `__media` and
  `__focalX/Y` (`phonePhoto` in `mediaRef.ts`). `ResponsiveImage` draws it as a `<picture>`, so a phone loads one photo only; with none
  set the markup is what it always was. Pass `phone={phonePhoto(record, key)}` wherever `media` is passed. A field with a
  `mobile…` twin (Image banner) keeps that one, so its panel shows no Phones choice. At phone size, Move sets the phone photo's place.
- **Check**: `studio-e2e.mjs` "only on phones…", "Look: one click…" and "All pages…".
