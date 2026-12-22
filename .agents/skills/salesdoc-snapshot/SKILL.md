---
name: salesdoc-snapshot
description: >
  Use when loading Sales Doctor into SA (Andijon/Namangan/Qoqon), wiping before a
  live cutoff, comparing client card or filial Общий to SD, or when balances look
  stale/wrong after a SalesDoc import (duplicates, merge leftover, filial vs oblast).
---

# SalesDoc → SA

**To‘liq yo‘riqnoma:** `scripts/salesdoc/YORIQNOMA.md` (§A tartib, §13–§15 wipe/muammolar).  
Bu skill — agent checklist. Tafsilot uchun YORIQNOMA ochiladi.

## Chegaralar

- Parol repoga/skillga yozilmaydi — faqat `$env:SALESDOC_PASSWORD`.
- Prod yozuv: faqat aniq «prod ga yoz». `DATABASE_URL` prodga qaratilmaydi.
- `deploy.ps1` begona WIP bilan ishlatilmaydi.
- Tegilmaydi: `sd-*-align-*`, manfiy Приход, faqat-prod sonli to‘lov, dekabr jonli qatorlar (cutoff vazifasida).

## Filial kalitlari

| Diler | Ombor | Lokal doc/mijoz | Prod doc/mijoz |
|---|---|---|---|
| 1 Andijon | `001` | bare `d0_*` | bare |
| 2 Namangan | `f2-WH` | **`nm_`** majburiy | **prefikssiz** (ombor ajratadi) |
| 5 Qoqon | `f5-WH` | **`qq_<raqam>`** (`f5-`/`d0_` fragment emas) | prefikssiz yoki kelishuv |

Yalang `d0_*` uch filialda takrorlanadi — lokal Namangan `nm_`siz Andijon bilan chalkashadi.

## Excel yuklash tartibi (buzilmasin)

SD yig‘ish: mijoz → prays → batafsil savdo → to‘lov (bitta diler).  
SA yozish: mijoz → mahsulot → slot → savdo → to‘lov → sana/alloc repair → **§15 audit**.

Cutoff reload: dry wipe → apply wipe → `complete-*-detail-import --before-cutoff` → staff align (**parolsiz**) → audit/repair → API restart + hard refresh.

Prod gate: `--allow-prod` + `ANDIJON_PROD_APPLY=1` / `NAMANGAN_PROD_APPLY=1` / `QOQON_PROD_APPLY=1`. Repair skriptlar: sukut dry, yozish `--apply`.

## Balans

- Общий (`card_net`) = yetkazilgan order − to‘lov (+ qoidali vozvrat).
- SD bilan solishtirish: **filial = ombor** (`warehouse_id`), oblast emas.
- Filial UI filtri ombor topilsa **faqat** `warehouse_id` (agent.branch OR taqiqlangan — Qoqon shishishi).
- Sana: zakaz = yetkazish kuni; to‘lov = paid day + clock.

## Importdan keyin — majburiy tekshiruv

1. Faol `client_code` dublikati = 0 (`is_active`, `merged_into IS NULL`).
2. Merge leftover ledger = 0 (merged kartada zakaz/to‘lov/balans yo‘q).
3. Ombor card_net / stored ≈ SD filial Общий.
4. API: `branch_ids=<Nom>` va `branch_ids=<ombor_kodi>` bir xil total/balans.
5. Inactive+ledger (unmerged) = 0 yoki ongli.
6. Hard refresh; kerak bo‘lsa Redis FLUSH + backend restart.

## Uchragan muammolar → yechim (qisqa)

| Belgi | Yechim |
|---|---|
| Soft-merge: qarz «o‘lik» id da | `repair-namangan-merged-ledger-reattach.ts --apply` |
| Region Namangan, ombor 001 | `repair-namangan-oblast-wh-mismatch.ts --apply` |
| Zakaz WH ≠ mijoz WH | `repair-namangan-cross-wh-orders.ts --apply` |
| Inactive + zakaz, UI yo‘q | `repair-branch-inactive-ledger-clients.ts --apply`; `ensure*` qayta yoqadi |
| Filial Общий shishgan | Ombor-only filial scope (deploy); Qoqon agent.branch aralashmasin |
| Mijoz soni «oshib» | Bo‘sh spravochnik ≠ faol kod dublikati; leftover tekshir |
| «API eski» | Avval DB audit; keyin filtr/API/redis/refresh |

**Yangilikni yo‘qotmang:** dublikat deb o‘chirishdan oldin ledger survivor ga ko‘chadi. `ensure*` merge survivorini qayta ishlatadi, bo‘sh yangi karta ochmaydi.

## JSON snapshot (ixtiyoriy yo‘l)

1. `pull-andijon.ps1` — DealerId 1/2/5, alohida OutDir.  
2. Returns SHA uch papkada har xil.  
3. Audit / REPORT — YORIQNOMA §3.

## Manbalar

- `scripts/salesdoc/YORIQNOMA.md` — §A, §6–§9, **§13–§15**
- `scripts/salesdoc/andijon-detail-sales-shartlar.md`
- Lokal pull oldidan: `.agents/skills/salesdoc-snapshot.local-before-pull/SKILL.md`
- Spec/plan: `docs/superpowers/specs|plans/2026-12-07-salesdoc-snapshot-*`
