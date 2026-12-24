# Drawn pictures instead of made-up photographs (24 December 2026)

Julian: AI-looking product photos must be replaced with Colophon bento drawings.

- `riso/goodsArt.tsx` holds eleven products drawn as flat blocks. `EmptyState` shows three, chosen by the page's title, so
  a page always shows the same ones. Empty pages no longer borrow the shop's own product photos.
- Colours come from `.rp-goods` in `riso/frame.css` (night uses `--art-night`).
- Test Goods' product pictures are the same drawings on a pastel tile: `public/samples/drawn/`. Test Studio and the admin
  fixture use the licensed photographs in `public/samples/` and the current starters.
- The root `no-made-up-pictures.test.js` fails on a picture file outside the known places, and on code pointing at the
  older starters' generated pictures. Draw something instead of extending its list.
