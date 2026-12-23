# Easier connecting (Beta, 23 December 2026)

Follows `2026-12-23-app-connections.md`. The platform side is in `docs/app-store.md` › Continue with Klaviyo.

- `apps/pasted.ts` `findPasted(app, text)` finds the code inside whatever was copied (a whole message, a snippet) and names the
  usual wrong ones. Wrong text never leaves the browser. A new pasted app needs its shape here and a line in `pasted.test.ts`.
- `PasteSteps` in `AppPage.tsx`: one black button at a time. Open the company, then "Paste and connect", which reads what's
  copied on a press. A browser that says no puts the cursor in the box instead. Pasting by hand checks at once too.
- Don't add a "Paste it here" step in `catalog.ts`: the box is always the last step. Link to the exact page, with the
  permissions already picked where the company allows it (Klaviyo's `?scopes=`).
- `connection.signIn` true shows "Continue with ..." first. `signInReturn.ts` takes the ticket off the address before using it.
- On phones the three-step picture hides until the app is connected, so Connect needs no scrolling.
- See it: `admin-fixture.html?page=settings/apps/klaviyo`, and `&signin=on` for the sign-in button (in memory).
