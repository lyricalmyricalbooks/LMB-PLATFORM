# Riso Press as a website starter (25 December 2026)

The owner asked for the old Riso Press look in Colophon's website list. `starter-riso` (sample brand Second Drum) is one starter made from the two old
looks: Black and Cream are its first two colours, Blue and Pink are new. Recipe `studio/starterMaker/secondDrum.ts`, pages in `starterPages.ts`. It waits
in `AWAITING_YES` until it is shown from the control room. The old looks (`press-riso` and its cream version) are untouched.

## New choices for any shop
- **Scrolling words › Use your heading font** (`headingLetters`).
- **On phones › Classic header: links in the menu** (`classicPhoneMenu`): the Classic header drew its links in rows on phones and ignored "Menu button
  beside the name". Off by default, so shops on the Classic header look the same.

## Faults fixed on the way
- The product page ignored the header's own font (`navFont`) and the font of the shop's name; both now load and show there.
- Framed cards had no outline or hard shadow in the riso look (`RISO_FRAMED_CARDS_CSS`).
- Anton has one weight: `font-synthesis-weight:none` stops the browser faking a bolder one in the riso look.
- The line under a footer's sign-up heading was faded to 80%, too faint on red. It keeps its full ink when the footer's own two colours are under 7:1.

## Rules worth keeping
- The sample prints are our own: real photographs split into two or three inks and printed as dots by a script (sources in
  `public/starters/README.md`). Copies of the scripts are in the project files, `new-starters/riso-press/`.
- Photos of real print rooms often show another maker's poster on the wall. Look at the walls before using one.
- Anton and Bebas Neue are the only listed fonts narrow enough for the opening's 104px words; a wider one wraps over the dog.
