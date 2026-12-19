# Накладные — bulk yuklash / pechat (dizayn)

## Intent
Ombor/operator **Накладные** (сборка / отгрузка) ichidan belgilangan buyurtmalarni Заявки’ga o‘tmasdan, bir nechta shablon («model») bo‘yicha bitta faylda yuklab olishi yoki to‘g‘ridan-to‘g‘ri pechat/preview qilishi.

## Goals
- Qatorlarni belgilash (sahifa / hammasi sahifada)
- Bir nechta shablonni tanlash (mavjud bulk modal)
- Varaqlar bo‘yicha ajratish: ekspeditor (default), agent, hudud
- Preview → brauzer pechat; download → XLSX (multi-sheet / merge)

## Non-goals (hozir)
- Yangi Prisma entity
- `warehouse_block` guruhlash (payload’da yo‘q — keyingi bosqich)
- Возвратные kunlik waybill bulk Excel (alohida oqim)

## Approach
Qayta ishlatish: `OrdersBulkDownloadModal`, `OrdersNakladnoyPreviewModal`, `downloadBulkExportSelection`, localStorage prefs. Yangi yupqa toolbar faqat `/invoices/*` da.

## Default prefs (nakladnoy bo‘limi)
- `separateSheets: true`
- `groupBy: expeditor`
