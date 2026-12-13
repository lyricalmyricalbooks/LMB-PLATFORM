# Phase 31 and 41 — Guard public page accessibility

Fix the shared Help topic link colour by applying the existing tile foreground with sufficient specificity. Regenerate all platform page styles. In the full walkthrough, build a temporary public site and use the pinned Shop axe-core dependency to check fifteen public routes, including both languages, at 390 and 1440 pixels. Fail on an automated A or AA finding, missing route or horizontal overflow. Use a local plans handler and intercept all browser requests.

Run node shared/admin-look/sync.mjs --check and the walkthrough with SETUP_ADMIN_REQUIRED=1 after building Shop setup mode and installing Playwright. The automated rules cover a subset of WCAG 2.2 AA. Keyboard navigation, assistive technology and visual review are still required.

Deploy via the platform workflow. Check English and French help in the deployed site, including normal link contrast and keyboard focus. Restore the previous hosting revision to roll back.
