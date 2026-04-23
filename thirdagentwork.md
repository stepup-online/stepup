# Third Agent Work Split

## Purpose

This file assigns a third parallel lane that does not overlap with the active Writer completion work.

## Ownership

- Main agent owns `Writer` end-to-end in both API and web workspace.
- Third agent owns analysis and prep work for runtime apps only:
  - `Build`
  - `Sites`
  - `Studio`
- Do not edit Writer files.
- Do not rewrite tracker files unless work is verified.

## Goal

Choose the single best bounded runtime app after Writer and prepare an implementation-ready task list without broad platform redesign.

Current result:

- Preferred next target after Writer: `Sites`
- Reason: Build -> Sites sync already exists, so the remaining work is a tighter CMS/runtime lane than the broader Build or Studio surfaces.

## Required Reads

- `C:\Users\HP\downloads\attodev\memory.md`
- `C:\Users\HP\downloads\attodev\TODO.md`
- `C:\Users\HP\downloads\attodev\secondagentwork.md`
- `C:\Users\HP\downloads\attodev\docs\stepup-build-vertical-runtime.md`
- `C:\Users\HP\downloads\attodev\docs\stepup-build-sprint-1-2-roadmap.md`
- `C:\Users\HP\downloads\attodev\apps\api\src\modules\build`
- `C:\Users\HP\downloads\attodev\apps\api\src\modules\sites`
- `C:\Users\HP\downloads\attodev\apps\api\src\modules\studio`
- `C:\Users\HP\downloads\attodev\apps\web\app\workspace\build\page.tsx`
- `C:\Users\HP\downloads\attodev\apps\web\app\workspace\sites\page.tsx`
- `C:\Users\HP\downloads\attodev\apps\web\app\workspace\studio\page.tsx`

## Deliverable

Return one concise memo with:

1. the best next target among `Build`, `Sites`, and `Studio`
2. why it is the most bounded backend-first slice
3. exact remaining gaps inferred from code
4. exact file paths inspected
5. a 5-10 item implementation workstream that can be executed after Writer

## Constraints

- Prefer bounded execution depth over ambitious runtime redesign.
- Keep recommendations implementation-level.
- Avoid overlapping ownership with Writer.
- If two targets are close, prefer the one with clearer tests and narrower API changes.
