# French signup

Carry French from discovery and pricing into sign-in, business selection, trial estimates and saved setup. The sign-in code uses the existing French template per request. Do not change saved email preferences or merchant copy.

Run node --test join/language.test.js signup/frontDoor.test.js signup/signInCode.test.js. Try /join/?lang=fr on a phone, including a mixed business, and switch to English before signing in. Deploy through Deploy Platform. Revert and redeploy for rollback. No new stored fields.
