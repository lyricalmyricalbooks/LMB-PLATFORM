# Phase 34 • Find past purchases

Search loaded order numbers and titles without sending search terms to the server. Use accent-insensitive terms and the existing localized order statuses. Show result counts and load older purchases in pages of 50 using the last source document as cursor. Preserve digital assets, current filters and visible rows on retry. Invalidate outstanding reads on account changes. Keep the existing fallback query and page its results locally.

Run OrderHistorySearch, orderHistoryPage, settingsMap, frenchCopy and orderStatus tests. Preview a bilingual account with over 50 orders, a late download, a failed fetch and account switching. Release through the Shop workflow. Roll back by restoring the previous Shop bundle. No index or data migration.
