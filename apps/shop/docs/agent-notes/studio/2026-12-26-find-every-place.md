# Find lists every place (26 December 2026)

Julian: "more organized, easier to find and use all the features"; he kept today's layout (no side menu), so finding things happens in Find.

- **`studioPlaces.ts`** is the one list of what can be changed, by the thing it changes. Find shows it before a word is typed and puts
  matching places first after. A new part of the designer needs a line there; the browser checks "Find lists every place" press each one.
- **`findGroups` (`StudioSearch.tsx`)**: places, then settings and words (eight, then "Show more"), then controls for one small piece.
  Names lose notes meant for the control's own box, trails keep their last two steps, and both go through the shop's words.
- **Commands** ("Save now", "Discard draft") are no longer the first thing shown; "Everything the designer can do" or ">" lists them.
- What is opened from Find closes All pages and the calendar first; before, it opened unseen behind them.
