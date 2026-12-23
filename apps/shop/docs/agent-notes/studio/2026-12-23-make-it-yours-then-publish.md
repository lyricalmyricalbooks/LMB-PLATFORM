# Make it yours, then publish (designer step 4)

Julian picked sketch A on 23 December 2026. A new shop's Studio opens on the page itself, with one green prompt under it.

- **The five** (`yoursPrompt.ts`, pure): shop name, headline, opening photo, story, colours and fonts. A website without
  a starter has no list. Whatever a published starter website shows counts as the owner's (`live`, only when
  `published.themeBase.id` is set: every shop has a plain published design from the day it is made). `sample: false` on
  a part is the owner's "Keep these words and pictures", and stays through later edits.
- **Next goes to the place itself.** Words: Studio sends `TYPE_HERE` and the page starts its own click-to-type there
  (`typeHere`, previewBridge.ts), asked again on `PREVIEW_READY` until it answers. Words it can't type in open that
  part's settings. A photo opens Choose a photo. One left for later goes to the back of the line.
- **The shop's name is typed once.** The header shows the shop's name until it has words of its own, so typing there
  writes `copy.siteName` (header, footer, checkout, emails), not `logoText`. A two-part wordmark is typed as one name
  (`wordmarkName`, `wordmarkTyped` in LogoMark.tsx).
- `STUDIO_MODE` with the mode the page is already in no longer ends typing: the page says it is ready several times.
- **Publish** (`StudioPublish.tsx`, `publishWords.ts`): Shoppers see now beside After you publish, drawn by
  `pageCamera.ts` from the first page that changed; at most six short changes; what is still the sample, with Fix these
  first. It never stands in the way: the old tick box is gone from here and stays only for a scheduled publish
  (`StudioSampleReview.tsx`), which nobody is watching. The page check shows only when it found something.
- `#designer?yours=1` no longer opens the four steps; they are under Essentials › Open the four steps.
- Fixture: `?starter=…&fresh=1#designer?yours=1` is a shop that just picked its starter and has published nothing.
