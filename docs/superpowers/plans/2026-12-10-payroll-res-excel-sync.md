# RES Excel → lokal payroll sync — plan

> **For agentic workers:** implement task-by-task with TDD at pure seams.

**Goal:** Lokal `aksit` da RES formulalar + setka + 4 KPI map + dekabr recalc; ZP Excel payroll qiymatlarini o‘qisin.

**Architecture:** Pure map (Excel→KPI nom) + idempotent sync skript (`applyResPreset`, product links, sort_order, assign, recalc) + ZP fill payroll lines / formula tozalash.

**Tech Stack:** Prisma, existing `payroll.preset.*`, `recalcPayrollMonth`, Vitest

**Spec:** `docs/superpowers/specs/2026-12-10-payroll-res-excel-sync-design.md`

## Global Constraints

- Faqat lokal DB; prodga deploy bu vazifada yo‘q
- RES_THRESHOLD 60.9 / CAP 120 o‘zgarmaydi
- KPI map: POMPI LIPUCHKA, ZERELLE, BEBILIS & POMPI, CHIKAKO

## Review Focus

- Preset ikki marta chaqirilsa summalar o‘chmasin
- Noto‘g‘ri mahsulot boshqa guruhga yopishmasin
- Recalc gross=0 bo‘lsa (tabel/plan yo‘q) — baribir record chiqsin yoki sabab log

### Task 1: Pure Excel→KPI map

- Create: `backend/src/modules/payroll/payroll.res-kpi-map.pure.ts`
- Test: `backend/tests/payroll-res-kpi-map.pure.test.ts`

### Task 2: Lokal sync skript

- Create: `backend/scripts/sync-res-payroll-local.ts`
- applyResPreset, enable module, map products, sort 4 groups, assign, recalc Dec 2026

### Task 3: ZP payroll fill + formula clear

- Modify: `daily-report.zp.excel.ts`, `daily-report.zp.query.ts`
- Test: excel unit + smoke xlsx

### Task 4: Commit
