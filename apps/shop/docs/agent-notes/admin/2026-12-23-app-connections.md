# Connecting apps by pasting (Beta, 23 December 2026)

Second part of the app store (`2026-12-23-app-store.md`). The platform side is `docs/app-store.md` in the repo root.

- `AppsSettings.tsx` `actionsOf`: an app whose ID is public (`PUBLIC_ID`: tawk.to, Clarity, the ad IDs) is saved by the shop.
  Every other `connect: "paste"` app goes to the platform through `appsApi.connect/choose/test/disconnect/phrase`.
- Never save or log what was pasted in the shop. `functions/appsLink.js` passes it on, owner only.
- `choose` and `test` buttons show only when the app's catalog entry has those words. The signing phrase is asked for on a
  press, never sent with the page.
- `connection.note` names one order that didn't go while the app itself works; it isn't "needs you".
- tawk.to (`lib/tawkChat.ts`) needs a stored yes to cookies. It is stricter than Clarity: a shop with its cookie banner off
  shows no chat. The owner does see it, so they can try it.
- See it: `admin-fixture.html?page=settings/apps/klaviyo` (connect works, in memory), `&pasted=on` for running ones, with
  Stallion stopped and one order that didn't go.
