# Choose a starter in signup

Offer three suggestions per business type, all enabled designs and enabled colour styles. Control Room owns availability. A sample storefront opens inside a phone or desktop frame only in builds that include the demo. The preview receives a sample type, design and style, never the owner's business details. The selection uses the existing signed-in draft and shop setup handover. Existing Studio designs take precedence. Selection is optional and never publishes a shop.

## Acceptance
Run node --test join/gallery.test.js signup/frontDoor.test.js control-room/starterSites.test.js site/seo.test.js. Try the French and English flows, preview both widths, choose a style, clear browser storage and resume with the same account. Confirm hidden designs are omitted. Visit both service guides and follow the sample booking link.

## Release
Deploy the platform API and built shop demo with the signup assets. Older clients ignore the extra draft fields. If the catalogue cannot load, signup continues. To roll back revert these files and redeploy. No migration is needed.
