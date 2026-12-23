# Starters with real photographs (23 December 2026)

The owner said every starter "looks super AI generated". All fourteen are being rebuilt in groups. Done: Wardrobe
(Dovercourt, the approved standard), Aurel (Tobin), Ritual (Carlaw), Warehouse (Northline). The ids, names and colour
version ids stay; only what they show changes, so shops on them are offered an update.

## The standard
- One real shoot carries the whole range, from Pexels. Numbers are in `public/starters/README.md`.
- Headings say what is under them ("Tops", "New this week"). No slogans, no small spaced capitals, no single coloured or
  slanted word, no 01/02/03, no arrows on links.
- Four to six products across on one plain background, prices as "$345", few essays, and a page order of its own.
- An ordinary brand name, checked with a web search. Product facts are plain, specific and a little human.
- Open and tight sections alternate, and each starter has one loud thing: Tobin its colours, Carlaw its tiles, Northline
  its huge name.
- Sample shops are general shops. Book features stay for shops that sell books.

## New choices in Studio (Add section, and each section's settings)
- Opening photo: `layout` "pair" (two photos) and "bottom" (large words along the bottom of one photo).
- Photo collage: `layout` "tiles" (photos and colour tiles; each has a size, a colour and a link). `pageTop` joins it to the header.
- Category list: `design` "wide". Questions: `layout` "ruled". Product grid: plain cards with an optional big photo beside them.

## Careful with
- A tile without a photo in an owner's shop shows "Shop all", never the sample's words (`demoShop/ownShop.ts`).
- Section headings use `headingSize`; `titleSizePx` belongs to pages and does nothing on a section.
- Made starters don't fade sections in (`siteReveal.test.tsx`).
- `aurel/` and `warehouse/` photo folders stay: shops that started earlier may still show them.
