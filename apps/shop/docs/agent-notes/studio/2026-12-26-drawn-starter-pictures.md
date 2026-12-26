# Fifteen starters use Colophon drawings, not photos (26 December 2026)

The owner found the photos looked AI made and asked for bento Colophon drawings of products and people, keeping the colour
tile backgrounds. Approved as a picture first, then swapped in (`public/starters/README.md`, "Drawn pictures").

- Pictures were replaced in place (same name, same size), so no product data or saved design changed.
- A starter whose opening crops badly on a phone has its own `opening-phone.jpg` (`phoneImageUrl`, not `imageUrl__phone`).
  On a phone the words and buttons sit over the top of that picture, so keep the drawing in its lower half.
- One file is often shown at several shapes. A spot that needs its own shape gets its own file (`open-*.jpg`, `cat-*.jpg`)
  rather than a change to the product picture.
- Drawing sources (SVG parts, tile composer) are kept outside the repo, in the project files under
  `new-starters/illustrations/source/`.
- `starter-maker.md` step 3 ("one real shoot") still holds for new starters unless the owner asks for drawings.
