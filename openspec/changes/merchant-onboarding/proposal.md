# Phase 32 · First service and practice booking

Service and mixed shops can create an active service from setup through the existing admin endpoint. Keep an attempt ID during retries, reread saved services first and prevent duplicate names. Reuse the current service, staff, location, schedule and deposit rules for an optional local rehearsal. Existing bookings and external calendars are excluded. No booking, charge, receipt or readiness evidence is created. Product shops can jump to the existing test sale walkthrough.

Run the Shop overview tests for QuickFirstService, SetupStart, OnboardingWizard and FinalCheckStage. Check decimal commas, lost responses, free and paid pricing, French cancellation and the two practice options for mixed shops.

Release through the normal Shop build and rollout. Revert and rebuild to roll back. Existing services remain available in Calendar and no migration is needed.
