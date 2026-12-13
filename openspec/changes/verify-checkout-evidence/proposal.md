# Phase 40 · Test checkout evidence

Use existing release-check records and the installed test-shop versions. Keep a skipped purchase visible in Today, Test shops and Launch, including on a repeated deployment. Block public activation until the card-dependent checks pass. This introduces no payment operation or record migration.

Run npm test and the walkthrough browser checks. Rehearse a missing test key, a previous version and a failed refund with fake data. Confirm that the release link is withheld while unresolved. Deploy through the normal platform workflow and check the Launch report against the latest test-shop summary. If reverted, keep live signup closed until a manual review of each purchase and refund.
