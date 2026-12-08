---
name: salesdoc-snapshot
description: Sales Doctor dan Andijon/Namangan/Qoqon nusxa olish, returns diler gate, SA bilan balans solishtirish va farq sinflari. Prod yozuv faqat aniq ruxsat bilan.
---

# SalesDoc snapshot

## Qachon

Foydalanuvchi SalesDoc nusxa, SD vs prod/lokal balans, Andijon/Namangan/Qoqon reconcile yoki «sales dok bazani solishtir» desа.

## Chegaralar

- Parol repoga yozilmaydi. Faqat `$env:SALESDOC_PASSWORD`.
- Nusxa: `tmp/salesdoc-snapshot/YYYY-MM-DD/` (git ignore).
- Diler: 1→`001`/`d0_*`, 2→`f2-WH`/`f2-d0_*`, 5→`f5-WH`/`f5-d0_*`.
- `sd-*-align-*`, manfiy Приход, prod sonli to‘lov — ko‘chirilmaydi/o‘chirilmaydi.
- Prod yozuv: faqat «prod ga yoz». `DATABASE_URL` prodga qaratilmaydi. `deploy.ps1` tugallanmagan ishdan ishlatilmaydi.

## Tartib

**Excel/batafsil yuklash ketma-ketligi:** `scripts/salesdoc/YORIQNOMA.md` §A  
(SD: mijoz → prays → batafsil savdo → to‘lov; SA: mijoz → mahsulot → slot → savdo → to‘lov → sana repair).

JSON snapshot:

1. Pull: `scripts/salesdoc/pull-andijon.ps1` —DealerId 1/2/5, alohida OutDir.
2. Returns SHA uch papkada **har xil**. Bir xil → tashla, qayta pull (`classify-salesdoc-snapshot.mjs`).
3. Test: `npx vitest run tests/imported-sale-return.pure.test.ts tests/salesdoc-filial-territory.pure.test.ts`
4. Lokal audit: `node scripts/audit-branch-sd-clients.mjs`
5. Prod o‘qish: `node scripts/gen-prod-sd-audit-sql.mjs` → scp → `docker exec … psql -f` (ROLLBACK ichida).
6. Farq sinflari: align / numeric pay / cancelled / SD-only / stored0. Hisobot `tmp/salesdoc-snapshot/…/REPORT.md`.
7. Yozuv — alohida ruxsat; oldin/keyin ombor yig‘indi.

## Manbalar

- **To‘liq yo‘riqnoma** (Excel import, ledger sanalari, POMPI, repair): `scripts/salesdoc/YORIQNOMA.md`
- Excel shartlari: `scripts/salesdoc/andijon-detail-sales-shartlar.md`
- Plan: `docs/superpowers/plans/2026-12-07-salesdoc-snapshot.md`
- Spec: `docs/superpowers/specs/2026-12-07-salesdoc-snapshot-design.md`
