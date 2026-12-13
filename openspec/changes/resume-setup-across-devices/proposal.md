# Phase 32 · Resume a partial signup

Save only the name, country, shop type, catalogue or service choice and email language on the signed-in owner's setup record. An unfinished answer is separate from the business profile. Keep consent, authentication details and payment data out of the draft. The last confirmed draft can be resumed for 24 hours. The daily setup sweep removes expired contents. A tab can retry unsent changes.

The server compares draftVersion in the press transaction and again when opening. An identical retry returns the previous confirmation. Conflicting writes stop and offer a reload. Older clients can still submit complete setup answers without a version.

## Acceptance

Run npm test and node walkthrough/browser-check.js with Playwright. Confirm recovery on a second device without consent. Test two tabs editing the same business, a failed write and retry, expiry and a separate owner. When shop creation is off the button must offer to save setup with no trial start.

## Delivery

Deploy the server before hosting through the platform workflow. Verify the setup screen with a test identity. Roll back hosting first, then restore the previous API and jobs revisions. Existing setup documents remain compatible. If rolling back during the expiry window retain the cleanup job until the last draft expires.
