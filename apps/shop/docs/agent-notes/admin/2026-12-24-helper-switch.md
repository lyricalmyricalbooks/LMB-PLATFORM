# The Helper's on/off switches (24 December 2026)

Julian: "we need a on/off switch for the AI helper in the colophon app". Two switches, both kept by the platform
(`services/helper/index.js`), so off is decided before any model is asked, whatever the page shows.

- **One shop:** the switch at the top of the Helper tab (`helper/HelperPage.tsx`), also in Settings › Plan & billing
  (`ShopHelperCard.tsx`). Only the owner can move it. Off shows `helper/HelperOff.tsx`.
- **Every shop:** Control room › Money › Costs, and What shops get › Features › On and off. It is the pause switch
  `shop-helper-calls` (`services/featureRollout.js`, `onOff`), and also stops the control room's own Ask and drafts. Status
  then answers `available: false, offForAll: true`, so the tab stays and says why. Each shop's own choice is kept.
  Other servers read it once a minute. If its record has never been read, AI stays off.
- **No way round it:** on a Colophon shop `functions/aiWriter.js` asks only the platform's helper. A Gemini or OpenRouter
  key saved before the shop moved in is ignored (it used to win). Forwarded receipts, the weekly search words, Studio's
  chat and the owner's own Claude or ChatGPT all pass the same door.
- Test shops still start on when nobody has chosen (22 December 2026).
- Try it without any AI: `admin-fixture.html?page=helper&helper=on`, `off` or `everyone-off`; `npm run walkthrough`, Money › Costs.
