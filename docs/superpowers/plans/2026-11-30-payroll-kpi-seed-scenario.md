# Payroll KPI 70/80/90 seed scenario — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended for this tightly coupled seed) or subagent-driven-development.

**Goal:** Seed aksit Oct 2026 so payroll sheet shows salaries with FIX 1M and three KPIs at shuffled 70/80/90% matching sales/plans.

**Architecture:** One idempotent `tsx` script + pure helpers (shuffle, worked days, fact amounts). Uses existing `applyResPreset`, creates/updates plans, delivered orders, attendance day records, employee configs, then `recalcPayrollMonth`.

**Tech Stack:** Prisma, tsx, Vitest, existing payroll modules.

**Spec:** `docs/superpowers/specs/2026-11-30-payroll-kpi-seed-scenario-design.md`

## Global Constraints

- Tenant slug `aksit`, year `2026`, month `10`
- FIX `1_000_000`; each KPI item fund `500_000`
- Percents permutation of `0.7, 0.8, 0.9` per agent across 3 KPI groups
- Worked days = `max(1, plan_days - randInt(0,10))`
- Do not touch production; only local DB
- File ≤400 LOC; split pure helpers

## Review Focus

- Shuffled percents not identical across agents for the same KPI column
- Fact cost / plan cost ≈ assigned pct (±0.5%)
- Worked days never more than plan_days and deficit ≤10
- Recalc produces records with gross > 0 for seeded agents
- Script idempotent on re-run (no duplicate order explosion)

---

### Task 1: Pure helpers + tests

**Files:**
- Create: `backend/src/modules/payroll/payroll-kpi-seed.pure.ts`
- Create: `backend/tests/payroll-kpi-seed.pure.test.ts`

**Interfaces:**
- Produces: `shufflePercents(seed): [0.7|0.8|0.9, ...]` length 3; `workedDays(planDays, deficit): number`; `factCost(planCost, pct): number`

- [ ] **Step 1:** Write failing tests for shuffle uniqueness of multiset, workedDays clamp, factCost rounding
- [ ] **Step 2:** Implement pure helpers
- [ ] **Step 3:** `npx vitest run tests/payroll-kpi-seed.pure.test.ts` PASS
- [ ] **Step 4:** Commit `test(payroll): pure helpers for KPI pct seed scenario`

### Task 2: Seed script + run recalc

**Files:**
- Create: `backend/scripts/seed-payroll-kpi-pct-scenario.ts`

**Interfaces:**
- Consumes: Task 1 pure helpers; `applyResPreset`; `recalcPayrollMonth`; Prisma models
- Produces: Seeded Oct 2026 data + printed summary (user, pcts, plan, fact, worked/plan, record gross)

- [ ] **Step 1:** Implement script (enable settings, RES preset, 3 KPI groups+products, configs, plans, orders delivered, attendance, bonus assign, recalc)
- [ ] **Step 2:** Run against local DB (`DATABASE_URL` → savdo_db)
- [ ] **Step 3:** Verify SQL/API summary: 7 agents records exist, KPI pcts match
- [ ] **Step 4:** Commit `feat(payroll): seed Oct 2026 KPI 70/80/90 scenario for aksit`
