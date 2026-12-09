# openspec

Build specs for the phases in `docs/phases/implementation-plan.md`, written with the OpenSpec tool
(`npx @fission-ai/openspec`). Each phase gets one change folder under `changes/<change-id>/`:

- `proposal.md`: why and what, tied to its phase number.
- `design.md`: the decisions made, and the options turned down.
- `tasks.md`: the build steps in order, each one mechanical.
- `specs/`: how the platform must behave once the change lands.

A finished change moves to `changes/archive/`, and its behaviour is merged into `specs/` at the top of this folder.
