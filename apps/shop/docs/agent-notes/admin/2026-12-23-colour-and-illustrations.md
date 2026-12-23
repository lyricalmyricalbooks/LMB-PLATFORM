# Chart colour and tile illustrations (23 December 2026)

Second polish pass on the whole admin.

- **Charts are never black or grey.** `--rp-chart-mint/-apricot/-sky/-lilac` (`shared/admin-look/adminThemes.css`, day and
  night) are the deep steps of the four tile colours. `data-tone` on a tile, or `data-chart` on a white one (`BoardTile
  chart="sky"`), sets `--rp-chart`; bars, rings, meters and steps draw with it and a 20 to 34% tint of it for the rest.
  One colour per chart. Sky and lilac look alike to some colour-blind people: never tell two parts apart by them alone.
- **Illustrations are little bentos** (`riso/tileArt.tsx`, `TileArt`, `BoardTile art="coins"`). Julian turned down the first
  set as "poor AI generated images" and asked for "colophon bento like illustrations". So: flat rounded blocks on one grid, in
  white or the tile's pastel, one companion pastel and ink. No outlines, shading, perspective, clip art or generated
  pictures. Classes: `p` main block, `q` companion, `i`/`y` ink, `x…` marks on ink; colours follow the tile and the night.
  A picture is decoration, never a number, and gives way to words. Real product photos always win over a drawing.
- `RowPic` puts a small coloured icon in front of a row that has no photo or person. `SummaryRail art` tops a form's side card.
- Order page: the steps sit on a coloured band (apricot to do, mint once sent), items use `Photo`, the customer has
  `Initials` and the total stands in its own tile.
