# Pictures in Colophon's own emails

Round white badges with one ink line drawing (Lucide icons, 48 px drawn at 3x), named in `services/email/look.js` and
published at `/mail/<name>.png`. Emails can't carry line drawings any other way: most mail apps drop SVG. Never rename or
delete one: emails already sent still point at it.

`art-<drawing>-<colour>.png` are the Colophon drawings (`control-room/artwork.js`), for the coloured tiles in emails to shops.
`npm run artwork` makes them again.
