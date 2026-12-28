# Payroll KPI seed scenario (70/80/90) — design

**Status:** Approved (partner chose approach 1, 2026-11-30)

## Intent

Lokal `savdo_db` / tenant `aksit` da bitta oy uchun oylik to‘liq ishlasin: RES formulalar, 3 KPI, savdo fakti foizlarga mos, oklad 1 000 000, tabel random (max −10 kun).

## Goals

- Har agent: FIX `base_amount = 1_000_000`
- 3 KPI guruh; har agent uchun `{70%, 80%, 90%}` permutatsiyasi random (ustun bo‘yicha bir xil emas)
- Plan `cost` + yetkazilgan savdo = `plan × pct` (qaytarish 0) → bajarish aniq 70/80/90
- Tabel: ish kunlaridan `rand(0..10)` kam (min 1)
- Modul yoqiladi, oy recalc, `/users/salary` da qatorlar chiqadi

## Non-goals

- Prod dump/restore
- Kassir to‘lov / avans
- KPI4 / Общий KPI majburiy to‘ldirish (faqat 3 guruh KPI)

## Approaches

1. **Lokal seed skript** (tanlangan) — tez, xavfsiz, takrorlanadi  
2. Prod dump + overlay — rad etildi  
3. Qo‘lda UI — rad etildi  

## Builder calls

- Oy: **2026-10**; tenant slug: **aksit**; DB: lokal `savdo_db` (`localhost:15432`)
- KPI fond (item_amounts): har KPI uchun **500_000** (FIX alohida 1M)
- Skript: `backend/scripts/seed-payroll-kpi-pct-scenario.ts`
- Pure helper + vitest: shuffle / pct / workedDays

## Anti-goals

- Prod buyurtmalarni buzish
- Barcha agentlarga bir xil 70/80/90 ustunlari
