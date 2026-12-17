# Phase 35 — Split parcel tracking
Show numbered early parcels, dispatch times and physical quantities left to send. Keep internal stock adjustments private. Prevent requests to cancel the whole order once a parcel has left. A printed label alone remains eligible.

Verify English and French tracking for a mixed order with two parcels, a partial restock and final dispatch. Verify initial labels and completed orders separately. Deploy functions before Shop. Roll back Shop first and retain the server cancellation guard. No migration.

## Combined packing documents

Single and batch printing load linked orders and their private holds before printing. Select original orders for grouped shipments. Check that paid additions appear once on both documents, held additions stay out, and unavailable lookups stop printing. Verify French headings and gift notes in print preview. Revert the admin bundle to roll back printing independently.
