# Salon, Workshop and Commission with real photographs (23 December 2026)

Group two of the rebuild in `2026-12-23-starters-with-real-photos.md`: Salon (Palmerston), Workshop (Wabash Pottery) and
Commission (Rushton). Ids and colour version ids stay.

## New choices in Studio
- Price list: plain columns. Book a time: photos on top. Team: large portraits. Opening hours: plain. (`.fm-bk-*`)
- Columns: "Photos on top, no boxes" (`cardStyle: "plain"`).

## How a booking starter becomes a products or both website (`starterDesign.ts`)
- Products: its own product row moves to the first booking spot, booking rows go, buttons and tiles point to the shop.
- Services: product rows go. A starter that already has its own booking rows keeps them and gets no second set.
- Both: a starter that already shows both halves stays as it is.

## Careful with
- "Book a manicure" is not about books: `goodsWords` (`src/shared/shopSells.ts`) keeps "Book" when it is a verb. Run
  `pnpm run build:shared` after changing it.
- The preview's opening hours are fixed (`bookTimePreview.ts`), so a contact page's hours must say the same.
- A recipe for a bookings business sets `shortShelf` (8 products, 3 categories).
- `salon/`, `workshop/` and `commission/` photo folders stay: shops that started earlier may still show them.
