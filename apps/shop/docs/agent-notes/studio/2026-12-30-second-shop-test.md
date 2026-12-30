# The four new starters, filled with a second shop (30 December 2026)

Spectrum, Roster, Tableau and Duo were photographed with a made-up shop (clothes, pantry, home; ordinary photos with busy
backgrounds, long names, a sale, a sold-out item, one item without a photo) through `/demo.html?own=1`. Do the same for every new
starter: its own sample shop hides these faults.

- `menuFromShop` treats a new shop's starting book menu as empty when no product uses it and the products have categories.
  Colour bands, header dots and category words all follow the menu, so without this every band had one colour.
- An own-shop preview never keeps `headerOnPhoto` on two halves: how dark the visitor's photo is isn't known.
- A list whose title is the category leaves the category out of its rows (`HalfListSection`).
- On `data-thanks-look="rows"` the page takes the button colour, so its main button takes the band's ink.
- `text-[10px]` on a card's old price is forced to a fixed size by a global rule; page designs that size prices themselves leave
  the class out (`MainSite.tsx`).
- Colour bands on a phone have no set height: the giant word stands in the flow there (absolute only from 768px), so the band
  follows its real size, line height and lines, and the products cover a third of it. Never go back to a height in `svh` there:
  three products side by side are small on a phone, and the rest of the band stood empty.
- The giant word's size starts from its letter count and is capped by its measured width (`useWordWidth` writes `--band-wide`,
  in em). Letter counts can't know "Home", capitals, Chinese or a wide font. Its tight letter spacing makes the last letter stick
  out `.055em` past its box, so words on the right keep that much more room.
