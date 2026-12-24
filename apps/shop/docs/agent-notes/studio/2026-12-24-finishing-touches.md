# Finishing touches (big designer plan, stage 9)

A closed row in every part's own panel (`StudioFinishing.tsx`), under Space around it. Each choice is a picture and an ordinary
section setting, also listed under More choices; `components/finishingTouches.ts` writes the CSS and returns "" when nothing is picked.

- **Bottom edge** (`edgeShape`): the part is cut with a mask and the next part moves up under it, so the next part's own colour or
  photo shows through. The older `shapeDivider*` settings paint a colour instead and are unchanged. The next part (or the footer,
  after the page's last part) gets its room back as a transparent `border-top` on `[data-studio-spacing]`, which backgrounds run under.
- **Photo shape** (`photoFrame`): only on `[data-photo-frame]` elements. A new part with photos of its own in a frame adds the attribute
  and its type to `FRAMED_PHOTO_TYPES`. `data-photo-frame="tall"` lets an arch or oval change the frame's proportions.
  Not `photoShape`: Multicolumn already uses that for its photo ratio.
- **Photo hangs over the next part** (`photoHang`): Photo and words only, from 768px, never on the page's last part. It switches off
  `content-visibility` for that part, which would cut the photo. An edge and a hanging photo exclude each other.
- **Sits over the part above** is the existing `overlapAbove`; motion is `animation` / `revealBlocks`; **Closer** is a new `blockHover` value
  that uses the CSS `scale` property, because `transform` holds How close.
- **How close** (`<photo>__zoom`, 100 to 300): in the Photo panel, only for photos `StyledImage` draws (`data-crop`).
- **Words over the photo**: a new Photo and words layout (`design: "over"`). Changing side keeps the other `design` values.
- `AUDIT_KEYS` in the settings check now also takes section settings.
