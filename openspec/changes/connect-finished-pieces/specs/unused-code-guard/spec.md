# Spec Delta

## Purpose
Every source module in the shop copy and on the platform is reached from something that runs, so finished work can't sit unconnected.

## ADDED Requirements

### Requirement: Platform modules are reached
CI SHALL fail when a platform source module is reached only by tests, unless it is listed as kept with a reason.

#### Scenario: New unused module
- **WHEN** a pull request adds `services/foo.js` that only its test imports
- **THEN** the platform test run fails and names the file

#### Scenario: Kept file deleted
- **WHEN** a kept entry names a file that no longer exists
- **THEN** the test fails and names it

### Requirement: Shop functions are reached
CI SHALL fail when a shop server module is not reached from the functions entry or its scripts, unless it is kept with a reason.

#### Scenario: Unused function helper
- **WHEN** a helper under the shop's functions is only imported by its test
- **THEN** the shop test run fails and names it

### Requirement: Kept list stays honest
After this change, the shop's kept list SHALL hold only test helpers, benchmarks, and the pieces named for Phase 30.

#### Scenario: Phase 29 lands
- **WHEN** the change is complete
- **THEN** no kept entry names a module connected or deleted in Phase 29
