# Filter options has-data ∩ scope — Implementation Plan

> **For agentic workers:** Use executing-plans inline. Steps use checkbox syntax.

**Goal:** Data filters show only has-data options; operators further limited by Dostup/slot.

**Architecture:** Flip report territory merge to prefer client DISTINCT; when frontend cascade receives `live`, intersect tree with live; scope client-balances territory-options with `resolveFilterOptionsScope` + agent client where.

**Tech Stack:** TypeScript, Prisma, Vitest, Next.js

**Spec:** `docs/superpowers/specs/2026-12-02-filter-options-has-data-scope-design.md`

## Task 1: mergeTerritoryFilterOptions prefers has-data

**Files:** `backend/src/modules/reports/territory-nodes.ts`, `backend/tests/territory-filter-options-settings.pure.test.ts`

- [x] RED: update test to expect only cities present in client rows
- [x] GREEN: prefer data lists/maps over settings tree
- [x] Commit (already on branch)

## Task 2: Frontend cascade intersect with live

**Files:** `frontend/lib/territory-client-filters.ts`, `frontend/tests/territory-cascade-options.test.ts`

- [x] RED: with live + tree, empty oblasts from tree are dropped
- [x] GREEN: when `live` provided, intersect cascade values with live sets
- [x] Commit

## Task 3: client-balances territory-options actor scope

**Files:** `backend/src/modules/client-balances/client-balances.territory.ts`, route, pure helper/test

- [x] RED: scoped list filters regions/branches by actor
- [x] GREEN: `resolveFilterOptionsScope` + `buildClientAgentScopeWhere` + term filter
- [x] Commit

## Task 4: Verify + review

- [x] lint/typecheck/tests
- [ ] code-review skill
- [ ] Final commit if needed
