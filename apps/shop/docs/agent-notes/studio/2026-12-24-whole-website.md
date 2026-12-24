# Your whole website at once (24 December 2026, big designer plan stage 11)

Plan: https://claude.ai/artifact/GgYPHXcyLkS4rTWYgMUGrF.

- All pages › **Whole website** (`StudioWholeSite.tsx`, pure rules in `wholeSite.ts`). Computers only; remembered per owner (`wholeSite` in `studioUiState.ts`).
- Each page is the still picture All pages already takes (`pageCamera.ts`), shown whole. The parts, header and footer laid over it are measured from the picture itself after it loads, at the height it was drawn at, so nothing sized by the screen stretches.
- Only pages near the view are drawn, one at a time by the one hidden frame. After a design change the old picture stays until the new one has loaded.
- A drop is one `moveSectionTo`, so one undo. `indexFor` counts hidden parts the picture leaves out. Categories share the shop page's list, so they take no parts from other pages; the built-in parts of the product and shop pages stay on their page.
- Look opens beside it (`data-beside-look`). The top bar's phone button draws the pages 390 px wide.
- Keyboard: parts open with Enter. Moving one without a mouse is "Move to another page" in the part's own menu.
- `MainSite.tsx`: the hidden frame goes from the shop page back to Home, and the shop page's open state used to stay, so Home was pictured as the shop page. It is reset only in that frame (`data-studio-camera`).
