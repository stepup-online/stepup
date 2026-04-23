# StepUp Build Vertical Runtime: Sprint 1-2 Roadmap

## Purpose

This document turns the StepUp Build Vertical Runtime spec into an implementation-ready plan for the first two sprints.

The goal for Sprint 1-2 is not full website, portal, and backoffice generation.

The goal is to establish the Build control plane foundation that can:

- model vertical runtime projects
- store selected vertical pack and output bundle
- resolve prompts into pack and module selections
- persist build artifacts as first-class records
- expose clean API surfaces for the Build UI
- show those decisions in the existing workspace Build page

This plan is designed for the current StepUp codebase and reuses the existing Build slice instead of replacing it.

## Current repo anchor points

### Existing Prisma models already present

In [schema.prisma](/C:/Users/HP/Downloads/stepupdev/apps/api/prisma/schema.prisma):

- `BuildProject`
- `BuildRun`
- `VerticalPack`
- `VerticalPackModule`
- `VerticalPackTemplate`

### Existing API module already present

In [build.router.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.router.ts):

- `GET /api/v1/build/vertical-packs`
- `GET /api/v1/build/projects`
- `POST /api/v1/build/projects`
- `POST /api/v1/build/projects/:id/runs`

In [build.service.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.service.ts):

- prompt-to-pack keyword matching
- project creation
- run creation
- vertical pack listing

### Existing web surface already present

In [workspace build page](/C:/Users/HP/Downloads/stepupdev/apps/web/app/workspace/build/page.tsx):

- project creation form
- run form
- vertical pack display
- run output display

These are the correct foundations to extend in Sprint 1-2.

## Sprint 1 outcome

Sprint 1 should establish the Build project model for vertical runtime generation.

By the end of Sprint 1, a build project should be able to persist:

- build mode
- selected vertical pack
- selected output bundle
- branding payload
- selected modules
- selected template ids

### Sprint 1 Prisma changes

Extend `BuildProject` instead of creating a parallel project model.

Add fields to `BuildProject`:

```text
mode             String   @default("INTERNAL_APP")
verticalPackId    String?
bundleType        String? @default("ADMIN_ONLY")
brandingJson      Json?
selectedModules   Json?
selectedTemplates Json?
```

Recommended relation:

```text
verticalPack      VerticalPack? @relation(fields: [verticalPackId], references: [id], onDelete: SetNull)
artifacts         BuildArtifact[]
```

Recommended indexes:

```text
@@index([tenantId, mode, updatedAt])
@@index([tenantId, verticalPackId, updatedAt])
```

### Sprint 1 new Prisma model

Add `BuildArtifact`:

```text
model BuildArtifact {
  id             String   @id @default(cuid())
  tenantId       String
  buildProjectId String
  artifactType   String
  artifactRefId  String?
  version        Int      @default(1)
  status         String   @default("DRAFT")
  metadataJson   Json?
  createdBy      String
  updatedBy      String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  buildProject   BuildProject @relation(fields: [buildProjectId], references: [id], onDelete: Cascade)

  @@index([tenantId, buildProjectId, createdAt])
  @@index([tenantId, artifactType, status])
}
```

Allowed `artifactType` values in Sprint 1:

- `site`
- `portal`
- `admin`
- `workflow`
- `schema`
- `deploy_config`

### Sprint 1 API schema changes

Update [build.schema.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.schema.ts) to support:

- `mode`
- `verticalPackId`
- `bundleType`
- `branding`
- `selectedModules`
- `selectedTemplates`

Suggested `createBuildProjectSchema` additions:

```text
mode: enum("INTERNAL_APP", "WEBSITE", "PORTAL", "VERTICAL_OS").default("INTERNAL_APP")
verticalPackId: string().optional()
bundleType: string().default("ADMIN_ONLY")
branding: record/JSON object optional
selectedModules: string[] default []
selectedTemplates: string[] default []
```

### Sprint 1 API service changes

Update [build.service.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.service.ts):

#### `createProject`

Should:

- validate `verticalPackId` when present
- store mode, bundle type, branding, module ids, template ids
- write a build audit log payload that includes:
  - mode
  - verticalPackId
  - bundleType

#### New helper: `resolvePromptToBuildIntent`

Replace the current lightweight keyword-only logic with a reusable resolver that outputs:

```text
{
  verticalPackSlug,
  outputs,
  suggestedModules,
  suggestedTemplates,
  inferredMode
}
```

This can still be heuristic in Sprint 1, but it should move into a dedicated helper inside the build module.

#### `createRun`

Should:

- use project mode and selected vertical pack when available
- include `bundleType`, `verticalPack`, and `selectedModules` in `specJson`
- create draft `BuildArtifact` rows for generated outputs

### Sprint 1 router changes

Update [build.router.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.router.ts) with:

- `GET /api/v1/build/projects/:id`
- `GET /api/v1/build/projects/:id/artifacts`

Do not add publish APIs yet unless the storage model is ready.

### Sprint 1 web changes

Update [workspace build page](/C:/Users/HP/Downloads/stepupdev/apps/web/app/workspace/build/page.tsx):

Add controls for:

- mode selector
- vertical pack selector
- bundle type selector
- module multi-select

Add new sections:

- generated artifacts list
- build intent summary

Do not attempt a full visual builder in Sprint 1.

## Sprint 2 outcome

Sprint 2 should establish the first runtime content structure for public site generation.

