# StepUp Build Runtime

StepUp Build is a platform generator, not only a website builder.

## Output contract

Each Build project can generate:

1. Public website
2. Customer portal
3. Backoffice app
4. Workflow and schema bundle

## Product modes

- Internal App Mode
- Website Mode
- Portal Mode
- Vertical OS Mode

## Phase 1 vertical packs

- Clinic
- Gym
- School

## Core engines

- Build Studio
- Site Engine
- Portal Engine
- Backoffice App Engine
- Vertical Pack Engine
- Shared Bookings, Forms, Payments, Messaging, and CMS engines

## Implementation note

The initial runtime layer is backed by `VerticalPack`, `VerticalPackModule`, and `VerticalPackTemplate`
models plus `/api/v1/vertical-packs` APIs. StepUp Build should resolve a prompt into:

- chosen vertical pack
- output bundle
- selected modules
- generated artifacts

before any site, portal, or admin app artifacts are produced.

## Next planning artifact

For the concrete Sprint 1-2 implementation plan tied to this repo, see:

- [StepUp Build Sprint 1-2 Roadmap](/C:/Users/HP/Downloads/stepupdev/docs/stepup-build-sprint-1-2-roadmap.md)
