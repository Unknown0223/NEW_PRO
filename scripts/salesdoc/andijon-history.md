# Andijon tarixi — Sales Doctor dan lokal baza

> Asosiy (batafsil savdo Excel) yo‘l: `scripts/salesdoc/YORIQNOMA.md` va `andijon-detail-sales-shartlar.md`. Bu fayl — eski marked Excel / `load-andijon-history.ps1` yo‘li.

Mijoz kartalari oldindan Exceldagi ro‘yxat bilan to‘ldirilgan bo‘ladi. Bu tartib faqat zakaz, vozvrat va to‘lovni shu kartalarga yozadi. Parol faylga yozilmaydi.

## Nima kerak

- Sales Doctor: `https://aksitgroupcs.salesdoc.io` (login odatda `admin`).
- Savdo Excel: zakaz, «Возврат с полки», «Обмен». Ustun `ИД клиента`. Hujjat sanasida yil yo‘q, shuning uchun yil oralig‘i to‘lov faylidan olinadi.
- To‘lov Excel: `ИД оплаты`, `ИД Клиента`, `ИД Заказа`, `Нап. торг.`, `Комментарий`.
- Lokal baza: `savdo_postgres18`, port `15433`, `savdo_db`. `backend/.env` shu yerga qaraydi.

## Tartib

1. Mijoz kartalari Andijon omborida (`001`) turadi. Bu skript kartani o‘chirmaydi.
2. Zakaz va to‘lov bo‘sh bo‘lishi kerak. Aks holda eski hujjat yangisi bilan aralashadi.
3. Parolni faqat joriy oynaga bering:

```powershell
$env:SALESDOC_USER = "admin"
$env:SALESDOC_PASSWORD = "..."
```

4. Yuklash va yozish:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/salesdoc/load-andijon-history.ps1 `
  -SalesXlsx "C:\Users\UNKNOWN\Downloads\Data export (4).xlsx" `
  -PaymentsXlsx "C:\Users\UNKNOWN\Downloads\Data export (5).xlsx"
```

5. Skript o‘zi:
   - Sales Doctor ga kiradi (`scripts/salesdoc/pull-andijon.ps1`, diler 1).
   - Tovar, mijoz, bonus, xodim, oylik sale-lines, vozvrat va kassa JSON ini `tmp/salesdoc-snapshot/YYYY-MM-DD/andijon` ga yozadi.
   - `import-salesdoc-marked.ts` hujjatni `client_code` = Sales Doctor `ИД клиента` bo‘yicha kartaga yopishtiradi.
   - Mijoz kartasini o‘chirmaydi.
   - Har bir mijozga bitta ishchi o‘rin: kartadagi agent kodi (`PMAND…`) hozirgi faol `slot_user_links` qatori. Zakaz va to‘lov shu o‘rinning yo‘nalishiga yoziladi.

## Aralashmaslik

- Zakaz kaliti: sale-lines dagi mijoz id si lokal `clients.client_code`.
- To‘lov kaliti: kassa `doc_id` va shu to‘lovdagi mijoz id si.
- Exceldagi mijoz id lokal kartada bo‘lmasa, hujjat tashlanadi, yangi kartochka qoldirilmaydi.
- Boshqa filial (`f2-`, `f5-`) prefiksi Andijon yozuviga kirmaydi.

## Qayta ishlatish

Xuddi shu buyruq. Yangi Excel berilsa yo‘llarni almashtiring. Parolni har safar muhitga qo‘ying, faylga emas.
