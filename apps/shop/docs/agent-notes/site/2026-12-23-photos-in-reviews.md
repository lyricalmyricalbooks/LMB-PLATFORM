# Photos in reviews (improvements plan, item 42)

- Off until the owner turns on `settings/website.reviewPhotos` at the foot of the Reviews page. Only `adminApi.setReviewPhotos` writes it.
- A review with photos goes through the server (`functions/reviewPhotos.js` `sendPhotoReview`), never straight to Firestore. The server draws every photo again (drops the location and all other hidden details) and saves it in `review-photos/<review>/<n>.webp` plus `-small.webp`. No rule lets a browser write there; the team can read.
- `heldPhotos` on the review lists every file. `photos` (public addresses) exists only while the photos show. The address is a download token: "words only", "don't show" and Undo take the token away. **Never change the status of a review with `heldPhotos` with a plain `setStatus`**: use `adminApi.decideReviewPhotos`.
- A privacy erase deletes the files in every mode; Delete review removes files first, then the review.
- Product page: `ReviewPhotosBand` is its own full-width row, also when reviews sit in a tab. Studio shows sample photos while the switch is on and no photo has come in.
- Approving now reads the buyer's address from `reviewContacts` first, so "Verified purchase" is stamped again (new reviews never carried the address, so it wasn't), with `boughtMonth` for "bought this in March".
- Also fixed here: `uploadOrderFile` (a product's "add your file" option) called a function that didn't exist and always failed.
- Reviews of visits (Bookings) don't take photos.
