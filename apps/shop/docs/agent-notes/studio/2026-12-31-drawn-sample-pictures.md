# Sample sets use drawings (31 December 2026)

`starterSamples.ts` serves `public/samples/art/<set>/<photo>.webp`: Colophon drawings, same names as the photos they
replaced. The old photos stay in `public/samples/<set>/` (licences in `LICENSE.md`) because shops that started with them
still point there. A new sample item needs a drawing in `art/`, not a photo. Product pictures are 1000x1250, band
pictures (opening, story, about, banner) 1600x1200 with the subject near the middle, so either crop keeps it.

Riso Press too: its recipe and pages use `public/starters/second-drum/drawn/` (version 3). The older pictures stay for shops
already on it. To redraw: `starters-distinct/any-shop/riso-drawings-source/gen.js` in the project files.
