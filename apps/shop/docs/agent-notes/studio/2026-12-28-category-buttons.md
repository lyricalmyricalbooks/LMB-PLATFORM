# Starter buttons that name a category (28 December 2026)

- A `/collections/<name>` address no category or collection answers to is not a dead page: `MainSite.tsx` › `collectionCategory` opens every product, and the category itself as soon as the shop has one with that name. So a starter's "Shop jeans" needs no rewriting when it is put on a real shop.
- The website check therefore reports it as a tip (`wholeshop` in `healthAudit.ts`), with the link picker as the way to choose another category. Publish says nothing about it. `broken` is only for products and pages.
