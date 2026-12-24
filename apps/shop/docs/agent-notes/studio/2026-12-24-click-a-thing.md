# Click a thing, change that thing (24 December 2026, primetime plan step 2)

Plan: https://claude.ai/artifact/XqdStfVtv5jfzYTwL1Sw68. The owner's words: "i had trouble making custom colours, the more
choices was really crucial for the design". So **no setting ever leaves More choices**; short panels only come first.

- **Own colours on a part**: the "Yours" tile (`StudioPartChoices.tsx`) sets `colorSchemeId: "scheme-yours"` and
  `ownColours { background, text, button }`. `ownScheme()` (`colorSchemes.ts`) works out the other roles, so the part draws
  through the same `[data-scheme]` variables as any scheme. "Save for other parts" adds a normal scheme. Words with a colour of
  their own that no longer reads get one line offering the part's colour.
- **One picker**: `StudioColour.tsx` (`ColourPicker`, `ColourRow`), used by the tiles, every colour field and the words bar.
  `WebsiteColoursProvider` holds the website's colours; the last used ones sit beside them. Maths in `colourMath.ts`.
- **One piece of words or a button**: `textBridge.ts` says what was clicked (`pieceOf`: field, block, and how a button looks when
  not pointed at), `StudioEditor` keeps it as `piece`, and `StudioPiecePanel.tsx` shows it. It writes the same `wordStyles` as the bar on
  the page. Opening a piece closes More choices; picking a part clears it. On a phone only the bar shows.
- **A photo**: `StudioPhotoPanel` has What it shows (the alt text, `altKeyOf`) and More choices.
- **More choices** is grouped by what you want to change: Words, photos and links; How it's set out; Colours and letters; Spacing and size;
  On phones; Show it only sometimes; Where it sits. The layout list is left out only when the pictures already hold every choice.
- Rewrite and Connect show with their words when a box is pointed at or used; a web address shows only when asked for or not known.
- Parts say their own headline as a small second line in Parts and Where it sits (`partSays`).
- A link the owner adds (`LinkPicker ownLink`, menu and footer) asks for its address at once, though the box is hidden for other empty links.
