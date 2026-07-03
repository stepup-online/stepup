# Third Agent Memo: Build, Sites, and Studio

## 1. The best next target among Build, Sites, and Studio
The best next bounded backend-first target is **StepUp Build**.

## 2. Why it is the most bounded backend-first slice
Based on `docs/stepup-build-sprint-1-2-roadmap.md`, `Sites` already has its Sprint 2 implementation completed (CRUD for sites/pages/sections, synchronization route from build, and runtime metadata). `Studio` is also already explicitly marked complete ("Studio is now closed against its explicit module gap list") in `TODO.md` and contains readiness validation, metrics, and operations queues.

`Build`, however, currently lacks the core "Sprint 1" execution artifacts in the API module (`apps/api/src/modules/build/`). The directory itself seems to be either completely missing from the tree or entirely empty right now (commands like `ls apps/api/src/modules/build` failed). Re-establishing the Sprint 1 Build project backend represents a perfectly bounded task: extending the Prisma schema for `BuildArtifact`, implementing the API routes, adding `resolvePromptToBuildIntent` to parse intent, and updating the workspace UI. It's a clean backend-first module gap that requires no broad redesign of the runtime platform, directly addressing the exact Sprint 1 checklist.

## 3. Exact remaining gaps inferred from code
- `BuildProject` model exists in `schema.prisma` but lacks full field implementation or misses the accompanying `BuildArtifact` model to store generated intent outputs (sites, portal, admin, workflow, schema).
- No `apps/api/src/modules/build/build.router.ts`, `build.service.ts`, or `build.schema.ts` module currently exists to handle project creation, prompt intent resolution (`resolvePromptToBuildIntent`), or artifact generation draft creation.
- No frontend route exists at `apps/web/app/workspace/build/page.tsx` for users to select build mode, vertical pack, bundle type, or view intent metadata and generated artifacts.

## 4. Exact file paths inspected
- `docs/stepup-build-vertical-runtime.md`
- `docs/stepup-build-sprint-1-2-roadmap.md`
- `packages/app-registry/src/index.ts`
- `apps/api/prisma/schema.prisma`
- `apps/api/src/modules/` (Directory scan)
- `apps/api/src/modules/studio/studio.router.ts` & `studio.service.ts`
- `apps/api/src/modules/sites/sites.router.ts` & `sites.runtime.ts`
- `apps/web/app/workspace/` (Directory scan)
- `apps/web/app/workspace/sites/page.tsx`
- `apps/web/app/workspace/studio/page.tsx`
- `TODO.md`
- `memory.md`

## 5. Implementation workstream
1. **Schema Update:** Update `schema.prisma` to include the `BuildArtifact` model linked to `BuildProject` and add necessary enums/fields to `BuildProject` (like `brandingJson`, `selectedModules`, etc.) as defined in the sprint roadmap. Run prisma generate and migration/push.
2. **Schema & Types:** Create `apps/api/src/modules/build/build.schema.ts` with Zod schemas for creating a project, running prompts, and listing artifacts.
3. **Service Logic:** Create `apps/api/src/modules/build/build.service.ts`. Implement `resolvePromptToBuildIntent` to map free text or configurations against the `VerticalPack` data and return structured module/template outputs. Implement `createProject` and `createRun` functions that generate `BuildArtifact` draft rows.
4. **API Router:** Create `apps/api/src/modules/build/build.router.ts` for endpoints like `POST /api/v1/build/projects`, `GET /api/v1/build/projects/:id`, and `GET /api/v1/build/projects/:id/artifacts`. Wire router into `apps/api/src/server.ts`.
5. **Tests:** Write `build.service.test.ts` to verify `resolvePromptToBuildIntent` generates correct artifacts and that the project creation pipeline works properly.
6. **Workspace UI:** Create `apps/web/app/workspace/build/page.tsx` to include form controls for mode, vertical pack, bundle, modules, and a list of generated artifacts.
7. **Documentation Updates:** Update `TODO.md` and `memory.md` to reflect the completion of StepUp Build Sprint 1 execution.
