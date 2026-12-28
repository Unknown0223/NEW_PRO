---
name: salesdoc-snapshot.local-before-pull
description: >
  Use when pulling or copying a Sales Doctor snapshot, re-importing Andijon
  Namangan or Qoqon, or when a client card balance differs from Sales Doctor
  after a SalesDoc load.
---

# Sales Doctor nusxasi (lokal / pull oldidan)

O‘qish nusxasi. SalesArena ga yozish alohida ruxsat. **To‘liq yo‘riqnoma:** `scripts/salesdoc/YORIQNOMA.md` (§A, **§15** wipe/muammolar). Asosiy skill: `.agents/skills/salesdoc-snapshot/SKILL.md`.

## Qachon

Sales Doctor dan yuklash, uch filialni solishtirish, cutoff qayta yuklash, yoki kartadagi qarz / filial Общий SD bilan mos kelmasa.

Ishlatilmaydi: ilovada yangi urilgan zakaz yoki sonli to‘lovni tuzatish; boshqa diler (6–11); `deploy.ps1` WIP bilan.

## Joy

| Nima | Qayerda |
|---|---|
| Nusxa | `tmp/salesdoc-snapshot/YYYY-MM-DD/` — git ga kirmaydi |
| Yuklash | `scripts/salesdoc/pull-andijon.ps1` |
| Hudud | `boundFilialTerritory` — `salesdoc-filial-territory.pure.ts` |
| Balans neytral vozvrat | `importedSalesDocReturnIsBalanceNeutral` |
| Lokal DB | `postgresql://…@localhost:15432/savdo_aksit` yoki `15433/savdo_db` — `.env` ga qarang |
| Prod DB | `salec-postgres-1`, `savdo_db`. `DATABASE_URL` ni prod ga qaratmang |

Parolni faylga, skill ga yoki commit ga yozmang.

## Filial

Diler 1 Andijon `001` / `d0_*`. Diler 2 Namangan `f2-WH`: **lokal `nm_`**, **prod prefikssiz**. Diler 5 Qoqon `f5-WH`: **lokal `qq_`**, **prod prefikssiz**. Kalit = ombor + to‘liq raqam.

## Balans

Yetkazilgan `order` — qarz. Jonli to‘lov — pul. SD Общий ni **ombor/filial** bilan solishtir (oblast emas).  
Filial UI: ombor topilsa faqat `warehouse_id` (agent.branch OR taqiqlangan).

Holat 4 / SD return (`d0_`…) kartada kredit qilinmasin — YORIQNOMA §5.

## Cutoff / wipe oldidan

1. Dry wipe chiqishini o‘qing (nechta o‘chadi / nechta dekabr qoladi).
2. Apply faqat ruxsat + env gate.
3. Import `--before-cutoff`; staff align **parolsiz**.
4. **§15.2 audit** (merge leftover, card_net, filial API).
5. Kerak bo‘lsa repair skriptlar (`--apply`); yangi ledgerni o‘chirmang — survivor ga ko‘chiring.

## Tegmang

- Manfiy Приход; `sd-*-align-*`; faqat-prod sonli to‘lovlar.
- 2026-12-02 yopilgan/ochilgan to‘lovlar; prod `cancelled` + sale-lines yo‘q zakaz.
- `SD-d0_*` / bo‘sh kodli ombor; `deploy.ps1` begona o‘zgarish bilan.

## Tekshiruv

- Returns SHA uch papkada har xil.
- Oldin/keyin: ombor bo‘yicha zakaz/to‘lov soni va summa.
- Merge leftover = 0; faol kod dublikati = 0; filial API nom = ombor kodi.
- Namuna balans (masalan Xushidbek / NASIBA) — YORIQNOMA §9.

Prod SQL: bitta tranzaksiya; son kutilgan bo‘lmasa `ROLLBACK`. PowerShell da `$()` yo‘q; uzoq bash — base64.
