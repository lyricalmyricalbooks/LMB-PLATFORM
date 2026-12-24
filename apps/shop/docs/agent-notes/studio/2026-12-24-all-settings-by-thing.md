# Every setting, sorted by the thing it changes (24 December 2026)

Julian, about the picked part's topics and Text & labels: "the stuff you have been doing is what I am looking for, do it for all the settings".

- **Every setting** (Look › More choices › Every setting) is three steps: a group (Cart drawer), the things in it (Free shipping bar), and a
  thing's own page. `styleTopics.ts` says which setting belongs to which thing, its short name there, and which switch opens which
  settings. It is the one place a new setting needs a line; `styleTopics.test.ts` fails when one is missing or named twice.
  `topicSpec.ts` holds the small words that file is written with (`topic`, `set`, `sw`). The rows and pages are the picked part's
  own (`TopicRow`, `TopicSettings` in `StudioMoreChoices.tsx`), so both places always look the same.
- **Fine-tuning one element**: long lists are in bands (`regionBands.ts`), and every element has the same few topics (Show it, Colours,
  Letters, Outline and corners, Space around it, Size, Picture). The settings behind them did not change.
- **Pages › a page or post** (`StudioPages.tsx`): title and words, two switches, then a row each for who can read it, its address and menus,
  Google and sharing (posts: date, author and tags, photo and summary). The words stay mounted while a row is open, because a
  picture that is still uploading lands in them.
- **The path** shows one step back at a time; the open list is part of the place (`placeHistory.ts` `styleList`), so Back and Find anything land
  on the thing itself.
- Features (`features/site/extras/*/feature.ts`) no longer say where they sit in a list: `styleTopics.ts` does.
- Nothing was removed and no default changed: every website draws the same.
