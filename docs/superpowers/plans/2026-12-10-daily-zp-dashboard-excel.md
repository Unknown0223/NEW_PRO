# Daily ZP Dashboard Excel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or implement task-by-task. Steps use checkbox syntax.

**Goal:** Telegram daily reports send a third Excel (single-month ZP dashboard) filled from SA data + payroll values.

**Architecture:** Clone template → keep one sheet → strip FARQ + consignment PLAN/% → fill rows from `slot_user_links` (agent+SVR) → KPI headers from `kpi_groups` → FACT/PLAN aggregates + payroll amounts → `sendDocument` with kassa/savdo PNGs.

**Tech Stack:** TypeScript, ExcelJS, Prisma, existing `daily-reports` cron/send.

**Spec:** `docs/superpowers/specs/2026-12-10-daily-zp-dashboard-excel-design.md`

## Global Constraints

- One output sheet only; no SAVDO_PLAN dump.
- PLAN full-month; FACT sliced by user (agent) / team sum (SVR).
- Salary from payroll module values only.
- Consignment: FACT only.
- FARQ removed.
- Max-loc ≤400 per file.

## Review Focus

- Wrong KPI group product mapping
- Slot swap row order / missing red row
- SVR team sum double-counting
- Memory: loading full template + stripping sheets

## Files

| File | Role |
|---|---|
| `backend/assets/daily-reports/zp-dashboard-template.xlsx` | Template |
| `daily-report.zp.pure.ts` | Sheet name, occupancy rows, column strip helpers |
| `daily-report.zp.query.ts` | Load slots/links/KPI/sales/payroll aggregates |
| `daily-report.zp.excel.ts` | Open template, transform, fill, buffer |
| `daily-report.send.ts` | Deliver ZP after sales |
| `tests/daily-report.zp.pure.test.ts` | Pure seams |
| `tests/daily-report.zp.excel.test.ts` | Workbook structure smoke |

## Seams (TDD)

1. `formatZpSheetName(year, month)` → `DEKABR_2026`
2. `buildZpOccupancyRows(links)` → new on top with code, olds below red empty code
3. `zpStripRules` / excel prep: only one sheet, no FARQ header, consignment PLAN/% gone

## Tasks

- [ ] Task 1: Pure sheet name + occupancy (TDD)
- [ ] Task 2: Excel template prep (strip sheets/cols) TDD smoke
- [ ] Task 3: Query aggregates (KPI groups, sales by group, payroll amounts)
- [ ] Task 4: Fill workbook + wire send/cron
- [ ] Task 5: Tests green, typecheck, commit