By the end of Sprint 2, the platform should be able to create draft site/page/section records as artifacts from a build project.

This is enough to support:

- public website generation foundation
- template-based page creation
- subdomain-ready site metadata
- future visual editing

## Sprint 2 Prisma changes

Add site runtime models in [schema.prisma](/C:/Users/HP/Downloads/stepupdev/apps/api/prisma/schema.prisma).

### `Site`

```text
model Site {
  id             String   @id @default(cuid())
  tenantId       String
  buildProjectId String?
  verticalPackId String?
  name           String
  slug           String
  status         String   @default("DRAFT")
  visibility     String   @default("PRIVATE")
  themeConfig    Json?
  brandingJson   Json?
  publishedAt    DateTime?
  createdBy      String
  updatedBy      String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  pages          SitePage[]

  @@unique([tenantId, slug])
  @@index([tenantId, status, updatedAt])
}
```

### `SitePage`

```text
model SitePage {
  id          String   @id @default(cuid())
  tenantId    String
  siteId      String
  title       String
  slug        String
  pageType    String   @default("CONTENT")
  status      String   @default("DRAFT")
  visibility  String   @default("PUBLIC")
  sortOrder   Int      @default(0)
  seoMeta     Json?
  publishedAt DateTime?
  createdBy   String
  updatedBy   String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  site        Site     @relation(fields: [siteId], references: [id], onDelete: Cascade)
  sections    SiteSection[]

  @@unique([siteId, slug])
  @@index([tenantId, siteId, sortOrder])
}
```

### `SiteSection`

```text
model SiteSection {
  id          String   @id @default(cuid())
  tenantId    String
  pageId      String
  sectionKey  String
  title       String?
  sortOrder   Int      @default(0)
  configJson  Json?
  createdBy   String
  updatedBy   String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  page        SitePage @relation(fields: [pageId], references: [id], onDelete: Cascade)

  @@index([tenantId, pageId, sortOrder])
}
```

### Optional registry tables for Sprint 2

If the team wants registry persistence now instead of hardcoded config, add:

- `TemplateRegistry`
- `SectionRegistry`

But these can remain JSON-seeded or service-defined in Sprint 2 if that is faster.

## Sprint 2 API module plan

Create a new API module:

```text
apps/api/src/modules/sites/
```

Files:

- `sites.router.ts`
- `sites.schema.ts`
- `sites.service.ts`

### Initial routes

```text
GET   /api/v1/sites/:id
POST  /api/v1/sites
POST  /api/v1/sites/:id/pages
PATCH /api/v1/pages/:id
```

These routes only need draft CRUD in Sprint 2.

### Service behavior

`sites.service.ts` should:

- stay tenant-scoped
- write audit logs on create/update
- create site/page/section records from a selected vertical pack template

## Sprint 2 build integration

Update [build.service.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.service.ts):

When a project run includes site output:

- create `Site`
- create default `SitePage` rows
- create default `SiteSection` rows
- create matching `BuildArtifact` rows with `artifactType = "site"`

Minimum generated pages by pack:

### Clinic

- home
- services
- doctors
- book-appointment
- contact

### Gym

- home
- plans
- trainers
- classes
- contact

### School

- home
- admissions
- courses
- faculty
- contact

## Exact repo file targets

### Sprint 1: backend

Update:

- [schema.prisma](/C:/Users/HP/Downloads/stepupdev/apps/api/prisma/schema.prisma)
- [build.schema.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.schema.ts)
- [build.service.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.service.ts)
- [build.router.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.router.ts)

### Sprint 1: web

Update:

- [workspace build page](/C:/Users/HP/Downloads/stepupdev/apps/web/app/workspace/build/page.tsx)

### Sprint 2: backend

Add:

- [sites module folder](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/sites)

Update:

- [schema.prisma](/C:/Users/HP/Downloads/stepupdev/apps/api/prisma/schema.prisma)
- [server.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/server.ts)
- [build.service.ts](/C:/Users/HP/Downloads/stepupdev/apps/api/src/modules/build/build.service.ts)

### Sprint 2: web

Add:

- `apps/web/app/workspace/build/sites/page.tsx` only if the team wants a separate draft site inspector

Otherwise keep Sprint 2 UI inside:

- [workspace build page](/C:/Users/HP/Downloads/stepupdev/apps/web/app/workspace/build/page.tsx)

## Recommended implementation order

### Sprint 1 order

1. Extend `BuildProject`
2. Add `BuildArtifact`
3. Extend build schemas and service
4. Extend build router
5. Update workspace Build page
6. Generate Prisma client
7. Build API and web

### Sprint 2 order

1. Add `Site`, `SitePage`, `SiteSection`
2. Add `sites` API module
3. Integrate Build run -> Site artifact creation
4. Expose site draft data in Build UI
5. Add audit coverage
6. Generate Prisma client
7. Build API and web

## Explicit non-goals for Sprint 1-2

Do not build these yet:

- custom domain attachment
- SSL management
- full portal engine
- backoffice engine
- plugin marketplace
- deep AI agents
- advanced deployment matrix

## Definition of done

Sprint 1 is done when:

- Build projects can persist mode, vertical pack, bundle, selected modules, and artifacts
- prompt resolution returns structured vertical runtime intent
- the workspace Build page shows those fields clearly

Sprint 2 is done when:

- a build run can create draft site/page/section records
- those records are tenant-scoped and audit-logged
- Build can show generated site artifacts as real stored outputs
