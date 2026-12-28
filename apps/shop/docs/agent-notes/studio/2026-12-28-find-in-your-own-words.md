# Find answers in the owner's own words (28 December 2026)

Tried about 80 everyday requests ("add a video", "text too small", "square photos") in Find; many went to the wrong place.

- `studioAnswers.ts`: known questions (`ANSWERS`, regex to entry ids, shown as "Most likely") and `partsToAdd` (shown as "Add to this page";
  picking one opens Add with the box already filled). A part's everyday names are in `PART_WORDS`; the Add list's own search uses them too.
  A new part should get a line there.
- `settingPages.ts`: where a setting or shop word can be seen. Picking one in Find, or opening its group from the full lists, turns the preview to that page (or opens the bag, search or
  cookie notice). It stays put when the page on screen shows it. A test fails when a new group has no page.
- Words that are only read aloud rank below words shoppers see. A full title typed exactly wins.
- A whole panel already in sight is no longer scrolled (its title went out of view), and the keyboard lands on the setting, not on its "About" button.
