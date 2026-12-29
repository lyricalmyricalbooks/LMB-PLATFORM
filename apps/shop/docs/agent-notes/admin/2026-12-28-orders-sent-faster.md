# Sending one order after another (28 December 2026)

Julian picked all three on a card ("Yes, all three").

- **Finished steps are one line** (`FulfillmentWorkbench.tsx`): a checked address is its own hint line. The packed list folds
  only while the order is packed and waiting for its label (`canFold`); Show, or Packed in the step bar, opens it. While
  packing, and once the parcel is on its way, the list is always shown.
- **After Mark as shipped the order stays open** (`OrderDetail.tsx`, `justSent`). It used to jump to whatever came next in the
  list, which could be an order needing nothing. The bar now offers `nextToSend`, the longest-waiting order from
  `orderBoard.nextUp` without this one. On a phone the bar has only Open next order.
- **Parcel units** (`parcelUnits.ts`): cm in Canada, inches in the US. Every saved size goes through `inShopUnit` when it is
  read (no unit written = inches) and is never converted twice; saved records are not rewritten. A new screen that reads
  parcel presets must use `presetsInShopUnit`, and must send `distance_unit` with the size. The server's own fallbacks stay
  in inches for older open tabs.
